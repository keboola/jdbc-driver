import { USER_AGENT } from './constants';

/** `fetch` that adds the extension `User-Agent` header to the request */
export function keboolaFetch(url: string, init: RequestInit & { headers?: Record<string, string> }): Promise<Response> {
  return fetch(url, { ...init, headers: { ...init.headers, 'User-Agent': USER_AGENT } });
}
