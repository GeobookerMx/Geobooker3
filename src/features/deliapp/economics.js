/**
 * DeliApp by Geobooker — Phase 2 Economic, Settlement, SAT Withholding & LFT Engine.
 * Pure JS (isomorphic: used in UI and Node test suite). All monetary inputs/outputs in MXN cents.
 */

export const PILOT_PAYMENT_METHODS = {
  cash: 'Efectivo en entrega (Piloto sin Stripe)',
  transfer_pilot: 'Transferencia / SPEI verificado (Piloto sin Stripe)',
  card_future: 'Tarjeta bancaria (Stripe México — Fase posterior)'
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
    window: 'Lunes 00:00 – Domingo 23:59 (CDMX)',
    statementDay: 'Lunes (estado de cuenta por folio)',
    depositDay: 'Miércoles (SPEI a CLABE del comercio)',
    planLabel: 'Plan C Híbrido: 5% sobre venta de alimentos entregados, topado a $3,600 MXN/año (IVA incluido) por sucursal; 0% el resto del año contractual.',
    founderLabel: 'Promo Fundadores (primeras 30 sucursales verificadas): bonificación de hasta $600 MXN o 60 días desde activación.'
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

export const LAUNCH_2027_TIERS = [
  {
    code: 'tier_1_free_2027',
    range: 'Primeros 1,000 negocios MX',
    discountPct: 100,
    annualCents: 0,
    effectiveFrom: '2027-01-01',
    summary: 'Anualidad 100% GRATIS a partir del 1 de enero de 2027 + pin opcional en el mapa de Geobooker.'
  },
  {
    code: 'tier_2_50pct',
    range: 'Siguientes 1,000 negocios (#1,001–#2,000)',
    discountPct: 50,
    annualCents: 180000,
    effectiveFrom: '2027-01-01',
    summary: '50% de descuento en la suscripción anual ($1,800 MXN/año IVA incl.) por local.'
  },
  {
    code: 'tier_3_25pct',
    range: 'Siguientes 3,000 negocios (#2,001–#5,000)',
    discountPct: 25,
    annualCents: 270000,
    effectiveFrom: '2027-01-01',
    summary: '25% de descuento en la suscripción anual ($2,700 MXN/año IVA incl.) por local.'
  }
];

/**
 * Evaluates the Mexico 2027 annual subscription launch tier per independent branch.
 * Large chains are routed to Geobooker Empresas (custom volume packages & alliances).
 */
export function computeAnnualLaunchTier({
  registrationRank = 1,
  isLargeChain = false,
  baseAnnualCents = 360000
} = {}) {
  if (isLargeChain) {
    return {
      code: 'geobooker_empresas',
      discountPct: 0,
      annualCents: null,
      isEnterprise: true,
      label: 'Geobooker Empresas · Paquetes por volumen y alianzas comerciales'
    };
  }
  const rank = Math.max(1, Math.round(Number(registrationRank) || 1));
  if (rank <= 1000) {
    return {
      code: 'tier_1_free_2027',
      discountPct: 100,
      annualCents: 0,
      isEnterprise: false,
      label: 'Tramo 1 (Primeros 1,000 MX) · Anualidad GRATIS desde 1 ene 2027'
    };
  }
  if (rank <= 2000) {
    return {
      code: 'tier_2_50pct',
      discountPct: 50,
      annualCents: Math.round(baseAnnualCents * 0.5),
      isEnterprise: false,
      label: 'Tramo 2 (#1,001–#2,000 MX) · 50% de descuento anual'
    };
  }
  if (rank <= 5000) {
    return {
      code: 'tier_3_25pct',
      discountPct: 25,
      annualCents: Math.round(baseAnnualCents * 0.75),
      isEnterprise: false,
      label: 'Tramo 3 (#2,001–#5,000 MX) · 25% de descuento anual'
    };
  }
  return {
    code: 'standard_plan_c',
    discountPct: 0,
    annualCents: baseAnnualCents,
    isEnterprise: false,
    label: 'Tarifa estándar Plan C ($3,600 MXN/año IVA incl.)'
  };
}

export const formatMXN = (cents) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format((Number(cents) || 0) / 100);

/**
 * Computes unit economics per order. Works both without Stripe (pilot cash/transfer)
 * and with Stripe comparison (card_future).
 */
export function computeOrderEconomics({
  foodCents = 25000,
  km = 2,
  approachKm = 1,
  waitMinutes = 5,
  tipCents = 0,
  paymentMethod = 'cash',
  provisionPct = 15,
  operatingCents = 700
} = {}) {
  const safeFood = Math.max(0, Math.round(foodCents));
  const extraKm = Math.max(0, Number(km) - 2);
  const extraApproach = Math.max(0, Number(approachKm) - 1);
  const extraWait = Math.max(0, Number(waitMinutes) - 5);

  const routePayCents = 3600 + Math.round(extraKm * 600 + extraApproach * 400);
  const waitPayCents = Math.round(extraWait * 150);
  const courierPayBeforeTipCents = routePayCents + waitPayCents;
  const reserveCents = Math.round((courierPayBeforeTipCents * Number(provisionPct)) / 100);
  const serviceFeeCents = Math.round(safeFood * 0.06);

  // Unified minimum floor guarantees >= $4 MXN margin even if client switches to card later
  const minimumChargesCents =
    Math.ceil(
      (courierPayBeforeTipCents + reserveCents + operatingCents + 400 + 5000 * 0.036) /
        (1 / 1.16 - 0.036) /
        100
    ) * 100;

  const baseShippingCents = 5500 + Math.round(extraKm * 1000);
  const deliveryFeeCents = Math.max(baseShippingCents, minimumChargesCents - serviceFeeCents);
  const chargesCents = deliveryFeeCents + serviceFeeCents;
  const customerTotalCents = safeFood + chargesCents + Math.max(0, Math.round(tipCents));

  const isCard = paymentMethod === 'card_future';
  const processorFeeGeobookerCents = isCard ? Math.round((chargesCents + tipCents) * 0.036) : 0;
  const processorFeeMerchantCents = isCard ? Math.round((safeFood * 0.036 + 300) * 1.16) : 0;

  const netChargesExIvaCents = Math.round(chargesCents / 1.16);
  const contributionCents =
    netChargesExIvaCents -
    courierPayBeforeTipCents -
    reserveCents -
    operatingCents -
    processorFeeGeobookerCents;

  return {
    foodCents: safeFood,
    routePayCents,
    waitPayCents,
    courierPayBeforeTipCents,
    courierTotalWithTipCents: courierPayBeforeTipCents + Math.max(0, Math.round(tipCents)),
    reserveCents,
    operatingCents,
    serviceFeeCents,
    deliveryFeeCents,
    chargesCents,
    minimumChargesCents,
    customerTotalCents,
    processorFeeGeobookerCents,
    processorFeeMerchantCents,
    netChargesExIvaCents,
    contributionCents
  };
}

/**
 * Computes Plan C hybrid fee (5% up to $3,600 MXN/yr IVA incl.) + Founders credit ($600 / 60 days).
 */
export function computeMerchantPlanCFee({
  deliveredFoodCents = 0,
  annualFeeAccruedCents = 0,
  annualCapCents = 360000,
  commercialRate = 0.05,
  isFounder = false,
  founderCreditRemainingCents = 60000,
  founderExpired = false
} = {}) {
  const safeFood = Math.max(0, Math.round(deliveredFoodCents));
  const rawFeeCents = Math.round(safeFood * commercialRate);
  const capRemainingBefore = Math.max(0, annualCapCents - annualFeeAccruedCents);
  const cappedFeeCents = Math.min(rawFeeCents, capRemainingBefore);

  const usableFounderCredit =
    isFounder && !founderExpired ? Math.min(cappedFeeCents, Math.max(0, founderCreditRemainingCents)) : 0;

  const netChargedToMerchantCents = Math.max(0, cappedFeeCents - usableFounderCredit);
  const newAccruedCents = Math.min(annualCapCents, annualFeeAccruedCents + cappedFeeCents);

  return {
    rawFeeCents,
    cappedFeeCents,
    founderCreditAppliedCents: usableFounderCredit,
    netChargedToMerchantCents,
    newAccruedCents,
    remainingAnnualCapCents: Math.max(0, annualCapCents - newAccruedCents),
    capReached: newAccruedCents >= annualCapCents
  };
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
