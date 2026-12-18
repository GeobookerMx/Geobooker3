import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { toast } from 'react-hot-toast';
import { sendWelcomeEmail, sendReferralBonusEmail } from '../services/notificationService';
import { getAuthErrorCode, trackAuthFunnelEvent, trackUserSignup } from '../services/analyticsService';
import { isPremiumPromoActive, getPromoMessage, getPremiumPromoDeadlineLabel } from '../config/promotions';
import { Capacitor } from '@capacitor/core';
import { withAuthTimeout } from '../utils/authFlow';
import { activatePremiumPromotion } from '../services/premiumService';
import { rememberPremiumIntent } from '../config/premiumFlow';
import { metaTrackCompleteRegistration } from '../lib/metaPixel';
import { beginOAuthSignIn, getOAuthCallbackUrl } from '../services/oauthService';
import { buildAuthPath, readAuthNext, rememberAuthNext } from '../utils/authNavigation';

const SignupPage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const nextDestination = readAuthNext(searchParams, '/dashboard');
    const isNative = Capacitor.isNativePlatform();
    const isAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    const premiumPromoActive = isPremiumPromoActive();
    const [loading, setLoading] = useState(false);
    const [pendingEmailConfirm, setPendingEmailConfirm] = useState(null);
    const [resendCooldown, setResendCooldown] = useState(0);
    const [activateFreePremiumOnSignup, setActivateFreePremiumOnSignup] = useState(premiumPromoActive);
    const hasStartedForm = useRef(false);
    const oauthRedirectTo = getOAuthCallbackUrl({ isNative, next: nextDestination });
    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        password: '',
        confirmPassword: '',
        acceptTerms: false
    });

    useEffect(() => {
        trackAuthFunnelEvent('signup_form_view', {
            funnel: 'signup',
            method: 'email',
            dedupeKey: 'signup_form_view'
        });
    }, []);

    useEffect(() => {
        if (resendCooldown <= 0) return;
        const id = setTimeout(() => setResendCooldown((v) => Math.max(0, v - 1)), 1000);
        return () => clearTimeout(id);
    }, [resendCooldown]);

    const handleChange = (e) => {
        if (!hasStartedForm.current) {
            hasStartedForm.current = true;
            trackAuthFunnelEvent('signup_form_start', {
                funnel: 'signup',
                method: 'email',
                dedupeKey: 'signup_form_start'
            });
        }
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        trackAuthFunnelEvent('signup_submit', { funnel: 'signup', method: 'email' });

        // Validaciones
        if (!formData.fullName.trim()) {
            trackAuthFunnelEvent('signup_error', { funnel: 'signup', method: 'email', errorCode: 'missing_name' });
            toast.error(t('signup.errorFullName'));
            return;
        }

        if (formData.password.length < 8) {
            trackAuthFunnelEvent('signup_error', { funnel: 'signup', method: 'email', errorCode: 'short_password' });
            toast.error(t('signup.errorPasswordLength'));
            return;
        }

        if (formData.password !== formData.confirmPassword) {
            trackAuthFunnelEvent('signup_error', { funnel: 'signup', method: 'email', errorCode: 'password_mismatch' });
            toast.error(t('signup.errorPasswordMatch'));
            return;
        }

        if (!formData.acceptTerms) {
            trackAuthFunnelEvent('signup_error', { funnel: 'signup', method: 'email', errorCode: 'terms_not_accepted' });
            toast.error(t('signup.errorTerms'));
            return;
        }

        setLoading(true);

        try {
            rememberPremiumIntent(premiumPromoActive && activateFreePremiumOnSignup);
            rememberAuthDestination(destination);
            const normalizedEmail = formData.email.trim().toLowerCase();
            // Obtener código de referido si existe
            const referralCode = localStorage.getItem('referral_code');

            const { data, error } = await withAuthTimeout(supabase.auth.signUp({
                email: normalizedEmail,
                password: formData.password,
                options: {
                    data: {
                        full_name: formData.fullName,
                        referred_by: referralCode || null
                    },
                    // La confirmación debe volver al mismo canal: PWA o app nativa.
                    emailRedirectTo: oauthRedirectTo
                }
            }));

            if (error) throw error;

            // ✅ TRACKEAR SIGNUP (NUEVO)
            if (data?.user?.id) {
                metaTrackCompleteRegistration({ method: 'email' });
                trackAuthFunnelEvent('signup_success', {
                    funnel: 'signup',
                    method: 'email',
                    userId: data.user.id
                });
                trackUserSignup(data.user.id, 'email', { referralCode });

                if (!data.session) {
                    trackAuthFunnelEvent('email_confirmation_pending', {
                        funnel: 'signup',
                        method: 'email',
                        userId: data.user.id
                    });
                }

                // 🌍 Guardar datos de registro internacional solo cuando ya existe sesión activa (evita fallo RLS antes de confirmar correo)
                if (data?.session) {
                    const registrationDomain = window.location.hostname;
                    const preferredLanguage = registrationDomain.includes('.mx') ? 'es' : 'en';

                    const { error: profileError } = await supabase.from('user_profiles').upsert({
                        id: data.user.id,
                        email: normalizedEmail,
                        full_name: formData.fullName,
                        preferred_language: preferredLanguage,
                        registration_domain: registrationDomain,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'id' });
                    if (!profileError) {
                        trackAuthFunnelEvent('profile_saved', { funnel: 'signup', method: 'email', userId: data.user.id });
                    }
                }
            }

            // Enviar correo de bienvenida
            if (data?.user?.email) {
                sendWelcomeEmail(data.user.email, formData.fullName);
            }

            if (data?.session && premiumPromoActive && activateFreePremiumOnSignup) {
                void activatePremiumPromotion(data.session.access_token)
                    .catch((premiumError) => {
                        console.warn('No se pudo activar Premium después del registro:', premiumError);
                    });
            }

            // Si hay código de referido, procesarlo
            if (referralCode && data?.user?.id) {
                try {
                    const { data: refResult, error: referralError } = await supabase.rpc('process_referral_login', {
                        p_referred_id: data.user.id,
                        p_referral_code: referralCode
                    });

                    if (!referralError && refResult?.referrer_id) {
                        console.log('✅ Referral processed successfully');

                        // Notificar al referidor
                        const { data: referrerProfile } = await supabase
                            .from('user_profiles')
                            .select('email, full_name, referral_count')
                            .eq('id', refResult.referrer_id)
                            .single();

                        if (referrerProfile?.email) {
                            await sendReferralBonusEmail(
                                referrerProfile.email,
                                referrerProfile.full_name || 'Amigo',
                                formData.fullName,
                                '0.5 puntos (Pronto +30 días Premium)',
                                referrerProfile.referral_count,
                                'Subiendo de nivel'
                            );
                        }

                        // Limpiar el código después de procesarlo
                        localStorage.removeItem('referral_code');
                    }
                } catch (refErr) {
                    console.warn('Could not process referral:', refErr);
                }
            }

            rememberAuthNext(nextDestination);
            if (data?.session) {
                toast.success(t('signup.success'));
                setTimeout(() => {
                    navigate(nextDestination, { replace: true });
                }, 800);
            } else {
                setPendingEmailConfirm(normalizedEmail);
                setResendCooldown(60);
                toast.success('Revisa tu correo para confirmar tu cuenta.');
            }

        } catch (error) {
            console.error('Error al registrarse:', error);
            trackAuthFunnelEvent('signup_error', {
                funnel: 'signup',
                method: 'email',
                errorCode: getAuthErrorCode(error)
            });
            const errMsg = `${error?.message || ''}`.toLowerCase();
            if (errMsg.includes('sending confirmation email') || error?.status === 500) {
                toast.error('No pudimos enviar el correo de confirmación en este momento. Puedes continuar con Google o Apple, o intentar de nuevo más tarde.', { duration: 8000 });
            } else if (errMsg.includes('already registered')) {
                toast.error('Si ya tienes una cuenta con este correo, inicia sesión o recupera tu contraseña.');
            } else {
                toast.error(error.message || t('signup.error'));
            }
        } finally {
            setLoading(false);
        }
    };

    const handleOAuthSignup = async (provider) => {
        try {
            setLoading(true);
            trackAuthFunnelEvent('oauth_start', { funnel: 'signup', method: provider });
            rememberPremiumIntent(premiumPromoActive && activateFreePremiumOnSignup);
            rememberAuthDestination(destination);

            rememberMetaOAuthSignup(provider);
            rememberAuthNext(nextDestination);
            await beginOAuthSignIn(provider, { next: nextDestination });
        } catch (error) {
            console.error(`Error ${provider} Sign-up:`, error);
            trackAuthFunnelEvent('signup_error', {
                funnel: 'signup',
                method: provider,
                errorCode: getAuthErrorCode(error)
            });
            const translatedError = provider === 'google'
                ? t('signup.googleError')
                : provider === 'apple'
                    ? t('signup.appleError')
                    : 'Error al continuar con Facebook';
            toast.error(translatedError);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center px-4 py-12">
            <div className="max-w-md w-full">
                {/* Logo */}
                <div className="text-center mb-8">
                    <Link to="/welcome" className="inline-block mb-4">
                        <img
                            src="/images/geobooker-logo.png"
                            alt="Geobooker"
                            className="h-16 w-auto mx-auto"
                        />
                    </Link>
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">{t('signup.title')}</h1>
                    <p className="text-gray-600">{t('signup.subtitle')}</p>
                </div>

                {/* 🎉 Banner de Promoción Premium */}
                {isPremiumPromoActive() && (
                    <div className="bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl p-4 mb-6 text-white shadow-lg">
                        <div className="flex items-center gap-3">
                            <span className="text-3xl">🚀</span>
                            <div>
                                <p className="font-bold text-lg">{getPromoMessage()}</p>
                                <p className="text-sm text-purple-100">Registra tu negocio y obtén todas las funciones Premium gratis hasta el {getPremiumPromoDeadlineLabel('es-MX')}</p>
                            </div>
                        </div>
                        <div className="mt-3 flex gap-4 text-sm">
                            <span className="bg-white/20 px-3 py-1 rounded-full">✓ Sin costo</span>
                            <span className="bg-white/20 px-3 py-1 rounded-full">✓ Perfil destacado</span>
                            <span className="bg-white/20 px-3 py-1 rounded-full">✓ Hasta 1 de enero de 2027</span>
                        </div>
                    </div>
                )}

                {/* Formulario */}
                <div className="bg-white rounded-2xl shadow-xl p-8">
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Nombre Completo */}
                        <div>
                            <label className="block text-gray-700 font-medium mb-2">
                                {t('signup.fullName')}
                            </label>
                            <input
                                type="text"
                                name="fullName"
                                value={formData.fullName}
                                onChange={handleChange}
                                required
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                                placeholder={t('signup.fullNamePlaceholder')}
                            />
                        </div>

                        {/* Email */}
                        <div>
                            <label className="block text-gray-700 font-medium mb-2">
                                {t('signup.email')}
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                required
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                                placeholder={t('signup.emailPlaceholder')}
                            />
                        </div>

                        {/* Contraseña */}
                        <div>
                            <label className="block text-gray-700 font-medium mb-2">
                                {t('signup.password')}
                            </label>
                            <input
                                type="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                required
                                minLength={8}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                                placeholder={t('signup.passwordPlaceholder')}
                            />
                        </div>

                        {/* Confirmar Contraseña */}
                        <div>
                            <label className="block text-gray-700 font-medium mb-2">
                                {t('signup.confirmPassword')}
                            </label>
                            <input
                                type="password"
                                name="confirmPassword"
                                value={formData.confirmPassword}
                                onChange={handleChange}
                                required
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                                placeholder={t('signup.confirmPasswordPlaceholder')}
                            />
                        </div>

                        {premiumPromoActive && (
                            <label className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-emerald-200 bg-emerald-50 p-4">
                                <input
                                    type="checkbox"
                                    checked={activateFreePremiumOnSignup}
                                    onChange={(event) => setActivateFreePremiumOnSignup(event.target.checked)}
                                    className="mt-1 h-5 w-5 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
                                />
                                <span>
                                    <span className="block font-bold text-emerald-950">Activar PREMIUM GRATIS con mi cuenta</span>
                                    <span className="mt-1 block text-sm text-emerald-800">
                                        Acceso completo para administrar negocios, agregar características y subir hasta 10 fotos por negocio. Sin tarjeta ni cobro durante la promoción.
                                    </span>
                                </span>
                            </label>
                        )}

                        {/* Términos y Condiciones */}
                        <div className="flex items-start">
                            <input
                                type="checkbox"
                                name="acceptTerms"
                                checked={formData.acceptTerms}
                                onChange={handleChange}
                                required
                                className="mt-1 mr-2 w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                            />
                            <label className="text-sm text-gray-600">
                                {t('signup.acceptTerms')}{' '}
                                <Link to="/terms" className="text-blue-600 hover:underline">
                                    {t('signup.termsOfService')}
                                </Link>{' '}
                                {t('signup.and')}{' '}
                                <Link to="/privacy" className="text-blue-600 hover:underline">
                                    {t('signup.privacyPolicy')}
                                </Link>
                            </label>
                        </div>

                        {/* Botón Submit */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 transition duration-300 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? (
                                <span className="flex items-center justify-center">
                                    <svg className="animate-spin h-5 w-5 mr-2" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                    {t('signup.creatingAccount')}
                                </span>
                            ) : (
                                t('signup.createAccountButton')
                            )}
                        </button>
                    </form>

                    {/* Divider y OAuth: Visible en todas las plataformas */}
                    {true && (
                        <div className="relative my-6">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-300"></div>
                            </div>
                            <div className="relative flex justify-center text-sm">
                                <span className="px-4 bg-white text-gray-500">{t('signup.orSignUpWith')}</span>
                            </div>
                        </div>
                    )}

                    {/* OAuth: Visible en todas las plataformas */}
                    {true && (
                        <>
                            {/* Google Sign-up */}
                            <button
                                onClick={() => handleOAuthSignup('google')}
                                disabled={loading}
                                className="w-full flex items-center justify-center gap-3 bg-white border-2 border-gray-300 text-gray-700 py-3 px-4 rounded-lg hover:bg-gray-50 hover:border-gray-400 transition duration-300 font-medium disabled:opacity-50"
                            >
                                <svg className="w-5 h-5" viewBox="0 0 24 24">
                                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                                </svg>
                                {t('signup.signUpWithGoogle')}
                            </button>

                            {/* Apple Sign-up: solo en web, no en Android */}
                            {!isAndroid && (
                                <button
                                    onClick={() => handleOAuthSignup('apple')}
                                    disabled={loading}
                                    className="w-full flex items-center justify-center gap-3 bg-black text-white py-3 px-4 rounded-lg hover:bg-gray-900 transition duration-300 font-medium mt-3 disabled:opacity-50"
                                >
                                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
                                    </svg>
                                    {t('signup.signUpWithApple')}
                                </button>
                            )}

                            {/* Facebook Sign-up */}
                            <button
                                onClick={() => handleOAuthSignup('facebook')}
                                disabled={loading}
                                className="w-full flex items-center justify-center gap-3 bg-[#1877F2] text-white py-3 px-4 rounded-lg hover:bg-[#166FE5] transition duration-300 font-medium mt-3 disabled:opacity-50"
                            >
                                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                                </svg>
                                Continuar con Facebook
                            </button>
                        </>
                    )}

                    {/* Confirmación pendiente y Link a Login */}
                    {pendingEmailConfirm && (
                        <div role="status" className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4 text-left text-sm text-blue-950">
                            <p className="font-bold">Revisa tu correo para confirmar tu cuenta</p>
                            <p className="mt-1 text-blue-900">
                                Si el correo es válido y no está bloqueado, recibirás un enlace de confirmación en unos minutos. Al confirmar regresarás a <strong>{nextDestination}</strong>.
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    disabled={resendCooldown > 0 || loading}
                                    onClick={async () => {
                                        try {
                                            setLoading(true);
                                            const { error } = await withAuthTimeout(supabase.auth.resend({
                                                type: 'signup',
                                                email: pendingEmailConfirm,
                                                options: { emailRedirectTo: oauthRedirectTo }
                                            }));
                                            if (error) throw error;
                                            setResendCooldown(60);
                                            toast.success('Solicitud de reenvío aceptada.');
                                        } catch {
                                            toast.error('No pudimos reenviar el correo ahora. Intenta más tarde o usa Google/Apple.');
                                        } finally {
                                            setLoading(false);
                                        }
                                    }}
                                    className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                                >
                                    {resendCooldown > 0 ? `Reenviar en ${resendCooldown}s` : 'Reenviar correo'}
                                </button>
                                <Link to={buildAuthPath('/login', nextDestination)} className="rounded-lg border border-blue-300 bg-white px-3 py-2 text-xs font-bold text-blue-800">
                                    Ir a iniciar sesión
                                </Link>
                            </div>
                        </div>
                    )}

                    <div className="mt-6 text-center">
                        <p className="text-gray-600">
                            {t('signup.alreadyHaveAccount')}{' '}
                            <Link to={buildAuthPath('/login', nextDestination)} className="text-blue-600 font-semibold hover:underline">
                                {t('signup.loginLink')}
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SignupPage;
