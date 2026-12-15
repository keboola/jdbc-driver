import { HTTP_TIMEOUT_MS, MAX_RETRIES, QUERY_POLLING } from './constants';
import { keboolaFetch } from './http';

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Core HTTP helper with authentication, retry, and error mapping */
export async function apiRequest<T = any>(
  baseUrl: string,
  path: string,
  token: string,
  options?: { method?: string; body?: string }
): Promise<T> {
  const url = `https://${baseUrl}${path}`;
  const method = options?.method || 'GET';

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);

      let response: Response;
      try {
        response = await keboolaFetch(url, {
          method,
          headers: {
            'X-StorageApi-Token': token,
            'Content-Type': 'application/json',
          },
          body: options?.body,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (response.ok) {
        const text = await response.text();
        if (!text) return {} as T;
        try {
          return JSON.parse(text) as T;
        } catch {
          throw new Error(`Invalid JSON response from ${baseUrl}${path}`);
        }
      }

      // Non-retryable errors
      if (response.status === 401) {
        throw new Error(
          'Invalid or expired Storage API token. Please check your connection settings.'
        );
      }
      if (response.status === 403) {
        const body: any = await response.json().catch(() => ({}));
        throw new Error(
          `Access denied: ${body.message || body.exception || 'Insufficient permissions.'}`
        );
      }
      if (response.status === 404) {
        throw new Error(
          'Resource not found. Verify your Branch ID and Workspace ID.'
        );
      }
      if (response.status === 400) {
        const body: any = await response.json().catch(() => ({}));
        throw new Error(
          body.message || body.exception || 'Bad request. Please check your query or parameters.'
        );
      }

      // Retryable errors: 5xx and 429
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt >= MAX_RETRIES) {
        const body: any = await response.json().catch(() => ({}));
        const detail = body.message || body.error || body.exception || '';
        if (response.status >= 500) {
          throw new Error(
            `Keboola service error (HTTP ${response.status}${detail ? ': ' + detail : ''}) on ${path}`
          );
        }
        throw new Error(
          detail || `Unexpected API error (HTTP ${response.status}).`
        );
      }

      lastError = new Error(`HTTP ${response.status} from ${url}`);
    } catch (err: any) {
      // If it's a mapped error (not a network error), rethrow immediately
      if (
        err.message?.includes('Invalid or expired') ||
        err.message?.includes('Access denied') ||
        err.message?.includes('Resource not found') ||
        err.message?.includes('Bad request') ||
        err.message?.includes('Keboola service error') ||
        err.message?.includes('Invalid JSON')
      ) {
        throw err;
      }

      // Network/abort errors are retryable
      if (attempt >= MAX_RETRIES) {
        const cause = err.cause;
        let detail = err.message || 'unknown error';
        if (cause) {
          detail = cause.code
            ? `${cause.code}: ${cause.message}`
            : cause.message || detail;
        }
        throw new Error(`Network error connecting to ${baseUrl}: ${detail}`);
      }

      lastError = err;
    }

    // Exponential backoff before retry
    const delay = QUERY_POLLING.INITIAL_INTERVAL_MS * Math.pow(QUERY_POLLING.BACKOFF_MULTIPLIER, attempt - 1);
    await sleep(delay);
  }

  throw lastError || new Error(`Request failed after ${MAX_RETRIES} attempts`);
}
