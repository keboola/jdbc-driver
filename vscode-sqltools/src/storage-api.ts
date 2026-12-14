import { HTTP_TIMEOUT_MS } from './constants';
import { keboolaFetch } from './http';

/**
 * Makes an authenticated request to the Keboola Storage API.
 * Used in the extension context (not the LS driver) for connection setup.
 */
export async function storageApiGet<T = any>(connectionUrl: string, token: string, path: string): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);
  try {
    const response = await keboolaFetch(`https://${connectionUrl}${path}`, {
      headers: { 'X-StorageApi-Token': token },
      signal: controller.signal,
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      let errorDetail = '';
      try {
        const parsed = JSON.parse(body);
        errorDetail = parsed.message || parsed.error || parsed.exception || '';
      } catch {
        errorDetail = body.substring(0, 200);
      }
      throw new Error(
        `HTTP ${response.status}${errorDetail ? ': ' + errorDetail : ''} (${path})`
      );
    }
    return response.json() as Promise<T>;
  } finally {
    clearTimeout(timeoutId);
  }
}
