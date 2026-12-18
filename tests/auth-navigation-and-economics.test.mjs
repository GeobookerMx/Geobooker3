import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { safeAuthDestination, readAuthNext, buildAuthPath } from '../src/utils/authNavigation.js';
import { computeOrderEconomics } from '../src/features/deliapp/economics.js';

test('safeAuthDestination blocks open redirects and non-allowed paths', () => {
  assert.equal(safeAuthDestination('//evil.com'), '/dashboard');
  assert.equal(safeAuthDestination('https://evil.com/deliapp'), '/dashboard');
  assert.equal(safeAuthDestination('/https://evil.com'), '/dashboard');
  assert.equal(safeAuthDestination('/login'), '/dashboard');
  assert.equal(safeAuthDestination('/unknown-route'), '/dashboard');
  assert.equal(safeAuthDestination('/deliapp/negocios'), '/deliapp/negocios');
  assert.equal(safeAuthDestination('/deliapp/repartidor?tab=1'), '/deliapp/repartidor?tab=1');
});

test('readAuthNext unifies next with redirect fallback', () => {
  assert.equal(readAuthNext('?next=%2Fdeliapp%2Fnegocios'), '/deliapp/negocios');
  assert.equal(readAuthNext('?redirect=%2Fdeliapp%2Frepartidor'), '/deliapp/repartidor');
  assert.equal(readAuthNext('?next=%2F%2Fevil.com'), '/dashboard');
  assert.equal(buildAuthPath('/signup', '/deliapp/negocios'), '/signup?next=%2Fdeliapp%2Fnegocios');
});

test('client computeOrderEconomics never exposes internal margins or reserves', () => {
  const res = computeOrderEconomics({
    foodCents: 25000,
    km: 3,
    approachKm: 1,
    waitMinutes: 5,
    tipCents: 1500,
    expenseCents: 1200
  });
  assert.equal(res.isEstimate, true);
  assert.equal(res.courierNetAfterUserExpensesCents, res.courierTotalWithTipCents - 1200);
  for (const forbidden of ['reserveCents', 'operatingCents', 'contributionCents', 'minimumChargesCents', 'netChargesExIvaCents', 'processorFeeGeobookerCents']) {
    assert.equal(Object.hasOwn(res, forbidden), false, `Forbidden internal key leaked: ${forbidden}`);
  }
});

test('server deliapp-economics rejects unauthenticated admin requests', async () => {
  const code = readFileSync('netlify/functions/deliapp-economics.js', 'utf8');
  assert.match(code, /rejectUnauthorizedOrigin/);
  assert.match(code, /statusCode:\s*403/);
});
