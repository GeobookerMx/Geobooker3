/**
 * DeliApp by Geobooker — Phase 2 Economic, Settlement, SAT Withholding & LFT Engine.
 * Pure JS (isomorphic: used in UI and Node test suite). All monetary inputs/outputs in MXN cents.
 */

import { quoteMxVat, founderQuote, discountMinor, computeDeliveredPlanC, FOUNDER_ANNUAL_BASE, FOUNDER_LAUNCH_DISCOUNT_PCT, PLAN_C_CAP_BASE, LAUNCH_YEAR_START } from '../../config/commercial2027.js';

export const PILOT_PAYMENT_METHODS = {
  cash: 'Efectivo en entrega',
  transfer_pilot: 'Transferencia / SPEI verificado',
  card_future: 'Tarjeta bancaria (Stripe México · próxima fase)'
};

export const PAYOUT_CALENDAR = {
  courier: [
    {
      window: 'Viernes 00:00 – Lunes 23:59 (CDMX)',
      cutDay: 'Martes 08:00 h',
      depositDay: 'Martes (SPEI a CLABE verificada)',
      note: 'Descuenta saldo de efectivo retenido por cobrar en puerta; 100% de propinas transferidas íntegras.'
    },
    {
      window: 'Martes 00:00 – Jueves 23:59 (CDMX)',
      cutDay: 'Viernes 08:00 h',
      depositDay: 'Viernes (SPEI a CLABE verificada)',
      note: 'Cumple LFT Art. 291-K (cortes nunca mayores a 1 semana).'
    }
  ],
  merchant: {
    window: 'Cortes martes y viernes (CDMX), sujetos a conciliación',
    statementDay: 'Estado de cuenta por folio antes del depósito',
    depositDay: 'Martes y viernes (programa previsto, pendiente validación)',
    planLabel: 'Plan base: 0% sobre platillos. Plan C opcional: 5% + IVA sobre alimentos entregados y pagados, tope anual $3,600 + IVA ($4,176 total).',
    founderLabel: 'Anual Fundador: $3,600 + IVA; primeros 1,000 negocios verificados en México durante 2027, $1,440 + IVA ($1,670.40 total). Incluye Premium y Plan C prepagado, sin otro 5%.'
  },
  geobookerAccountant: {
    window: 'Día 1 al último día del mes calendario (America/Mexico_City)',
    closeDays: 'Días 1 a 5 del mes siguiente (cierre automático y auditoría de folios)',
    deadlineDay: 10,
    satDeadlineDay: 17,
    rule: 'Reporte mensual CSV + JSON listo antes del día 10 para envío a contadora, separando ingresos propios de Geobooker vs. flujo de terceros (alimentos de restaurantes y 100% propinas).'
  }
};

export const STPS_EXCLUSION_RATES = {
  car: 0.36,
  auto: 0.36,
  moto: 0.30,
  bicycle: 0.12,
  bici: 0.12,
  ebike: 0.12,
  walking: 0.12
};

// Reference 2026 monthly minimum wage CDMX fallback in cents ($9,582.47 MXN approx.)
export const DEFAULT_CDMX_MONTHLY_MIN_WAGE_CENTS = 958247;

export const SAT_WITHHOLDING_RATES = {
  courierWithRfc: { isr: 0.021, iva: 0.08, label: 'Con RFC (2.1% ISR + 8% IVA)' },
  courierWithoutRfc: { isr: 0.20, iva: 0.16, label: 'Sin RFC (20% ISR + 16% IVA)' },
  merchantWithRfc: { isr: 0.025, iva: 0.08, label: 'Con RFC (2.5% ISR + 8% IVA)' },
  merchantWithoutRfc: { isr: 0.20, iva: 0.16, label: 'Sin RFC (20% ISR + 16% IVA)' }
};

const founderLaunchBase = discountMinor(FOUNDER_ANNUAL_BASE, FOUNDER_LAUNCH_DISCOUNT_PCT);
export const LAUNCH_2027_TIERS = [
  { code: 'founder_2027', range: 'Primeros 1,000 negocios MX verificados', discountPct: 60,
    annualCents: founderLaunchBase, totalCents: quoteMxVat(founderLaunchBase).totalMinor,
    summary: 'Oferta 2027 sujeta a cupo y verificación. Premium y Plan C prepagado por 12 meses; sin otro 5%.' }
];

// Illustrative only; authorization and verified rank must come from server.
export function computeAnnualLaunchTier({ registrationRank, isLargeChain = false, now = LAUNCH_YEAR_START } = {}) {
  if (isLargeChain) return { code:'geobooker_empresas', discountPct:0, annualCents:null, isEnterprise:true, eligible:false };
  const result=founderQuote({verifiedRank:registrationRank,now});
  return result.eligible
    ? {code:'founder_2027', discountPct:result.discountPct, annualCents:result.quote.baseMinor, totalCents:result.quote.totalMinor, eligible:true,isEnterprise:false}
    : {code:'founder_not_eligible', discountPct:0, annualCents:null,totalCents:null,eligible:false,isEnterprise:false};
}

export const formatMXN = (cents) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format((Number(cents) || 0) / 100);

export const DELIAPP_TERMS_VERSION = '2027-mx-estimacion-v1';

/**
 * Public order estimate for visitor/customer/courier screens.
 * Internal margins, operating costs, reserves and contribution formulas live
 * exclusively on the server (netlify/functions/deliapp-economics.js).
 */
export function computeOrderEconomics({
  foodCents = 25000,
  km = 2,
  approachKm = 1,
  waitMinutes = 5,
  tipCents = 0,
  expenseCents = 0
} = {}) {
  const safeFood = Math.max(0, Math.round(Number(foodCents) || 0));
  const extraKm = Math.max(0, Number(km || 0) - 2);
  // Approach requires independent route validation, not an automatic extra charge.
  const extraWait = Math.max(0, Number(waitMinutes || 0) - 5);
  const safeTip = Math.max(0, Math.round(Number(tipCents) || 0));
  const safeExpense = Math.max(0, Math.round(Number(expenseCents) || 0));

  const routePayCents = 3600 + Math.round(extraKm * 900);
  const waitPayCents = Math.round(extraWait * 150);
  const courierPayBeforeTipCents = routePayCents + waitPayCents;
  const courierTotalWithTipCents = courierPayBeforeTipCents + safeTip;
  const courierNetAfterUserExpensesCents = Math.max(0, courierTotalWithTipCents - safeExpense);

  const serviceBaseCents = Math.round(safeFood * 0.06);
  const serviceTax = quoteMxVat(serviceBaseCents);
  const serviceFeeCents = serviceTax.totalMinor;
  const deliveryFeeCents = 5500 + Math.round(extraKm * 1000);
  const chargesCents = deliveryFeeCents + serviceFeeCents;
  const customerTotalCents = safeFood + chargesCents + safeTip;

  return {
    termsVersion: DELIAPP_TERMS_VERSION,
    isEstimate: true,
    foodCents: safeFood,
    routePayCents,
    waitPayCents,
    courierPayBeforeTipCents,
    courierTotalWithTipCents,
    courierNetAfterUserExpensesCents,
    serviceFeeCents,
    serviceBaseCents,
    serviceVatCents: serviceTax.vatMinor,
    deliveryFeeCents,
    chargesCents,
    customerTotalCents
  };
}

/**
 * Example only. Fiscal and payment authority is the server.
 * Base and prepaid Founder do not accrue a second Plan C charge.
 */
export function computeMerchantPlanCFee({ deliveredFoodCents = 0, annualFeeAccruedCents = 0, plan = 'plan_c' } = {}) {
  const food=Math.max(0,Math.round(deliveredFoodCents));
  const accrued=Math.min(PLAN_C_CAP_BASE,Math.max(0,Math.round(annualFeeAccruedCents)));
  const fee=computeDeliveredPlanC({foodBaseMinor:food,accruedBaseMinor:accrued,delivered:true,plan});
  const newAccruedCents=accrued+fee.baseMinor;
  return {cappedFeeCents:fee.baseMinor,vatCents:fee.vatMinor,netChargedToMerchantCents:fee.totalMinor,
    newAccruedCents, remainingAnnualCapCents:plan==='plan_c'?PLAN_C_CAP_BASE-newAccruedCents:0,
    capReached:plan==='plan_c'&&newAccruedCents===PLAN_C_CAP_BASE};
}

/**
 * SAT Art. 113-A LISR & Art. 18-J LIVA withholding breakdown.
 * Note: voluntary courier tips passed 100% are excluded from platform delivery base.
 */
export function computeSatWithholdings({
  subjectType = 'courier',
  taxableGrossCents = 0,
  hasValidRfc = true
} = {}) {
  const safeBase = Math.max(0, Math.round(taxableGrossCents));
  const profile =
    subjectType === 'merchant'
      ? hasValidRfc
        ? SAT_WITHHOLDING_RATES.merchantWithRfc
        : SAT_WITHHOLDING_RATES.merchantWithoutRfc
      : hasValidRfc
        ? SAT_WITHHOLDING_RATES.courierWithRfc
        : SAT_WITHHOLDING_RATES.courierWithoutRfc;

  const isrCents = Math.round(safeBase * profile.isr);
  const ivaCents = Math.round(safeBase * profile.iva);
  return {
    isrRate: profile.isr,
    ivaRate: profile.iva,
    label: profile.label,
    isrCents,
    ivaCents,
    totalWithheldCents: isrCents + ivaCents,
    netAfterTaxCents: Math.max(0, safeBase - isrCents - ivaCents)
  };
}

/**
 * LFT Art. 291-A to 291-C / STPS monthly net threshold calculator.
 * Checks whether a courier becomes subordinate (IMSS full coverage) or independent
 * (mandatory work-risk insurance during active trip only).
 */
export function evaluateCourierLftThreshold({
  monthlyGrossRouteCents = 0,
  vehicleType = 'moto',
  monthlyMinWageCents = DEFAULT_CDMX_MONTHLY_MIN_WAGE_CENTS
} = {}) {
  const exclusionRate = STPS_EXCLUSION_RATES[vehicleType] ?? STPS_EXCLUSION_RATES.bicycle;
  const exclusionCents = Math.round(Math.max(0, monthlyGrossRouteCents) * exclusionRate);
  const stpsNetIncomeCents = Math.max(0, monthlyGrossRouteCents - exclusionCents);
  const reachesImssThreshold = stpsNetIncomeCents >= monthlyMinWageCents;

  return {
    exclusionRate,
    exclusionCents,
    stpsNetIncomeCents,
    monthlyMinWageCents,
    reachesImssThreshold,
    classification: reachesImssThreshold
      ? 'Subordinado digital (>= 1 SM CDMX neto: IMSS completo + prestaciones proporcionales)'
      : 'Independiente digital (< 1 SM CDMX neto: seguro obligatorio de riesgos de trabajo en viaje activo)'
  };
}

/**
 * Generates an accountant-ready CSV for Geobooker's Day-10 monthly close.
 */
export function buildMonthlyAccountingCsv(summary) {
  const s = summary || {};
  const rows = [
    ['Concepto', 'Categoria Fiscal / Contable', 'Monto MXN'],
    ['Periodo', `${s.year || ''}-${String(s.month || '').padStart(2, '0')}`, ''],
    ['Fecha limite contadora', s.accountant_deadline || 'Dia 10 del mes siguiente', ''],
    ['Pedidos entregados', 'Operacion', String(s.delivered_orders_count || 0)],
    ['Pedidos en efectivo (piloto)', 'Conciliacion custodia', String(s.cash_orders_count || 0)],
    ['Pedidos transferencia (piloto)', 'SPEI verificado', String(s.transfer_orders_count || 0)],
    ['Venta alimentos terceros (NO ingreso Geobooker)', 'Pasivo / Flujo restaurantes', ((s.third_party_food_gmv_cents || 0) / 100).toFixed(2)],
    ['Propinas 100% repartidor (NO ingreso Geobooker)', 'Pasivo / Flujo repartidores', ((s.third_party_tips_cents || 0) / 100).toFixed(2)],
    ['Ingreso Geobooker: Cargos de envio', 'Ingreso propio gravado', ((s.geobooker_delivery_fee_cents || 0) / 100).toFixed(2)],
    ['Ingreso Geobooker: Servicio 6%', 'Ingreso propio gravado', ((s.geobooker_service_fee_cents || 0) / 100).toFixed(2)],
    ['Ingreso Geobooker: Plan C 5% comercios', 'Ingreso comercial', ((s.geobooker_commercial_fee_cents || 0) / 100).toFixed(2)],
    ['Bonificacion Fundadores aplicada', 'Descuento comercial', ((s.geobooker_founder_credits_cents || 0) / 100).toFixed(2)],
    ['TOTAL INGRESOS PROPIOS GEOBOOKER', 'Base contable mensual', ((s.geobooker_total_own_revenue_cents || 0) / 100).toFixed(2)],
    ['Pago ruta + espera a repartidores', 'Costo operativo reparto', ((s.courier_gross_without_tips_cents || 0) / 100).toFixed(2)],
    ['ISR retenido repartidores (Art. 113-A)', 'Entero SAT dia 17', ((s.isr_withheld_couriers_cents || 0) / 100).toFixed(2)],
    ['IVA retenido repartidores (Art. 18-J)', 'Entero SAT dia 17', ((s.iva_withheld_couriers_cents || 0) / 100).toFixed(2)],
    ['ISR retenido comercios (Art. 113-A)', 'Entero SAT dia 17', ((s.isr_withheld_merchants_cents || 0) / 100).toFixed(2)],
    ['IVA retenido comercios (Art. 18-J)', 'Entero SAT dia 17', ((s.iva_withheld_merchants_cents || 0) / 100).toFixed(2)],
    ['Margen de contribucion bruto Geobooker', 'Resultado operativo', ((s.geobooker_contribution_margin_cents || 0) / 100).toFixed(2)]
  ];
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
}
