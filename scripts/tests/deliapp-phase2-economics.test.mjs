import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  buildMonthlyAccountingCsv,
  computeAnnualLaunchTier,
  computeMerchantPlanCFee,
  computeOrderEconomics,
  computeSatWithholdings,
  evaluateCourierLftThreshold
} from '../../src/features/deliapp/economics.js';

const ROOT = process.cwd();

test('computeOrderEconomics handles pilot cash/SPEI without Stripe fees and keeps positive margin', () => {
  const cashRes = computeOrderEconomics({
    foodCents: 25000,
    km: 2,
    approachKm: 1,
    waitMinutes: 5,
    tipCents: 2000,
    paymentMethod: 'cash'
  });

  assert.equal(cashRes.routePayCents, 3600);
  assert.equal(cashRes.waitPayCents, 0);
  assert.equal(cashRes.serviceFeeCents, 1500); // 6% of $250
  assert.equal(cashRes.processorFeeGeobookerCents, 0);
  assert.equal(cashRes.processorFeeMerchantCents, 0);
  assert.ok(cashRes.deliveryFeeCents >= 5500);
  assert.ok(cashRes.contributionCents > 0);

  const cardRes = computeOrderEconomics({
    foodCents: 25000,
    km: 2,
    approachKm: 1,
    waitMinutes: 5,
    tipCents: 2000,
    paymentMethod: 'card_future'
  });
  assert.ok(cardRes.processorFeeGeobookerCents > 0);
  assert.ok(cashRes.contributionCents > cardRes.contributionCents);
});

test('computeMerchantPlanCFee enforces $3,600 MXN annual cap and $600 founder bonus', () => {
  const firstMonthFounder = computeMerchantPlanCFee({
    deliveredFoodCents: 1000000, // $10,000 sales -> $500 5% fee
    annualFeeAccruedCents: 0,
    isFounder: true,
    founderCreditRemainingCents: 60000
  });
  assert.equal(firstMonthFounder.rawFeeCents, 50000);
  assert.equal(firstMonthFounder.founderCreditAppliedCents, 50000);
  assert.equal(firstMonthFounder.netChargedToMerchantCents, 0);
  assert.equal(firstMonthFounder.remainingAnnualCapCents, 310000);

  const nearCap = computeMerchantPlanCFee({
    deliveredFoodCents: 500000, // 5% = $250
    annualFeeAccruedCents: 350000, // only $100 left to hit $3,600 cap
    isFounder: false
  });
  assert.equal(nearCap.cappedFeeCents, 10000);
  assert.equal(nearCap.remainingAnnualCapCents, 0);
  assert.equal(nearCap.capReached, true);
});

test('computeSatWithholdings enforces Art. 113-A/18-J rates with vs without RFC', () => {
  const courierWithRfc = computeSatWithholdings({
    subjectType: 'courier',
    taxableGrossCents: 10000,
    hasValidRfc: true
  });
  assert.equal(courierWithRfc.isrCents, 210); // 2.1%
  assert.equal(courierWithRfc.ivaCents, 800); // 8%

  const courierNoRfc = computeSatWithholdings({
    subjectType: 'courier',
    taxableGrossCents: 10000,
    hasValidRfc: false
  });
  assert.equal(courierNoRfc.isrCents, 2000); // 20%
  assert.equal(courierNoRfc.ivaCents, 1600); // 16%

  const merchantWithRfc = computeSatWithholdings({
    subjectType: 'merchant',
    taxableGrossCents: 10000,
    hasValidRfc: true
  });
  assert.equal(merchantWithRfc.isrCents, 250); // 2.5%
  assert.equal(merchantWithRfc.ivaCents, 800); // 8%
});

test('evaluateCourierLftThreshold applies STPS vehicle exclusions and classifies IMSS threshold', () => {
  const motoLow = evaluateCourierLftThreshold({
    monthlyGrossRouteCents: 800000, // $8,000 MXN
    vehicleType: 'moto',
    monthlyMinWageCents: 958247
  });
  assert.equal(motoLow.exclusionRate, 0.30);
  assert.equal(motoLow.stpsNetIncomeCents, 560000); // $5,600 net
  assert.equal(motoLow.reachesImssThreshold, false);

  const carHigh = evaluateCourierLftThreshold({
    monthlyGrossRouteCents: 1800000, // $18,000 MXN
    vehicleType: 'car',
    monthlyMinWageCents: 958247
  });
  assert.equal(carHigh.exclusionRate, 0.36);
  assert.equal(carHigh.stpsNetIncomeCents, 1152000); // $11,520 net >= $9,582.47
  assert.equal(carHigh.reachesImssThreshold, true);
});

test('buildMonthlyAccountingCsv separates third-party food/tips from Geobooker revenue', () => {
  const csv = buildMonthlyAccountingCsv({
    year: 2026,
    month: 12,
    accountant_deadline: '2027-01-10',
    delivered_orders_count: 50,
    third_party_food_gmv_cents: 1250000,
    third_party_tips_cents: 75000,
    geobooker_total_own_revenue_cents: 412500
  });
  assert.match(csv, /2027-01-10/);
  assert.match(csv, /NO ingreso Geobooker/);
  assert.match(csv, /TOTAL INGRESOS PROPIOS GEOBOOKER/);
  assert.match(csv, /4125\.00/);
});

test('Phase 2 SQL migration enforces RLS, anti-self-verification and admin guards', () => {
  const sql = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/20261214180000_deliapp_phase2_economics_ledger.sql'),
    'utf8'
  );
  for (const tbl of [
    'deliapp_payout_accounts',
    'deliapp_merchant_plans',
    'deliapp_orders',
    'deliapp_order_events',
    'deliapp_settlement_batches',
    'deliapp_ledger_entries'
  ]) {
    assert.ok(sql.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`), `Missing RLS on ${tbl}`);
  }
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.deliapp_guard_payout_account()'));
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.admin_get_monthly_accounting_cut('));
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.admin_get_courier_lft_thresholds('));
  assert.ok(sql.includes("IF NOT public.deliapp_is_admin() THEN\n        RAISE EXCEPTION 'Admin access required';"));
});

test('computeAnnualLaunchTier enforces 1000 free / 1000 at 50% / 3000 at 25% and routes large chains to Geobooker Empresas', () => {
  assert.equal(computeAnnualLaunchTier({ registrationRank: 1 }).annualCents, 0);
  assert.equal(computeAnnualLaunchTier({ registrationRank: 1000 }).discountPct, 100);
  assert.equal(computeAnnualLaunchTier({ registrationRank: 1001 }).discountPct, 50);
  assert.equal(computeAnnualLaunchTier({ registrationRank: 2000 }).annualCents, 180000);
  assert.equal(computeAnnualLaunchTier({ registrationRank: 2001 }).discountPct, 25);
  assert.equal(computeAnnualLaunchTier({ registrationRank: 5000 }).annualCents, 270000);
  assert.equal(computeAnnualLaunchTier({ registrationRank: 5001 }).annualCents, 360000);

  const chain = computeAnnualLaunchTier({ registrationRank: 50, isLargeChain: true });
  assert.equal(chain.isEnterprise, true);
  assert.equal(chain.code, 'geobooker_empresas');
  assert.equal(chain.annualCents, null);
});
