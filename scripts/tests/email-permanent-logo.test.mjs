import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const { buildFooter } = require('../../netlify/functions/_email-branding.js');
test('permanent email logo is the existing official PNG, not an expiring link', async () => {
  const publicLogo = await readFile(new URL('../../public/assets/email/geobooker-logo-color-negro.png',import.meta.url));
  const original = await readFile(new URL('../../public/images/geobooker-logo-horizontal.png',import.meta.url));
  assert.equal(publicLogo.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.deepEqual(publicLogo,original);
  const footer = buildFooter({unsubscribeUrl:'https://example.invalid/optout'});
  assert.match(footer,/src="https:\/\/geobooker\.com\.mx\/assets\/email\/geobooker-logo-color-negro\.png"/);
  assert.match(footer,/play\.google\.com/);
  assert.match(footer,/apps\.apple\.com/);
  assert.match(footer,/https:\/\/example\.invalid\/optout/);
});
