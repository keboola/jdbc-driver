import * as assert from 'assert';
import { USER_AGENT } from '../../constants';
import { keboolaFetch } from '../../http';
import { apiRequest } from '../../api-request';
import { storageApiGet } from '../../storage-api';

const { version } = require('../../../package.json');

suite('User-Agent header', () => {
  const originalFetch = globalThis.fetch;

  teardown(() => {
    globalThis.fetch = originalFetch;
  });

  test('USER_AGENT carries the extension version from package.json', () => {
    assert.strictEqual(USER_AGENT, `keboola-sqltools-driver/${version}`);
  });

  test('keboolaFetch sends USER_AGENT and keeps the other headers', async () => {
    let sentUrl: string | undefined;
    let sentInit: RequestInit | undefined;
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      sentUrl = url;
      sentInit = init;
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    await keboolaFetch('https://connection.keboola.com/v2/storage', {
      method: 'POST',
      headers: { 'X-StorageApi-Token': 'test-token' },
      body: '{}',
    });

    assert.strictEqual(sentUrl, 'https://connection.keboola.com/v2/storage');
    assert.strictEqual(sentInit?.method, 'POST');
    assert.strictEqual(sentInit?.body, '{}');
    assert.deepStrictEqual(sentInit?.headers, {
      'X-StorageApi-Token': 'test-token',
      'User-Agent': USER_AGENT,
    });
  });

  function recordFetch(responseBody: string): () => { url?: string; headers?: Record<string, string> } {
    let sentUrl: string | undefined;
    let sentInit: RequestInit | undefined;
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      sentUrl = url;
      sentInit = init;
      return new Response(responseBody, { status: 200 });
    }) as typeof fetch;
    return () => ({ url: sentUrl, headers: sentInit?.headers as Record<string, string> | undefined });
  }

  test('apiRequest (language server) sends USER_AGENT', async () => {
    const sent = recordFetch('{}');

    await apiRequest('query.keboola.com', '/api/v1/queries', 'test-token', { method: 'POST', body: '{}' });

    assert.strictEqual(sent().url, 'https://query.keboola.com/api/v1/queries');
    assert.strictEqual(sent().headers?.['X-StorageApi-Token'], 'test-token');
    assert.strictEqual(sent().headers?.['User-Agent'], USER_AGENT);
  });

  test('storageApiGet (extension host) sends USER_AGENT', async () => {
    const sent = recordFetch('[]');

    await storageApiGet('connection.keboola.com', 'test-token', '/v2/storage/dev-branches');

    assert.strictEqual(sent().headers?.['X-StorageApi-Token'], 'test-token');
    assert.strictEqual(sent().headers?.['User-Agent'], USER_AGENT);
  });
});
