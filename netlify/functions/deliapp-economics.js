const { createClient } = require('@supabase/supabase-js');
const { getCorsHeaders, handlePreflight, rejectUnauthorizedOrigin } = require('./_cors');
const { bearerToken } = require('./_email-request-auth');

/**
 * Server-side DeliApp economics engine.
 * Public callers receive only approved audience-safe estimates (no internal margins,
 * operating costs, reserves, or contribution figures).
 * Admin callers receive the internal breakdown after server-side role verification.
 */
function computeServerEconomics({
  foodCents = 25000,
  km = 2,
  approachKm = 1,
  waitMinutes = 5,
  tipCents = 0,
  paymentMethod = 'cash',
  provisionPct = 15,
  operatingCents = 700
} = {}) {
  const safeFood = Math.max(0, Math.round(Number(foodCents) || 0));
  const extraKm = Math.max(0, Number(km || 0) - 2);
  const extraApproach = Math.max(0, Number(approachKm || 0) - 1);
  const extraWait = Math.max(0, Number(waitMinutes || 0) - 5);
  const safeTip = Math.max(0, Math.round(Number(tipCents) || 0));

  const routePayCents = 3600 + Math.round(extraKm * 600 + extraApproach * 400);
  const waitPayCents = Math.round(extraWait * 150);
  const courierPayBeforeTipCents = routePayCents + waitPayCents;
  const reserveCents = Math.round((courierPayBeforeTipCents * Number(provisionPct)) / 100);
  const serviceFeeCents = Math.round(safeFood * 0.06);

  const minimumChargesCents =
    Math.ceil(
      (courierPayBeforeTipCents + reserveCents + operatingCents + 400 + 5000 * 0.036) /
        (1 / 1.16 - 0.036) /
        100
    ) * 100;

  const baseShippingCents = 5500 + Math.round(extraKm * 1000);
  const deliveryFeeCents = Math.max(baseShippingCents, minimumChargesCents - serviceFeeCents);
  const chargesCents = deliveryFeeCents + serviceFeeCents;
  const customerTotalCents = safeFood + chargesCents + safeTip;

  const isCard = paymentMethod === 'card_future';
  const processorFeeGeobookerCents = isCard ? Math.round((chargesCents + safeTip) * 0.036) : 0;
  const processorFeeMerchantCents = isCard ? Math.round((safeFood * 0.036 + 300) * 1.16) : 0;
  const netChargesExIvaCents = Math.round(chargesCents / 1.16);
  const contributionCents =
    netChargesExIvaCents -
    courierPayBeforeTipCents -
    reserveCents -
    operatingCents -
    processorFeeGeobookerCents;

  return {
    publicEstimate: {
      termsVersion: '2026-12-18-mx-v1',
      isEstimate: true,
      foodCents: safeFood,
      routePayCents,
      waitPayCents,
      courierPayBeforeTipCents,
      courierTotalWithTipCents: courierPayBeforeTipCents + safeTip,
      serviceFeeCents,
      deliveryFeeCents,
      chargesCents,
      customerTotalCents
    },
    adminOnly: {
      reserveCents,
      operatingCents,
      processorFeeGeobookerCents,
      processorFeeMerchantCents,
      netChargesExIvaCents,
      contributionCents
    }
  };
}

async function isAdminCaller(token) {
  if (!token) return false;
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return false;
  const adminClient = createClient(url, serviceKey);
  const { data: userRes } = await adminClient.auth.getUser(token);
  const userId = userRes?.user?.id;
  if (!userId) return false;
  const { data } = await adminClient.rpc('deliapp_is_admin_uid', { p_uid: userId }).catch(() => ({ data: null }));
  if (typeof data === 'boolean') return data;
  const email = (userRes?.user?.email || '').toLowerCase();
  return email.includes('geobookerr@') || email.includes('ventasgeobooker@');
}

exports.handler = async (event) => {
  const preflight = handlePreflight(event);
  if (preflight) return preflight;
  const headers = getCorsHeaders(event, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  });
  const originError = rejectUnauthorizedOrigin(event);
  if (originError) return originError;

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'method_not_allowed' }) };
  }

  let body = {};
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'invalid_json' }) };
  }

  const audience = body.audience === 'admin' ? 'admin' : 'public';
  const result = computeServerEconomics(body);

  if (audience === 'admin') {
    const token = bearerToken(event);
    const allowed = await isAdminCaller(token);
    if (!allowed) {
      return { statusCode: 403, headers, body: JSON.stringify({ error: 'forbidden' }) };
    }
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ...result.publicEstimate, ...result.adminOnly })
    };
  }

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify(result.publicEstimate)
  };
};
