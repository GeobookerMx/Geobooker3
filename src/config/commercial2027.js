// Single source for the 2027 Mexico commercial pricing proposal.
// All values are integer minor currency units. Not a payment authorization.
export const VAT_PCT_MX = 16;
export function formatCommercialMxn(minor) {
  if (!Number.isSafeInteger(minor) || minor < 0) throw new Error('Invalid MXN amount');
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2 }).format(minor/100);
}
export const FREE_PREMIUM_UNTIL = Date.parse('2027-04-05T06:00:00Z');
export const LAUNCH_YEAR_START = Date.parse('2027-01-01T06:00:00Z');
export const LAUNCH_YEAR_END = Date.parse('2028-01-01T06:00:00Z');
export const PREMIUM_MONTHLY_BASE = 19900;
export const FOUNDER_ANNUAL_BASE = 360000;
export const FOUNDER_LAUNCH_DISCOUNT_PCT = 60;
export const FOUNDER_MAX_VERIFIED_RANK = 1000;
export const PLAN_C_CAP_BASE = 360000;
export const PLAN_C_RATE_PCT = 5;

export function quoteMxVat(baseMinor, { vatPct = VAT_PCT_MX } = {}) {
  if (!Number.isSafeInteger(baseMinor) || baseMinor < 0 || baseMinor > 1_000_000_000_000) throw new Error('Invalid base amount');
  if (![0, 16].includes(vatPct)) throw new Error('Tax rate requires fiscal review');
  const vatMinor = Math.floor((baseMinor * vatPct + 50) / 100);
  return { baseMinor, vatPct, vatMinor, totalMinor: baseMinor + vatMinor };
}
export function discountMinor(baseMinor, discountPct) {
  if (!Number.isSafeInteger(baseMinor) || baseMinor < 0 || baseMinor > 1_000_000_000_000 ||
      !Number.isInteger(discountPct) || discountPct < 0 || discountPct > 100) throw new Error('Invalid discount');
  return Math.floor((baseMinor * (100 - discountPct) + 50) / 100);
}
export function premiumMonthlyQuote(verifiedRank, now = Date.now()) {
  if (!Number.isSafeInteger(verifiedRank) || verifiedRank < 1) throw new Error('A verified server-assigned registration rank is required');
  if (!Number.isFinite(now)) throw new Error('Invalid timestamp');
  const yearActive = now >= LAUNCH_YEAR_START && now < LAUNCH_YEAR_END;
  const discountPct = !yearActive ? 0 : verifiedRank <= 1000 ? 60 : verifiedRank <= 4000 ? 30 : verifiedRank <= 10000 ? 20 : 0;
  return { discountPct, ...quoteMxVat(discountMinor(PREMIUM_MONTHLY_BASE, discountPct)) };
}
export function founderQuote({ verifiedRank, now = Date.now() } = {}) {
  if (!Number.isSafeInteger(verifiedRank) || verifiedRank < 1) throw new Error('Verified rank required');
  if (!Number.isFinite(now)) throw new Error('Invalid date');
  const eligible = now >= LAUNCH_YEAR_START && now < LAUNCH_YEAR_END && verifiedRank <= FOUNDER_MAX_VERIFIED_RANK;
  if (!eligible) return { eligible: false, quote: null };
  const discountPct = FOUNDER_LAUNCH_DISCOUNT_PCT;
  return { eligible, discountPct, quote: quoteMxVat(discountMinor(FOUNDER_ANNUAL_BASE, discountPct)) };
}
export function computeDeliveredPlanC({ foodBaseMinor, accruedBaseMinor, delivered, plan }) {
  if (!Number.isSafeInteger(foodBaseMinor) || foodBaseMinor < 0 || !Number.isSafeInteger(accruedBaseMinor) || accruedBaseMinor < 0) throw new Error('Invalid food or fee amount');
  if (!['base', 'plan_c', 'founder_prepaid'].includes(plan)) throw new Error('Plan missing');
  if (!delivered || plan !== 'plan_c') return quoteMxVat(0);
  const feeMinor = Math.min(Math.floor((foodBaseMinor * PLAN_C_RATE_PCT + 50) / 100), Math.max(0, PLAN_C_CAP_BASE - accruedBaseMinor));
  return quoteMxVat(feeMinor);
}
export const GEOGRAPHIC_CATALOG = Object.freeze([
  { code: 'premium', baseMinor: 19900, currency: 'MXN', period: 'month' },
  { code: 'city_featured', baseMinor: 49900, currency: 'MXN', period: 'month', maxRotating: 5 },
  { code: 'city_sponsor', baseMinor: 129900, currency: 'MXN', period: 'month', maxConcurrent: 1 },
  { code: 'geographic', baseMinor: 9900, currency: 'USD', period: 'city-month', assisted: true },
  { code: 'founder', baseMinor: 360000, currency: 'MXN', period: 'year', assisted: true },
]);
