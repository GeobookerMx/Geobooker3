import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'react-hot-toast';
import { createFunnelAttemptId, getAuthErrorCode, trackAuthFunnelEvent, trackUserLogin } from '../services/analyticsService';
import { Capacitor } from '@capacitor/core';
import { activatePremiumPromotion } from '../services/premiumService';
import { getPremiumPromoDeadlineLabel, isPremiumPromoActive } from '../config/promotions';
import { clearPremiumIntent, getPremiumIntentPreference, rememberPremiumIntent } from '../config/premiumFlow';
import { withAuthTimeout } from '../utils/authFlow';
import { beginOAuthSignIn } from '../services/oauthService';
import { getOAuthError } from '../utils/oauthErrors';
import { buildAuthPath, resolveAuthNext, rememberAuthNext, consumeAuthNext } from '../utils/authNavigation';
import { finishVerifiedSignup } from '../services/authCompletion';

const LoginPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isNative = Capacitor.isNativePlatform();
  const nextDestination = resolveAuthNext(searchParams, '/dashboard', { persist: isNative });
  const callbackError = getOAuthError(searchParams.toString(), window.location.hash);
  const { signIn } = useAuth();
  const isAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

  const [loading, setLoading] = useState(false);
  const hasStartedForm = useRef(false);
  const premiumPromoActive = isPremiumPromoActive();
  const [activateFreePremiumOnLogin, setActivateFreePremiumOnLogin] = useState(() => {
    if (!premiumPromoActive) return false;
    return getPremiumIntentPreference() !== 'false';
  });
  const [formData, setFormData] = useState({ email: '', password: '', rememberMe: false });

  useEffect(() => {
    trackAuthFunnelEvent('login_form_view', {
      funnel: 'login',
      method: 'email',
      dedupeKey: 'login_form_view'
    });
  }, []);

  const handleChange = (e) => {
    if (!hasStartedForm.current) {
      hasStartedForm.current = true;
      trackAuthFunnelEvent('login_form_start', {
        funnel: 'login',
        method: 'email',
        dedupeKey: 'login_form_start'
      });
    }
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    const attempt = { attempt_id: createFunnelAttemptId() };
    trackAuthFunnelEvent('login_submit', { funnel: 'login', method: 'email', metadata: attempt });
    setLoading(true);
    try {
      const normalizedEmail = formData.email.trim().toLowerCase();
      const { data, error } = await withAuthTimeout(signIn(normalizedEmail, formData.password));
      if (error) throw error;
      if (!data?.session?.user?.id) throw new Error('No se pudo confirmar la sesión. Inténtalo de nuevo.');
      if (data.user?.id) {
        trackAuthFunnelEvent('login_success', {
          funnel: 'login',
          method: 'email',
          userId: data.user.id, metadata: attempt
        });
        void trackUserLogin(data.user.id, 'email');
        void finishVerifiedSignup(data.session.user);
      }
      if (premiumPromoActive && activateFreePremiumOnLogin) {
        void activatePremiumPromotion(data.session?.access_token)
          .then(() => {
            clearPremiumIntent();
            toast.success('Premium gratis activado. Ya tienes acceso completo.');
          })
          .catch((premiumError) => {
            console.warn('No se pudo activar Premium al iniciar sesión:', premiumError);
            toast('Tu sesión está activa. Podrás activar Premium desde tu panel.', { icon: 'i' });
          });
      }
      toast.success(t('login.welcomeBack'));
      navigate(consumeAuthNext(searchParams, '/dashboard', { persist: isNative }), { replace: true });
    } catch (error) {
      trackAuthFunnelEvent('login_error', {
        funnel: 'login',
        method: 'email',
        errorCode: getAuthErrorCode(error), metadata: attempt
      });
      const code = getAuthErrorCode(error);
      if (code === 'invalid_credentials') {
        toast.error('No pudimos iniciar sesión. Revisa tus datos, recupera tu contraseña o usa el mismo método (Google/Apple) con el que creaste tu cuenta.', { duration: 8000 });
      } else if (code === 'email_not_confirmed') {
        toast.error('Confirma tu correo. Revisa tu bandeja de entrada.', { duration: 8000 });
      } else if (code === 'rate_limited') {
        toast.error('⏳ Demasiados intentos. Espera unos minutos.', { duration: 6000 });
      } else {
        toast.error(t('login.error'));
      }
    } finally {
      setLoading(false);
    }
  };

  // ✅ FIX OAuth iOS: browser in-app + URL scheme → la app nunca se cierra
  const handleOAuth = async (provider) => {
    if (loading) return;
    const attempt = { attempt_id: createFunnelAttemptId() };
    try {
      setLoading(true);
      trackAuthFunnelEvent('oauth_start', { funnel: 'login', method: provider, metadata: attempt });
      rememberPremiumIntent(premiumPromoActive && activateFreePremiumOnLogin);
      rememberAuthNext(nextDestination, { persist: isNative });

      await beginOAuthSignIn(provider, { next: nextDestination });
    } catch (error) {
      trackAuthFunnelEvent('login_error', {
        funnel: 'login',
        method: provider,
        errorCode: getAuthErrorCode(error), metadata: attempt
      });
      console.error(`OAuth ${provider} error:`, getAuthErrorCode(error));
      toast.error(`Error al iniciar sesión con ${provider}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to={buildAuthPath('/welcome', nextDestination)} className="inline-block mb-4">
            <img src="/images/geobooker-logo.png" alt="Geobooker" className="h-16 w-auto mx-auto" />
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">{t('login.title')}</h1>
          <p className="text-gray-600">{t('login.subtitle')}</p>
        </div>

        {premiumPromoActive && (
          <div className="mb-5 rounded-2xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50 to-green-50 p-4 shadow-sm">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={activateFreePremiumOnLogin}
                onChange={(event) => {
                  setActivateFreePremiumOnLogin(event.target.checked);
                  rememberPremiumIntent(event.target.checked);
                }}
                className="mt-1 h-5 w-5 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>
                <span className="block font-bold text-emerald-950">Activar Premium GRATIS al iniciar sesión</span>
                <span className="mt-1 block text-sm text-emerald-800">
                  Full access hasta el {getPremiumPromoDeadlineLabel('es-MX')}: fotos, métricas,
                  redes sociales, perfil destacado y herramientas completas.
                </span>
              </span>
            </label>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-xl p-8">
          {/* Formulario email/password */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-gray-700 font-medium mb-2">{t('login.email')}</label>
              <input
                type="email" name="email" value={formData.email} onChange={handleChange} required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                placeholder={t('login.emailPlaceholder')}
              />
            </div>
            <div>
              <label className="block text-gray-700 font-medium mb-2">{t('login.password')}</label>
              <input
                type="password" name="password" value={formData.password} onChange={handleChange} required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                placeholder={t('login.passwordPlaceholder')}
              />
            </div>
            <div className="flex items-center justify-between">
              <label className="flex items-center">
                <input type="checkbox" name="rememberMe" checked={formData.rememberMe} onChange={handleChange}
                  className="mr-2 w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500" />
                <span className="text-sm text-gray-600">{t('login.rememberMe')}</span>
              </label>
              <Link to={buildAuthPath('/forgot-password', nextDestination)} className="text-sm text-blue-600 hover:underline">
                {t('login.forgotPassword')}
              </Link>
            </div>
            <button type="submit" disabled={loading}
              className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 transition duration-300 font-semibold disabled:opacity-50 disabled:cursor-not-allowed">
              {loading ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin h-5 w-5 mr-2" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  {t('login.loggingIn')}
                </span>
              ) : t('login.loginButton')}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-300"></div></div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500">{t('login.orContinueWith')}</span>
            </div>
          </div>

          {/* Google */}
          <button onClick={() => handleOAuth('google')} disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-white border-2 border-gray-300 text-gray-700 py-3 px-4 rounded-lg hover:bg-gray-50 transition duration-300 font-medium disabled:opacity-50">
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            {t('login.continueWithGoogle')}
          </button>

          {/* Apple — no en Android */}
          {!isAndroid && (
            <button onClick={() => handleOAuth('apple')} disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-black text-white py-3 px-4 rounded-lg hover:bg-gray-900 transition duration-300 font-medium mt-3 disabled:opacity-50">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
              </svg>
              {t('login.continueWithApple')}
            </button>
          )}

          {/* Facebook */}
          <button onClick={() => handleOAuth('facebook')} disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-[#1877F2] text-white py-3 px-4 rounded-lg hover:bg-[#166FE5] transition duration-300 font-medium mt-3 disabled:opacity-50">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
            Continuar con Facebook
          </button>

          {/* Link a Registro */}
          <div className="mt-6 text-center">
            <p className="text-gray-600">
              {t('login.noAccount')}{' '}
              <Link to={buildAuthPath('/signup', nextDestination)} className="text-blue-600 font-semibold hover:underline">
                {t('login.signUpFree')}
              </Link>
            </p>
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link to={buildAuthPath('/welcome', nextDestination)} className="text-blue-600 hover:underline text-sm">
            ← {t('common.back')}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
