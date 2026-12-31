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

test('public DeliApp estimate omits internal margin and processor fee fields', () => {
  const options = {foodCents:25000,km:2,approachKm:1,waitMinutes:5,tipCents:2000};
  for (const paymentMethod of ['cash','transfer_pilot','card_future']) {
    const estimate=computeOrderEconomics({...options,paymentMethod});
    assert.equal(estimate.routePayCents,3600);
    assert.equal(estimate.waitPayCents,0);
    assert.equal(estimate.serviceBaseCents,1500);
    assert.equal(estimate.serviceVatCents,240);
    assert.equal(estimate.serviceFeeCents,1740);
    assert.ok(estimate.deliveryFeeCents>=5500);
    for (const privateKey of ['processorFeeGeobookerCents','processorFeeMerchantCents','contributionCents','operatingCents','reserveCents']) {
      assert.ok(!Object.hasOwn(estimate, privateKey), 'Public estimate must not contain private economics: '+privateKey);
    }
  }
});

test('Plan C applies base cap plus IVA with no duplicate Founder charge', () => {
  for (const plan of ['base','founder_prepaid']) {
    const r=computeMerchantPlanCFee({deliveredFoodCents: 1000000,annualFeeAccruedCents:0,plan});
    assert.equal(r.netChargedToMerchantCents,0);
    assert.equal(r.newAccruedCents,0);
  }
  const r=computeMerchantPlanCFee({deliveredFoodCents:500000,annualFeeAccruedCents:350000});
  assert.equal(r.cappedFeeCents,10000);
  assert.equal(r.vatCents,1600);
  assert.equal(r.netChargedToMerchantCents,11600);
  assert.equal(r.remainingAnnualCapCents,0);
  assert.equal(r.capReached,true);
  const trip=computeOrderEconomics({foodCents:30000,km:5,waitMinutes:7});
  assert.equal(trip.routePayCents,6300);
  assert.equal(trip.waitPayCents,300);
  assert.equal(trip.serviceFeeCents,2088);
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

test('2027 Founder first 1000 verified only, 60% off + IVA', () => {
  for (const rank of [1,1000]) {
    const r=computeAnnualLaunchTier({registrationRank:rank});
    assert.equal(r.annualCents,144000);
    assert.equal(r.totalCents,167040);
    assert.equal(r.discountPct,60);
  }
  for (const rank of [1001,2000,5001]) assert.equal(computeAnnualLaunchTier({registrationRank:rank}).eligible,false);
  assert.throws(()=>computeAnnualLaunchTier({registrationRank:0}));
  assert.equal(computeAnnualLaunchTier({registrationRank:1,now:Date.parse('2028-01-02')}).eligible,false);
  assert.equal(computeAnnualLaunchTier({registrationRank:50,isLargeChain:true}).isEnterprise,true);
});
