import { supabase } from '../lib/supabase';
import { metaTrackCompleteRegistration } from '../lib/metaPixel';
import { trackAuthFunnelEvent, trackUserSignup, getAuthErrorCode } from './analyticsService';
import { consumeVerifiedSignupIntent } from '../utils/signupIntent';
import { sendWelcomeEmail, sendReferralBonusEmail } from './notificationService';

function getReferralCode() {
  try { return localStorage.getItem('referral_code'); } catch { return null; }
}

// Only called after a session is established, never from a raw signUp response
// or from inside Supabase's auth-state listener. Optional services must not
// fail authentication or block the protected destination.
export async function finishVerifiedSignup(user) {
  if (!user?.id) return false;
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || data?.session?.user?.id !== user.id) return false;
    const verifiedUser = data.session.user;
    const provider = consumeVerifiedSignupIntent(verifiedUser);
    if (!provider) return false;
    const referralCode = getReferralCode();
    try { metaTrackCompleteRegistration({ method: provider }); } catch { /* optional */ }
    void trackAuthFunnelEvent('signup_success', { funnel: 'signup', method: provider, userId: verifiedUser.id });
    void trackUserSignup(verifiedUser.id, provider, { referralCode });
    const name = verifiedUser.user_metadata?.full_name || 'Geobooker';
    if (verifiedUser.email) void sendWelcomeEmail(verifiedUser.email, name);

    if (referralCode) {
      // The backend still verifies ownership and eligibility of the referral.
      const { data: refResult, error: referralError } = await supabase.rpc('process_referral_login', {
        p_referred_id: verifiedUser.id, p_referral_code: referralCode
      });
      if (!referralError && refResult?.referrer_id) {
        try { localStorage.removeItem('referral_code'); } catch { /* optional */ }
        const { data: profile } = await supabase.from('user_profiles')
          .select('email, full_name, referral_count').eq('id', refResult.referrer_id).maybeSingle();
        if (profile?.email) {
          void sendReferralBonusEmail(profile.email, profile.full_name || 'Amigo', name,
            '0.5 puntos (Pronto +30 días Premium)', profile.referral_count, 'Subiendo de nivel');
        }
      }
    }
    return true;
  } catch (error) {
    console.warn('[Auth] Optional registration completion failed:', getAuthErrorCode(error));
    return false;
  }
}
