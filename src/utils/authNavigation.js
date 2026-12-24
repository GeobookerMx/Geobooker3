const AUTH_NEXT_STORAGE_KEY = 'geobooker.auth.next.v1';
const LEGACY_STORAGE_KEY = 'geobooker_auth_destination';
const AUTH_NEXT_TTL_MS = 30 * 60 * 1000;

// Only routes that can reasonably be an authentication destination.
const ALLOWED_ROUTES = [
  '/dashboard', '/deliapp', '/business', '/space', '/advertise', '/upgrade',
  '/geoscore', '/estudio-mercado', '/claim', '/profile', '/settings', '/categories',
  '/c', '/ciudad', '/cities', '/place', '/biblioteca', '/emprende',
  '/enterprise', '/b2b-connect', '/advertiser', '/markets', '/industries', '/en'
];

export function safeAuthDestination(raw, fallback = '/dashboard') {
  if (typeof raw !== 'string') return fallback;
  const value = raw.trim();
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\') || /[\x00-\x1f\x7f]/.test(value)) return fallback;
  try {
    const parsed = new URL(value, 'https://geobooker.invalid');
    if (parsed.origin !== 'https://geobooker.invalid') return fallback;
    const decoded = decodeURIComponent(parsed.pathname);
    if (decoded.startsWith('//') || decoded.includes('\\') || /[\x00-\x1f\x7f]/.test(decoded)) return fallback;
    // Prevent encoded path separators from changing the allowlisted route.
    if (/%2f|%5c/i.test(parsed.pathname)) return fallback;
    if (decoded !== '/' && !ALLOWED_ROUTES.some(route => decoded === route || decoded.startsWith(route + '/'))) return fallback;
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return fallback;
  }
}

function getQueryNext(searchParams) {
  if (!searchParams) return null;
  const params = typeof searchParams.get === 'function' ? searchParams : new URLSearchParams(searchParams);
  return params.get('next') || params.get('redirect') || null;
}

export function readAuthNext(searchParams, fallback = '/dashboard') {
  const raw = getQueryNext(searchParams);
  return raw ? safeAuthDestination(raw, fallback) : fallback;
}

function storages(persist) {
  const result = [];
  // Storage may be disabled by a privacy setting. Never let that block auth.
  try { if (typeof sessionStorage !== 'undefined') result.push(sessionStorage); } catch { /* ignore */ }
  if (persist) {
    try { if (typeof localStorage !== 'undefined') result.push(localStorage); } catch { /* ignore */ }
  }
  return result;
}

export function rememberAuthNext(destination, { persist = false } = {}) {
  const safe = safeAuthDestination(destination, '');
  if (!safe) return;
  for (const storage of storages(persist)) {
    try {
      storage.setItem(AUTH_NEXT_STORAGE_KEY, JSON.stringify({ to: safe, ts: Date.now() }));
      storage.removeItem(LEGACY_STORAGE_KEY);
    } catch { /* Optional storage must not block authentication. */ }
  }
}

export function clearAuthNext({ persist = false } = {}) {
  for (const storage of storages(persist)) {
    try {
      storage.removeItem(AUTH_NEXT_STORAGE_KEY);
      storage.removeItem(LEGACY_STORAGE_KEY);
    } catch { /* ignore */ }
  }
}

export function peekAuthNext(fallback = '/dashboard', { persist = false } = {}) {
  for (const storage of storages(persist)) {
    try {
      const raw = storage.getItem(AUTH_NEXT_STORAGE_KEY);
      if (raw) {
        const entry = JSON.parse(raw);
        if (Number.isFinite(entry?.ts) && entry.ts <= Date.now() && Date.now() - entry.ts <= AUTH_NEXT_TTL_MS) {
          const safe = safeAuthDestination(entry.to, '');
          if (safe) return safe;
        }
        storage.removeItem(AUTH_NEXT_STORAGE_KEY);
      }
      // Compatibility for users who initiated auth on an older build.
      const legacy = JSON.parse(storage.getItem(LEGACY_STORAGE_KEY) || 'null');
      if (Number.isFinite(legacy?.expires) && legacy.expires > Date.now()
          && legacy.expires - Date.now() <= AUTH_NEXT_TTL_MS) {
        const safe = safeAuthDestination(legacy.path, '');
        if (safe) return safe;
      }
      storage.removeItem(LEGACY_STORAGE_KEY);
    } catch { /* Ignore invalid cache and try the next storage. */ }
  }
  return fallback;
}

export function resolveAuthNext(searchParams, fallback = '/dashboard', options = {}) {
  const query = getQueryNext(searchParams);
  if (query) return safeAuthDestination(query, fallback);
  return peekAuthNext(fallback, options);
}

export function consumeAuthNext(searchParams, fallback = '/dashboard', options = {}) {
  const target = resolveAuthNext(searchParams, fallback, options);
  clearAuthNext(options);
  return target;
}

export function buildAuthPath(basePath, nextDestination) {
  const safe = safeAuthDestination(nextDestination, '');
  if (!safe || safe === '/dashboard') return basePath;
  return `${basePath}?next=${encodeURIComponent(safe)}`;
}
