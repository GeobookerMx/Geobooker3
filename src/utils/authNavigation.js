const AUTH_NEXT_STORAGE_KEY = 'geobooker.auth.next.v1';
const AUTH_NEXT_TTL_MS = 30 * 60 * 1000;

const ALLOWED_INTERNAL_PREFIXES = [
  '/dashboard',
  '/deliapp',
  '/business/',
  '/space/',
  '/advertise',
  '/upgrade',
  '/geoscore',
  '/claim',
  '/profile',
  '/settings',
  '/welcome',
  '/categories'
];

/**
 * Validates that a post-auth destination is a safe internal relative route.
 * Never grants roles or allows open redirects (protocol-relative, external URLs, etc.).
 */
export function safeAuthDestination(raw, fallback = '/dashboard') {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  if (/[\r\n\0]/.test(trimmed) || /^\/https?:/i.test(trimmed)) {
    return fallback;
  }

  let parsed;
  try {
    parsed = new URL(trimmed, 'https://geobooker.com.mx');
  } catch {
    return fallback;
  }

  if (parsed.origin !== 'https://geobooker.com.mx') return fallback;
  const pathname = parsed.pathname || '/';
  if (pathname === '/login' || pathname === '/signup' || pathname === '/auth/callback') {
    return fallback;
  }

  const allowed = pathname === '/' || ALLOWED_INTERNAL_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (!allowed) return fallback;

  return `${pathname}${parsed.search}${parsed.hash}`;
}

export function readAuthNext(searchParams, fallback = '/dashboard') {
  if (!searchParams) return safeAuthDestination(fallback, '/dashboard');
  const params = typeof searchParams.get === 'function' ? searchParams : new URLSearchParams(searchParams);
  const raw = params.get('next') || params.get('redirect') || '';
  return safeAuthDestination(raw, fallback);
}

export function rememberAuthNext(destination) {
  const safe = safeAuthDestination(destination, '');
  if (!safe || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(AUTH_NEXT_STORAGE_KEY, JSON.stringify({
      to: safe,
      ts: Date.now()
    }));
  } catch {
    // Ignore storage quota restrictions
  }
}

export function consumeAuthNext(searchParams, fallback = '/dashboard') {
  const fromQuery = readAuthNext(searchParams, '');
  if (typeof sessionStorage !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(AUTH_NEXT_STORAGE_KEY);
      sessionStorage.removeItem(AUTH_NEXT_STORAGE_KEY);
      if (fromQuery) return fromQuery;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.to && Number.isFinite(parsed.ts) && Date.now() - parsed.ts <= AUTH_NEXT_TTL_MS) {
          return safeAuthDestination(parsed.to, fallback);
        }
      }
    } catch {
      // Ignore malformed sessionStorage
    }
  }
  return fromQuery || safeAuthDestination(fallback, '/dashboard');
}

export function buildAuthPath(basePath, nextDestination) {
  const safe = safeAuthDestination(nextDestination, '');
  if (!safe || safe === '/dashboard') return basePath;
  return `${basePath}?next=${encodeURIComponent(safe)}`;
}
