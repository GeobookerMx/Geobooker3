// A non-sensitive, short-lived hint for attributing a verified first session.
// Never use it as proof of identity or to grant access.
const KEY = 'geobooker.signup.intent.v1';
const MAX_AGE = 48 * 60 * 60 * 1000;
const PROVIDERS = new Set(['email', 'google', 'apple', 'facebook']);

function availableStorages() {
  const result = [];
  try { if (typeof sessionStorage !== 'undefined') result.push(sessionStorage); } catch { /* optional */ }
  try { if (typeof localStorage !== 'undefined') result.push(localStorage); } catch { /* optional */ }
  return result;
}
export function rememberSignupIntent(provider) {
  if (!PROVIDERS.has(provider)) return;
  const raw = JSON.stringify({ provider, startedAt: Date.now() });
  for (const storage of availableStorages()) {
    try { storage.setItem(KEY, raw); } catch { /* auth must still work */ }
  }
}
export function clearSignupIntent() {
  for (const storage of availableStorages()) {
    try { storage.removeItem(KEY); } catch { /* optional */ }
  }
}
export function consumeVerifiedSignupIntent(user, now = Date.now()) {
  if (!user?.id || user.is_anonymous || !(user.confirmed_at || user.email_confirmed_at || user.phone_confirmed_at)) return null;
  let intent;
  for (const storage of availableStorages()) {
    try {
      const candidate = JSON.parse(storage.getItem(KEY) || 'null');
      if (candidate && PROVIDERS.has(candidate.provider)
          && Number.isFinite(candidate.startedAt)
          && candidate.startedAt <= now && now - candidate.startedAt <= MAX_AGE) {
        intent = candidate;
        break;
      }
    } catch { /* optional */ }
  }
  clearSignupIntent();
  if (!intent) return null;
  const created = Date.parse(user.created_at || '');
  const provider = user.app_metadata?.provider;
  // A returning user must not produce a conversion just because they used
  // the sign-up screen. Suppress ambiguous or old account timestamps.
  if (!Number.isFinite(created) || created < intent.startedAt - 30_000 || created > now + 30_000 || provider !== intent.provider) return null;
  return intent.provider;
}
