import { safeAuthDestination, rememberAuthNext, peekAuthNext, consumeAuthNext } from './authNavigation.js';
export { safeAuthDestination };

const DISCOVERY_PATHS = ['/c', '/ciudad', '/cities', '/categories', '/business', '/place', '/geoscore', '/estudio-mercado', '/emprende', '/biblioteca', '/space'];

export function requiresDiscoveryAccount({ hostname = '', isNative = false, platform = 'web' } = {}) {
  if (isNative) return platform === 'android';
  const host = String(hostname).toLowerCase();
  return ['geobooker.com.mx', 'www.geobooker.com.mx', 'geobooker3.netlify.app'].includes(host)
    || host.endsWith('--geobooker3.netlify.app');
}

export function isDiscoveryPath(pathname = '/') {
  return pathname === '/' || DISCOVERY_PATHS.some(path => pathname === path || pathname.startsWith(path + '/'));
}

// Compatibility API: all call sites now share the same validated intent.
export function rememberAuthDestination(path) {
  const safe = safeAuthDestination(path);
  rememberAuthNext(safe);
  return safe;
}
export function getAuthDestination(requested) {
  return requested ? safeAuthDestination(requested) : peekAuthNext();
}
export function consumeAuthDestination(requested) {
  return consumeAuthNext(requested ? new URLSearchParams({ next: requested }) : null);
}
