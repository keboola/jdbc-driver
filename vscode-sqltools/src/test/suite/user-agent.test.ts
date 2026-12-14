import * as assert from 'assert';
import { USER_AGENT } from '../../constants';
import { keboolaFetch } from '../../http';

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
});
