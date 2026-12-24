import { Capacitor } from '@capacitor/core';
import { supabase } from '../lib/supabase';
import { withAuthTimeout } from '../utils/authFlow';
import { rememberAuthNext, safeAuthDestination } from '../utils/authNavigation';

export const NATIVE_OAUTH_CALLBACK_URL = 'geobooker://auth/callback';

export function getOAuthCallbackUrl({ isNative = Capacitor.isNativePlatform(), origin, next } = {}) {
  if (isNative) return NATIVE_OAUTH_CALLBACK_URL;
  const browserOrigin = origin || (typeof window !== 'undefined' ? window.location.origin : '');
  if (!browserOrigin) throw new Error('OAuth callback origin is unavailable');
  const safeNext = safeAuthDestination(next, '');
  if (safeNext && safeNext !== '/dashboard') {
    return `${browserOrigin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
  }
  return `${browserOrigin}/auth/callback`;
}

export async function beginOAuthSignIn(provider, { next } = {}) {
  const isNative = Capacitor.isNativePlatform();
  const safeNext = safeAuthDestination(next, '');
  if (safeNext) rememberAuthNext(safeNext, { persist: isNative });

  const { data, error } = await withAuthTimeout(supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: getOAuthCallbackUrl({ isNative, next: safeNext }),
      skipBrowserRedirect: true,
      queryParams: provider === 'google'
        ? { access_type: 'offline', prompt: 'select_account' }
        : undefined
    }
  }));

  if (error) throw error;
  if (!data?.url) throw new Error('OAuth provider did not return a redirect URL');

  if (isNative) {
    const { Browser } = await import('@capacitor/browser');
    await Browser.open({ url: data.url });
  } else {
    window.location.assign(data.url);
  }
}
