import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { transform } from 'esbuild';

const source = await readFile(new URL('../../netlify/functions/apify-scraper.js', import.meta.url), 'utf8');
const compiled = await transform(source, { format: 'cjs', loader: 'js', target: 'node18' });
const eventFor = (body, method='POST') => ({ httpMethod: method, body: JSON.stringify(body) });
const createHandler = (authorized = true) => {
  const calls = [];
  const module = { exports: {} };
  vm.runInNewContext(compiled.code, {
    module, exports: module.exports, console: { log() {}, error() {} },
    process: { env: { APIFY_API_TOKEN: 'test-token' } },
    require: name => {
      assert.equal(name, './_admin-request-auth.js');
      return { authorizeAdminRequest: async () => ({ authorized, statusCode: 403, error: 'admin_required' }) };
    },
    fetch: async (url, options) => {
      calls.push({ url, body: JSON.parse(options.body), method: options.method });
      const allowed = ['all', 'only_includes', 'only_exact'];
      if (calls.at(-1).body.searchMatching !== undefined && !allowed.includes(calls.at(-1).body.searchMatching)) {
        return { ok: false, status: 400, text: async () => JSON.stringify({error: {message: 'Input is not valid'}}) };
      }
      return { ok: true, status: 201, json: async () => ({ data: { id: 'fixture-run' } }) };
    }
  });
  return { handler: module.exports.handler, calls };
};

for (const location of ['Manchester, UK', 'Manchester, New Hampshire, USA', 'London, UK', 'Toronto, Canada', 'Berlin, Germany', 'Madrid, España', 'Ecatepec, México']) {
  test(`Apify input is valid for ${location}`, async () => {
    const {handler,calls} = createHandler();
    const result = await handler(eventFor({searchQuery:'restaurants', location, maxResults:80}));
    assert.equal(result.statusCode, 200);
    assert.equal(calls.length,1);
    assert.equal(calls[0].body.locationQuery,location);
    assert.equal(calls[0].body.searchStringsArray[0],`restaurants in ${location}`);
    assert.equal(calls[0].body.maxCrawledPlacesPerSearch,50);
    assert.equal(calls[0].body.searchMatching,undefined);
    assert.equal(JSON.parse(result.body).runId,'fixture-run');
  });
}

test('unauthorized and invalid search requests never call Apify', async () => {
  const denied = createHandler(false);
  assert.equal((await denied.handler(eventFor({searchQuery:'restaurants',location:'Manchester, UK'}))).statusCode,403);
  assert.equal(denied.calls.length,0);
  const allowed = createHandler();
  assert.equal((await allowed.handler(eventFor({searchQuery:'restaurants',location:''}))).statusCode,400);
  assert.equal(allowed.calls.length,0);
});
