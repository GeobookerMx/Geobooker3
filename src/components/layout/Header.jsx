import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";
import { toast } from "react-hot-toast";
import BrandLogo from "../common/BrandLogo.jsx";
import DeliveryEntry from "../../features/deliapp/DeliveryEntry";
import LanguageSelector from "../LanguageSelector.jsx";
import { RecommendationForm } from "../recommendations";
// Apple Guideline 3.1.1: ocultar promos de planes pagos en iOS nativo
import { IS_IOS_NATIVE } from "../../utils/iosStore";
import { Capacitor } from "@capacitor/core";
import { getPremiumPromoLongMessage, isPremiumPromoActive } from "../../config/promotions";
import { featureFlags } from "../../config/featureFlags";
import { BarChart3, Bell, Building2, LogOut, Megaphone, Star, Store, Trash2 } from "lucide-react";

export default function Header() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  // Fuente unica de verdad de auth; evita listener duplicado.
  // que disparaba race conditions con AuthContext y forzaba re-renders extras.
  const { user, signOut } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [businessLogo, setBusinessLogo] = useState(null);
  const [showRecommendForm, setShowRecommendForm] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const mobileMenuRef = useRef(null);
  const userMenuRef = useRef(null);
  const moreMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (isOpen && mobileMenuRef.current && !mobileMenuRef.current.contains(e.target)) {
        setIsOpen(false);
      }
      if (showUserMenu && userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
      if (showMoreMenu && moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setShowMoreMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [isOpen, showUserMenu, showMoreMenu]);

  // Cargar perfil y logo del negocio cuando cambia el user del AuthContext.
  // Antes este efecto duplicaba la suscripcion de AuthContext.
  useEffect(() => {
    let cancelled = false;

    const fetchUserData = async (sessionUser) => {
      if (!sessionUser) {
        setUserProfile(null);
        setBusinessLogo(null);
        return;
      }

      const { data: profile } = await supabase
        .from("user_profiles")
        .select("*")
        .eq("id", sessionUser.id)
        .maybeSingle();

      if (cancelled) return;
      setUserProfile(profile);

      try {
        const { data: businesses, error: bizError } = await supabase
          .from("businesses")
          .select("logo_url")
          .eq("owner_id", sessionUser.id)
          .limit(1);

        if (cancelled) return;
        if (!bizError && businesses && businesses.length > 0 && businesses[0].logo_url) {
          setBusinessLogo(businesses[0].logo_url);
        } else {
          setBusinessLogo(null);
        }
      } catch (e) {
        if (import.meta.env.DEV) console.log("No logo available:", e);
      }
    };

    fetchUserData(user);

    return () => { cancelled = true; };
  }, [user]);

  const handleLogout = async () => {
    try {
      // El AuthProvider y su listener onAuthStateChange ya propagan user=null
      // AuthProvider propaga user=null; no necesitamos estado manual aqui.
      await signOut();
      setUserProfile(null);
      setBusinessLogo(null);
      setShowUserMenu(false);
      toast.success(t("nav.logoutSuccess"));
      navigate("/welcome", { replace: true });
    } catch (error) {
      console.error("Error al cerrar sesion:", error);
      toast.error(t("nav.logoutError"));
    }
  };

  const getUserInitials = () => {
    if (userProfile?.full_name) {
      return userProfile.full_name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }

    return user?.email?.[0]?.toUpperCase() || "U";
  };

  const isNative = Capacitor.isNativePlatform();
  // La promoción gratuita sí puede mostrarse en iOS porque no abre pagos,
  // precios ni checkout externo.
  const showPremiumPromo = isPremiumPromoActive();
  const currentLocale = i18n.language?.startsWith('en') ? 'en-US' : 'es-MX';
  const emprendeLabel = currentLocale.startsWith('en') ? 'Learn' : 'Emprende';
  const bibliotecaLabel = currentLocale.startsWith('en') ? 'Library' : 'Biblioteca';

  return (
    <header 
      className="bg-geoYellow shadow-lg sticky top-0 z-50" 
      ref={mobileMenuRef}
      style={isNative ? { paddingTop: 'var(--safe-area-inset-top)' } : {}}
    >
      {showPremiumPromo && (
        <Link
          to={user ? "/dashboard/upgrade" : "/premium?source=header"}
          className="block bg-gradient-to-r from-emerald-600 via-green-500 to-lime-500 px-4 py-2 text-center text-sm font-bold text-white hover:brightness-105 transition"
        >
          {getPremiumPromoLongMessage(currentLocale)} - {t('nav.premiumActivate')}
        </Link>
      )}
      <div className="container mx-auto flex items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex shrink-0 items-center space-x-3">
          <BrandLogo size={48} className="hover:scale-105 transition-transform duration-200" />
        </Link>

        {!user && (
          <Link to="/login" className="xl:hidden ml-auto shrink-0 rounded-full bg-geoPurple px-3 py-2 text-sm font-bold text-white hover:bg-geoPink">
            {t("nav.login")}
          </Link>
        )}
        <button
          className="xl:hidden p-2 flex flex-col items-center justify-center space-y-1.5 min-w-[44px] min-h-[44px] active:bg-black/5 rounded-lg transition-colors"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={t("nav.openMenu")}
        >
          <span
            className={`block w-6 h-[3px] bg-geoPurple transition-transform ${
              isOpen ? "rotate-45 translate-y-2.5" : ""
            }`}
          />
          <span
            className={`block w-6 h-[3px] bg-geoPurple transition-opacity ${
              isOpen ? "opacity-0" : "opacity-100"
            }`}
          />
          <span
            className={`block w-6 h-[3px] bg-geoPurple transition-transform ${
              isOpen ? "-rotate-45 -translate-y-2.5" : ""
            }`}
          />
        </button>

        <nav className="hidden xl:flex items-center gap-2 font-brand min-w-0">
          {/* Links principales siempre visibles */}
          <Link to="/categories" className="text-geoPurple hover:text-geoPink transition-colors whitespace-nowrap text-sm">
            {t("nav.categories")}
          </Link>

          {import.meta.env.VITE_DELIAPP_PREVIEW === 'true' && <DeliveryEntry/>}
          <Link
            to="/geoscore"
            data-nav-id="geoscore_desktop_nav"
            className="text-indigo-950 font-black hover:text-indigo-600 transition-colors rounded-full bg-gradient-to-r from-cyan-400 to-blue-400 px-3 py-1.5 shadow-sm flex items-center gap-1 whitespace-nowrap text-sm"
          >
            <span>GeoScore™</span>
            <span className="rounded-full bg-emerald-600 px-1.5 text-[9px] font-black text-white uppercase">Gratis</span>
          </Link>

          <Link
            to="/claim"
            className="border-2 border-amber-600 text-amber-700 px-3 py-1.5 rounded-full font-bold hover:bg-amber-600 hover:text-white transition-all flex items-center gap-1 shadow-sm whitespace-nowrap text-sm"
          >
            <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">{t('nav.claimBusiness')}</span>
            <span className="lg:hidden">Reclamar</span>
          </Link>

          {/* Apple 3.1.1: link a planes pagos oculto en iOS nativo */}
          {!IS_IOS_NATIVE && (
            <Link
              to="/advertise"
              className="bg-gradient-to-r from-red-500 to-orange-500 text-white px-3 py-1.5 rounded-lg font-bold hover:from-red-600 hover:to-orange-600 transition-all flex items-center gap-1 shadow-lg whitespace-nowrap text-sm"
            >
              <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">{t("nav.moreSales")}</span>
              <span className="lg:hidden">Ads</span>
            </Link>
          )}

          <Link
            to="/business/register"
            className="bg-geoPink text-white px-3 py-1.5 rounded-full hover:bg-geoPurple transition-colors whitespace-nowrap text-sm font-bold"
          >
            + <span className="hidden lg:inline">{t("nav.addBusiness")}</span>
            <span className="lg:hidden">Negocio</span>
          </Link>

          {/* Menú "Más" — links secundarios */}
          <div className="relative" ref={moreMenuRef}>
            <button
              type="button"
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className="flex items-center gap-1 text-geoPurple hover:text-geoPink transition-colors font-bold whitespace-nowrap text-sm px-2 py-1.5 rounded-lg hover:bg-black/5"
              aria-label="Más opciones"
              aria-expanded={showMoreMenu}
            >
              Más
              <svg className={`w-3.5 h-3.5 transition-transform ${showMoreMenu ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {showMoreMenu && (
              <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-50">
                <Link to="/" onClick={() => setShowMoreMenu(false)} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">{t("nav.home")}</Link>
                <Link to="/quienes-somos" onClick={() => setShowMoreMenu(false)} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">{t("nav.about")}</Link>
                <Link to="/comunidad" onClick={() => setShowMoreMenu(false)} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">{t("nav.community")}</Link>
                <Link to="/emprende" data-nav-id="emprende_desktop_nav" onClick={() => setShowMoreMenu(false)} className="block px-4 py-2 text-sm font-bold text-gray-800 hover:bg-gray-50">{emprendeLabel}</Link>
                <Link to="/biblioteca" data-nav-id="biblioteca_desktop_nav" onClick={() => setShowMoreMenu(false)} className="block px-4 py-2 text-sm font-bold text-gray-800 hover:bg-gray-50">{bibliotecaLabel}</Link>
                <Link to="/b2b-connect" onClick={() => setShowMoreMenu(false)} className="block px-4 py-2 text-sm font-bold text-gray-800 hover:bg-gray-50">{t('nav.b2bProviders')}</Link>
                <Link to="/space/register" onClick={() => setShowMoreMenu(false)} className="block px-4 py-2 text-sm font-bold text-emerald-700 hover:bg-emerald-50">Rentar espacio</Link>
                {featureFlags.commercialSpaces && <Link to="/espacios" onClick={() => setShowMoreMenu(false)} className="block px-4 py-2 text-sm font-bold text-blue-700 hover:bg-blue-50">Espacios</Link>}
                {user && (
                  <button
                    onClick={() => { setShowMoreMenu(false); setShowRecommendForm(true); }}
                    className="block w-full text-left px-4 py-2 text-sm font-bold text-geoPurple hover:bg-purple-50"
                  >
                    <span className="inline-flex items-center gap-2"><Star className="h-4 w-4" aria-hidden="true" /> {t('nav.recommend')}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <LanguageSelector />

          {user ? (
            <div className="relative flex items-center gap-2" ref={userMenuRef}>
              <Link
                to="/dashboard"
                className="relative p-2 text-geoPurple hover:text-geoPink transition-colors"
                title={t("nav.viewDashboard")}
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                <span className="absolute top-0 right-0 w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse"></span>
              </Link>

              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center space-x-2 bg-geoPurple text-white px-3 py-2 rounded-full hover:bg-geoPink transition-colors"
                aria-expanded={showUserMenu}
                aria-label={t("nav.user")}
              >
                {businessLogo ? (
                  <img
                    src={businessLogo}
                    alt="Logo"
                    className="w-8 h-8 rounded-full object-cover border-2 border-white"
                  />
                ) : (
                  <div className="w-8 h-8 bg-white text-geoPurple rounded-full flex items-center justify-center font-bold text-sm">
                    {getUserInitials()}
                  </div>
                )}
                <span className="hidden lg:block">{userProfile?.full_name || t("nav.user")}</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 top-full mt-2 w-56 max-h-[calc(100dvh-6rem)] overflow-y-auto bg-white rounded-lg shadow-xl border border-gray-200 py-2 z-50">
                  <div className="px-4 py-2 border-b border-gray-200">
                    <p className="text-sm font-semibold text-gray-900">
                      {userProfile?.full_name || t("nav.user")}
                    </p>
                    <p className="text-xs text-gray-500 truncate">{user.email}</p>
                  </div>
                  <Link
                    to="/account/delete"
                    onClick={() => setShowUserMenu(false)}
                    className="mx-2 mb-2 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-bold text-red-700 hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-700"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> {t("nav.deleteAccount")}
                  </Link>

                  <Link
                    to="/dashboard"
                    onClick={() => setShowUserMenu(false)}
                    className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    <span className="inline-flex items-center gap-2"><BarChart3 className="h-4 w-4" aria-hidden="true" /> {t("nav.dashboard")}</span>
                  </Link>


                  <Link
                    to="/business/register"
                    onClick={() => setShowUserMenu(false)}
                    className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    <span className="inline-flex items-center gap-2"><Store className="h-4 w-4" aria-hidden="true" /> {t("nav.addBusiness")}</span>
                  </Link>
                  {featureFlags.commercialSpaces && <Link to="/dashboard/espacios" onClick={() => setShowUserMenu(false)} className="block px-4 py-2 text-sm font-bold text-blue-700 hover:bg-blue-50"><span className="inline-flex items-center gap-2"><Building2 className="h-4 w-4" aria-hidden="true" /> Mis espacios</span></Link>}

                  <button
                    type="button"
                    data-nav-id="recommend_user_menu"
                    onClick={() => {
                      setShowUserMenu(false);
                      setShowRecommendForm(true);
                    }}
                    className="block w-full px-4 py-2 text-left text-sm font-bold text-emerald-700 hover:bg-emerald-50"
                  >
                    <span className="inline-flex items-center gap-2"><Star className="h-4 w-4" aria-hidden="true" /> {t('nav.recommend')}</span>
                  </button>

                  <Link
                    to="/emprende"
                    data-nav-id="emprende_user_menu"
                    onClick={() => setShowUserMenu(false)}
                    className="block px-4 py-2 text-sm font-bold text-blue-700 hover:bg-blue-50"
                  >
                    {emprendeLabel}
                  </Link>

                  <Link
                    to="/biblioteca"
                    data-nav-id="biblioteca_user_menu"
                    onClick={() => setShowUserMenu(false)}
                    className="block px-4 py-2 text-sm font-bold text-emerald-700 hover:bg-emerald-50"
                  >
                    {bibliotecaLabel}
                  </Link>

                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    <span className="inline-flex items-center gap-2"><LogOut className="h-4 w-4" aria-hidden="true" /> {t("nav.logout")}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="shrink-0 whitespace-nowrap bg-geoPurple text-white px-4 py-2 rounded-full hover:bg-geoPink transition-colors"
            >
              {t("nav.login")}
            </Link>
          )}
        </nav>
      </div>

      {import.meta.env.VITE_DELIAPP_PREVIEW === 'true' && <div className="xl:hidden px-4 pb-2"><DeliveryEntry onClick={() => setIsOpen(false)}/></div>}
      {isOpen && (
        <div className="xl:hidden bg-geoYellow shadow-inner border-t border-geoPurple/10 px-4 py-4 space-y-4 font-brand">
          {user && (
            <Link
              to="/account/delete"
              onClick={() => setIsOpen(false)}
              className="flex w-fit items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-4 py-2 font-bold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" /> {t("nav.deleteAccount")}
            </Link>
          )}
          <Link to="/" onClick={() => setIsOpen(false)} className="block text-geoPurple hover:text-geoPink">
            {t("nav.home")}
          </Link>
          <Link
            to="/categories"
            onClick={() => setIsOpen(false)}
            className="block text-geoPurple hover:text-geoPink"
          >
            {t("nav.categories")}
          </Link>
          {featureFlags.commercialSpaces && (
            <Link to="/espacios" onClick={() => setIsOpen(false)} className="block font-bold text-geoPurple hover:text-geoPink">
              Espacios comerciales
            </Link>
          )}
          <Link
            to="/quienes-somos"
            onClick={() => setIsOpen(false)}
            className="block text-geoPurple hover:text-geoPink"
          >
            {t("nav.about")}
          </Link>
          <Link
            to="/comunidad"
            onClick={() => setIsOpen(false)}
            className="block text-geoPurple hover:text-geoPink"
          >
            {t("nav.community")}
          </Link>
          <Link
            to="/b2b-connect"
            onClick={() => setIsOpen(false)}
            className="block text-geoPurple font-bold hover:text-geoPink py-1"
          >
            {t('nav.b2bProviders')}
          </Link>

          <Link
            to="/geoscore"
            data-nav-id="geoscore_mobile_nav"
            onClick={() => setIsOpen(false)}
            className="block rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-3 text-center text-white font-black shadow-lg"
          >
            GeoScore™ Express (100% Gratis)
          </Link>

          <Link
            to="/emprende"
            data-nav-id="emprende_mobile_nav"
            onClick={() => setIsOpen(false)}
            className="block rounded-2xl bg-slate-950 px-4 py-3 text-center text-white font-black shadow-lg"
          >
            {emprendeLabel}
          </Link>

          <Link
            to="/biblioteca"
            data-nav-id="biblioteca_mobile_nav"
            onClick={() => setIsOpen(false)}
            className="block rounded-2xl border-2 border-slate-950 bg-white px-4 py-3 text-center text-slate-950 font-black shadow-sm"
          >
            {bibliotecaLabel}
          </Link>

          <Link
            to="/claim"
            onClick={() => setIsOpen(false)}
            className="block text-center border-2 border-amber-600 text-amber-700 hover:bg-amber-600 hover:text-white px-4 py-2 rounded-full w-full font-bold transition-all mb-2"
          >
            <span className="inline-flex items-center justify-center gap-2"><Store className="h-4 w-4" aria-hidden="true" /> {t('nav.claimBusiness')}</span>
          </Link>

          {user && (
            <button
              onClick={() => {
                setIsOpen(false);
                setShowRecommendForm(true);
              }}
              className="block text-center border-2 border-geoPurple text-geoPurple hover:bg-geoPurple hover:text-white px-4 py-2 rounded-full w-full font-bold transition-all"
            >
              <span className="inline-flex items-center justify-center gap-2"><Star className="h-4 w-4" aria-hidden="true" /> {t('nav.recommend')}</span>
            </button>
          )}

          {/* Apple 3.1.1: link a planes pagos oculto en iOS nativo */}
          {!IS_IOS_NATIVE && (
            <Link
              to="/advertise"
              onClick={() => setIsOpen(false)}
              className="block text-red-600 font-bold bg-red-50 p-2 rounded"
            >
              <span className="inline-flex items-center gap-2"><Megaphone className="h-4 w-4" aria-hidden="true" /> {t("nav.moreSales")}</span>
            </Link>
          )}

          <Link
            to="/business/register"
            onClick={() => setIsOpen(false)}
            className="block bg-geoPink text-white px-4 py-2 rounded-full w-max hover:bg-geoPurple transition"
          >
            + {t("nav.addBusiness")}
          </Link>

          <Link
            to="/space/register"
            onClick={() => setIsOpen(false)}
            className="block border-2 border-emerald-700 bg-white text-emerald-800 px-4 py-2 rounded-full w-max font-bold hover:bg-emerald-700 hover:text-white transition"
          >
            Rentar espacio
          </Link>

          {user ? (
            <div className="border-t border-geoPurple/10 pt-4">
              <div className="flex items-center space-x-3 mb-3">
                <div className="w-10 h-10 bg-geoPurple text-white rounded-full flex items-center justify-center font-bold">
                  {getUserInitials()}
                </div>
                <div>
                  <p className="text-sm font-semibold text-geoPurple">
                    {userProfile?.full_name || t("nav.user")}
                  </p>
                  <p className="text-xs text-gray-600">{user.email}</p>
                </div>
              </div>

              <Link
                to="/dashboard"
                onClick={() => setIsOpen(false)}
                className="block text-geoPurple hover:text-geoPink mb-2"
              >
                    <span className="inline-flex items-center gap-2"><BarChart3 className="h-4 w-4" aria-hidden="true" /> {t("nav.dashboard")}</span>
              </Link>

              <button
                type="button"
                data-nav-id="recommend_mobile_user_menu"
                onClick={() => {
                  setIsOpen(false);
                  setShowRecommendForm(true);
                }}
                className="mb-2 block w-full text-left font-bold text-emerald-700 hover:text-emerald-800"
              >
                <span className="inline-flex items-center gap-2"><Star className="h-4 w-4" aria-hidden="true" /> {t('nav.recommend')}</span>
              </button>

              {featureFlags.commercialSpaces && (
                <Link to="/dashboard/espacios" onClick={() => setIsOpen(false)} className="mb-2 block font-bold text-blue-700">
                  Mis espacios comerciales
                </Link>
              )}

              <button
                onClick={() => {
                  setIsOpen(false);
                  handleLogout();
                }}
                className="block text-red-600 hover:text-red-700"
              >
                <span className="inline-flex items-center gap-2"><LogOut className="h-4 w-4" aria-hidden="true" /> {t("nav.logout")}</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              onClick={() => setIsOpen(false)}
              className="block bg-geoPurple text-white px-4 py-2 rounded-full w-max hover:bg-geoPink transition"
            >
              {t("nav.login")}
            </Link>
          )}

          <div className="pt-2">
            <LanguageSelector />
          </div>
        </div>
      )}

      <RecommendationForm
        isOpen={showRecommendForm}
        onClose={() => setShowRecommendForm(false)}
      />
    </header>
  );
}
