import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { PROMOTIONS, isPremiumPromoActive, getDaysRemaining, getPremiumPromoDeadlineLabel } from '../../src/config/promotions.js';

const require = createRequire(import.meta.url);
const policy = require('../../netlify/functions/_premium-policy.js');

test('public promotion and server cutoff agree through April 4 Mexico City', () => {
  assert.equal(PROMOTIONS.PREMIUM_FREE_UNTIL, policy.PREMIUM_PROMO_UNTIL);
  for (const check of [isPremiumPromoActive, policy.isPremiumPromoActive]) {
    assert.equal(check(new Date('2027-01-01T00:00:00Z')), true);
    assert.equal(check(new Date('2027-04-05T05:59:59.999Z')), true);
    assert.equal(check(new Date('2027-04-05T06:00:00Z')), false);
  }
  assert.equal(getDaysRemaining(new Date('2027-04-05T05:59:59.999Z')), 1);
  assert.equal(getDaysRemaining(new Date('2027-04-05T06:00:00Z')), 0);
  assert.equal(getPremiumPromoDeadlineLabel('es-MX'), '4 de abril de 2027');
  assert.equal(getPremiumPromoDeadlineLabel('en-US'), 'April 4, 2027');
});

test('free activation does not overwrite a longer existing entitlement', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../../netlify/functions/activate-premium-promo.js', import.meta.url), 'utf8');
  assert.match(source, /\.eq\('id', user\.id\)\s*\/\/[^\n]+\s*\.or\(`premium_until\.is\.null,premium_until\.lt\.\$\{PREMIUM_PROMO_UNTIL\}`\)/);
  assert.match(source, /profile = current\.data;\s*error = current\.error;/);
});
