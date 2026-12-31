// src/router.jsx
import React, { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import PageLoader from "./components/common/PageLoader";
import { featureFlags } from "./config/featureFlags";

// Layouts
import PublicLayout from "./components/layout/PublicLayout.jsx";
import DashboardLayout from "./components/layout/DashboardLayout.jsx";

// Auth - Lazy Loaded
const ProtectedRoute = lazy(() => import("./components/ProtectedRoute.jsx"));
const WelcomePage = lazy(() => import("./pages/WelcomePage.jsx"));
const SignupPage = lazy(() => import("./pages/SignupPage.jsx"));
const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage.jsx"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage.jsx"));
const AuthCallback = lazy(() => import("./pages/AuthCallback.jsx"));

// Admin - Lazy Loaded (Heavy)
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin.jsx"));
const AdminDashboardLayout = lazy(() => import("./pages/admin/DashboardLayout.jsx"));
const DashboardHome = lazy(() => import("./pages/admin/DashboardHome.jsx"));
const AdsManagement = lazy(() => import("./pages/admin/AdsManagement.jsx"));
const BusinessApprovals = lazy(() => import("./pages/admin/BusinessApprovals.jsx"));
const DeliAppHub = lazy(() => import("./pages/admin/DeliAppHub.jsx"));
const VisibilityCaptureHub = lazy(() => import("./pages/admin/VisibilityCaptureHub.jsx"));
const RevenuePage = lazy(() => import("./pages/admin/RevenuePage.jsx"));
const AnalyticsPage = lazy(() => import("./pages/admin/AnalyticsPage.jsx"));
const UsersPage = lazy(() => import("./pages/admin/UsersPage.jsx"));
const SettingsPage = lazy(() => import("./pages/admin/SettingsPage.jsx"));
const AdInventory = lazy(() => import("./pages/admin/AdInventory.jsx"));
const PostsManagement = lazy(() => import("./pages/admin/PostsManagement.jsx"));
const ScanInvitePage = lazy(() => import("./pages/admin/ScanInvitePage.jsx"));
const AdsQATool = lazy(() => import("./pages/admin/AdsQATool.jsx"));
const ReportsModeration = lazy(() => import("./pages/admin/ReportsModeration.jsx"));
const AdReportsModeration = lazy(() => import("./pages/admin/AdReportsModeration.jsx"));
const ReferralManagement = lazy(() => import("./pages/admin/ReferralManagement.jsx"));
const BulkImport = lazy(() => import("./pages/admin/BulkImport.jsx"));
const SmartCampaignLauncher = lazy(() => import("./pages/admin/SmartCampaignLauncher.jsx"));
const UnifiedCRM = lazy(() => import("./pages/admin/UnifiedCRM.jsx"));
const CRM2Imports = lazy(() => import("./pages/admin/CRM2Imports.jsx"));
const CRM2Operations = lazy(() => import("./pages/admin/CRM2Operations.jsx"));
const CRM2Directory = lazy(() => import("./pages/admin/CRM2Directory.jsx"));
const WhatsAppCenter = lazy(() => import("./pages/admin/WhatsAppCenter.jsx"));
const GeoScoreAdmin = lazy(() => import("./pages/admin/GeoScoreAdmin.jsx"));
const AdminSecurity = lazy(() => import("./pages/admin/Security.jsx"));
const ApifyScraper = lazy(() => import("./pages/admin/ApifyScraper.jsx"));
const LeadsHistory = lazy(() => import("./pages/admin/LeadsHistory.jsx"));
const FiscalManagement = lazy(() => import("./pages/admin/FiscalManagement.jsx"));
const RecommendationsManagement = lazy(() => import("./pages/admin/RecommendationsManagement.jsx"));
const ClaimsManagement = lazy(() => import("./pages/admin/ClaimsManagement.jsx"));
const UnsubscribePage = lazy(() => import("./pages/UnsubscribePage.jsx"));

// User Pages - Lazy Loaded
const HomePage = lazy(() => import("./pages/HomePage.jsx"));
const GeoDirectoryPage = lazy(() => import("./pages/GeoDirectoryPage.jsx"));
const FAQPage = lazy(() => import("./pages/FAQPage.jsx"));
const SupportPage = lazy(() => import("./pages/SupportPage.jsx"));
const PrivacyPolicyPage = lazy(() => import("./pages/PrivacyPolicyPage.jsx"));
const TermsOfServicePage = lazy(() => import("./pages/TermsOfServicePage.jsx"));
const BusinessFormPage = lazy(() => import("./pages/BusinessFormPage.jsx"));
const CategoriesPage = lazy(() => import("./pages/CategoriesPage.jsx"));
const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const BusinessEditPage = lazy(() => import("./pages/BusinessEditPage.jsx"));
const UpgradePage = lazy(() => import("./pages/UpgradePage.jsx"));
const PremiumEntryPage = lazy(() => import("./pages/PremiumEntryPage.jsx"));

// Ads / Publicidad - Lazy Loaded
const AdvertisePage = lazy(() => import("./pages/AdvertisePage.jsx"));
const CommercialCatalog2027 = lazy(() => import("./components/ads/CommercialCatalog2027.jsx"));
const AdsPolicyPage = lazy(() => import("./pages/AdsPolicyPage.jsx"));
const AdvertiseSuccessPage = lazy(() => import("./pages/AdvertiseSuccessPage.jsx"));
const BillingPortal = lazy(() => import("./pages/BillingPortal.jsx"));
const CampaignCreateWizard = lazy(() => import("./pages/ad-wizard/CampaignCreateWizard.jsx"));

// Security - Lazy Loaded
const SecurityPage = lazy(() => import("./pages/SecurityPage.jsx"));

// Fiscal Info - Lazy Loaded
const FiscalInfoPage = lazy(() => import("./pages/FiscalInfoPage.jsx"));
const GuiaResicoPage = lazy(() => import("./pages/GuiaResicoPage.jsx"));

// Business Profile - Lazy Loaded
const BusinessProfilePage = lazy(() => import("./pages/BusinessProfilePage.jsx"));
const PlaceProfilePage = lazy(() => import("./pages/PlaceProfilePage.jsx"));

// Referral System - Lazy Loaded
const ReferralLanding = lazy(() => import("./pages/ReferralLanding.jsx"));
const DownloadPage = lazy(() => import("./pages/DownloadPage.jsx"));
const ClaimBusinessPage = lazy(() => import("./pages/ClaimBusinessPage.jsx"));
const DeleteAccountPage = lazy(() => import("./pages/DeleteAccountPage.jsx"));
const DataDeletionPage = lazy(() => import("./pages/DataDeletionPage.jsx"));
const WhatsAppConsentPage = lazy(() => import("./pages/WhatsAppConsentPage.jsx"));

// Community Pages - Lazy Loaded
const AboutPage = lazy(() => import("./pages/AboutPage.jsx"));
const CommunityPage = lazy(() => import("./pages/CommunityPage.jsx"));
const AppDevelopmentPage = lazy(() => import("./pages/AppDevelopmentPage.jsx"));
const AuthorityPage = lazy(() => import("./pages/AuthorityPage.jsx"));

// Enterprise / Global Ads - Lazy Loaded
const EnterpriseLanding = lazy(() => import("./pages/enterprise/EnterpriseLanding.jsx"));
const EnterpriseMediaKit = lazy(() => import("./pages/enterprise/EnterpriseMediaKit.jsx"));
const EnterpriseSeoLanding = lazy(() => import("./pages/enterprise/EnterpriseSeoLanding.jsx"));
const EnterpriseContact = lazy(() => import("./pages/enterprise/EnterpriseContact.jsx"));
const EnterpriseCheckout = lazy(() => import("./pages/enterprise/EnterpriseCheckout.jsx"));
const EnterpriseSuccess = lazy(() => import("./pages/enterprise/EnterpriseSuccess.jsx"));
const B2bConnect = lazy(() => import("./pages/enterprise/B2bConnect.jsx"));
const ConnectCheckout = lazy(() => import("./pages/enterprise/ConnectCheckout.jsx"));
const ConnectSuccess = lazy(() => import("./pages/enterprise/ConnectSuccess.jsx"));
const EnterpriseEdit = lazy(() => import("./pages/enterprise/EnterpriseEdit.jsx"));
const AdvertiserDashboard = lazy(() => import("./pages/advertiser/AdvertiserDashboard.jsx"));
const OxxoPendingPage = lazy(() => import("./pages/OxxoPendingPage.jsx"));

// International City Landing Pages
const CityLandingPage = lazy(() => import("./pages/cities/CityLandingPage.jsx"));

// English B2B Pages (International SEO)
const AdvertiseInMexicoPage = lazy(() => import("./pages/en/AdvertiseInMexicoPage.jsx"));
const EnPricingPage = lazy(() => import("./pages/en/PricingPage.jsx"));
const IndustriesPage = lazy(() => import("./pages/en/IndustriesPage.jsx"));
const FindBusinessesPage = lazy(() => import("./pages/en/FindBusinessesPage.jsx"));
const NearshoringMexicoPage = lazy(() => import("./pages/en/NearshoringMexicoPage.jsx"));
const MexicoBusinessDirectoryPage = lazy(() => import("./pages/en/MexicoBusinessDirectoryPage.jsx"));

const GeoScorePublicPage = lazy(() => import("./pages/geoscore/GeoScorePublicPage.jsx"));
const CertificateVerifyPage = lazy(() => import("./pages/geoscore/CertificateVerifyPage.jsx"));

// Geobooker Emprende - Lazy Loaded
const EmprendePage = lazy(() => import("./pages/emprende/EmprendePage.jsx"));
const BibliotecaPage = lazy(() => import("./pages/biblioteca/BibliotecaPage.jsx"));
const BibliotecaDocumentPage = lazy(() => import("./pages/biblioteca/BibliotecaDocumentPage.jsx"));
const DeliApp = lazy(() => import("./features/deliapp/DeliApp"));

export default function AppRouter() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/auth/callback" element={<AuthCallback />} />

        <Route element={<PublicLayout />}>
          <Route path="/deliapp/*" element={<DeliApp />} />
          <Route path="/welcome" element={<WelcomePage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/register" element={<SignupPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/unsubscribe" element={<UnsubscribePage />} />
          <Route path="/terms" element={<TermsOfServicePage />} />
          <Route path="/faq" element={<FAQPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/soporte" element={<SupportPage />} />
          <Route path="/premium" element={<PremiumEntryPage />} />
          <Route path="/pricing" element={<Navigate to="/premium" replace />} />

          <Route path="/" element={<HomePage />} />
          <Route path="/c/:category" element={<HomePage />} />
          <Route path="/c/:category/:subcategory" element={<HomePage />} />
          <Route path="/ciudad/:city" element={<HomePage />} />
          <Route path="/ciudad/:city/:category" element={<GeoDirectoryPage />} />
          <Route path="/categories" element={<CategoriesPage />} />

          <Route path="/cities/:citySlug" element={<CityLandingPage />} />
          <Route path="/en/advertise-in-mexico" element={<AdvertiseInMexicoPage />} />
          <Route path="/en/pricing" element={<EnPricingPage />} />
          <Route path="/en/industries" element={<IndustriesPage />} />
          <Route path="/en/find-businesses-near-me" element={<FindBusinessesPage />} />
          <Route path="/en/nearshoring-mexico" element={<NearshoringMexicoPage />} />
          <Route path="/en/mexico-business-directory" element={<MexicoBusinessDirectoryPage />} />

          <Route path="/advertise" element={<CommercialCatalog2027 />} />
          <Route path="/r/:code" element={<ReferralLanding />} />
          <Route path="/download" element={<DownloadPage />} />
          <Route path="/biblioteca" element={<BibliotecaPage />} />
          <Route path="/biblioteca/:slug" element={<BibliotecaDocumentPage />} />
          <Route path="/emprende" element={<EmprendePage />} />
          <Route path="/emprende/reto/:challengeSlug" element={<EmprendePage />} />
          <Route path="/emprende/resultado/:publicToken" element={<EmprendePage />} />
          <Route path="/geoscore" element={<GeoScorePublicPage />} />
          <Route path="/estudio-mercado" element={<GeoScorePublicPage />} />
          <Route path="/certificate/:token" element={<CertificateVerifyPage />} />
          <Route path="/certificado/:token" element={<CertificateVerifyPage />} />

          <Route path="/claim" element={<ClaimBusinessPage />} />

          <Route path="/delete-account" element={<DeleteAccountPage />} />
          <Route path="/account/delete" element={<DeleteAccountPage />} />
          <Route path="/data-deletion" element={<DataDeletionPage />} />
          <Route path="/whatsapp-consent" element={<WhatsAppConsentPage />} />
          <Route path="/user-data-deletion" element={<Navigate to="/data-deletion" replace />} />

          <Route path="/legal/ads-policy" element={<AdsPolicyPage />} />
          <Route path="/seguridad" element={<SecurityPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/quienes-somos" element={<AboutPage />} />
          <Route path="/comunidad" element={<CommunityPage />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/desarrollo-apps" element={<AppDevelopmentPage />} />
          <Route path="/what-is-geobooker" element={<AuthorityPage />} />
          <Route path="/que-es-geobooker" element={<AuthorityPage />} />
          <Route path="/local-business-search" element={<AuthorityPage />} />
          <Route path="/buscar-negocios-cerca" element={<AuthorityPage />} />
          <Route path="/products-services-near-me" element={<AuthorityPage />} />
          <Route path="/productos-y-servicios-cerca" element={<AuthorityPage />} />
          <Route path="/logistics-providers" element={<AuthorityPage />} />
          <Route path="/proveedores-logisticos" element={<AuthorityPage />} />
          <Route path="/local-advertising" element={<AuthorityPage />} />
          <Route path="/publicidad-local" element={<AuthorityPage />} />
          <Route path="/ai-business-search" element={<AuthorityPage />} />
          <Route path="/busqueda-con-ia-negocios" element={<AuthorityPage />} />
          <Route path="/legal/fiscal" element={<FiscalInfoPage />} />
          <Route path="/guia-resico" element={<GuiaResicoPage />} />
          <Route path="/payment/oxxo-pending" element={<OxxoPendingPage />} />
          <Route path="/enterprise" element={<CommercialCatalog2027 />} />
          <Route path="/enterprise/media-kit" element={<EnterpriseMediaKit />} />
          <Route path="/enterprise/contact" element={<EnterpriseContact />} />
          <Route path="/enterprise/checkout" element={<EnterpriseCheckout />} />
          <Route path="/enterprise/success" element={<EnterpriseSuccess />} />
          <Route path="/enterprise/edit/:id" element={<EnterpriseEdit />} />
          <Route path="/markets/:slug" element={<EnterpriseSeoLanding type="markets" />} />
          <Route path="/industries/:slug" element={<EnterpriseSeoLanding type="industries" />} />
          <Route path="/b2b-connect" element={<B2bConnect />} />
          <Route path="/b2b-connect/checkout" element={<ConnectCheckout />} />
          <Route path="/b2b-connect/success" element={<ConnectSuccess />} />
          <Route path="/proveedores" element={<B2bConnect />} />
          <Route path="/advertiser/dashboard" element={<AdvertiserDashboard />} />
          <Route path="/business" element={<Navigate to="/" replace />} />
          <Route path="/business/:slugOrId" element={<BusinessProfilePage />} />
          <Route path="/place/:placeId" element={<PlaceProfilePage />} />
        </Route>

        <Route
          element={
            <ProtectedRoute>
              <PublicLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/business/register" element={<BusinessFormPage />} />
          <Route path="/space/register" element={<BusinessFormPage />} />
        </Route>

        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/dashboard/business/:id/edit" element={<BusinessEditPage />} />
          <Route path="/dashboard/upgrade" element={<UpgradePage />} />
          <Route path="/advertise/create" element={<CampaignCreateWizard />} />
          <Route path="/advertise/success" element={<AdvertiseSuccessPage />} />
          <Route path="/dashboard/billing" element={<BillingPortal />} />
        </Route>

        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminDashboardLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DashboardHome />} />
          <Route path="businesses" element={<BusinessApprovals />} />
          <Route path="deliapp" element={<DeliAppHub />} />
          <Route path="visibilidad" element={<VisibilityCaptureHub />} />
          <Route path="rental-spaces" element={<BusinessApprovals />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="ads" element={<AdsManagement />} />
          <Route path="ads-qa" element={<AdsQATool />} />
          <Route path="reports" element={<ReportsModeration />} />
          <Route path="ad-reports" element={<AdReportsModeration />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="revenue" element={<RevenuePage />} />
          <Route path="inventory" element={<AdInventory />} />
          <Route path="blog" element={<PostsManagement />} />
          <Route path="scan-invite" element={<ScanInvitePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="referrals" element={<ReferralManagement />} />
          <Route path="import" element={<BulkImport />} />
          <Route path="crm" element={<UnifiedCRM />} />
          <Route path="whatsapp" element={<WhatsAppCenter />} />
          <Route path="geoscore" element={<GeoScoreAdmin />} />
          <Route
            path="crm2-imports"
            element={featureFlags.crm2ImportReview ? <CRM2Imports /> : <Navigate to="/admin/crm" replace />}
          />
          <Route
            path="crm2-operations"
            element={featureFlags.crm2Operations ? <CRM2Operations /> : <Navigate to="/admin/crm" replace />}
          />
          <Route
            path="crm2-directory"
            element={featureFlags.crm2Directory ? <CRM2Directory /> : <Navigate to="/admin/crm" replace />}
          />
          <Route path="security" element={<AdminSecurity />} />
          <Route path="campaigns" element={<Navigate to="/admin/crm" replace />} />
          <Route path="marketing" element={<Navigate to="/admin/crm" replace />} />
          <Route path="smart-campaigns" element={<SmartCampaignLauncher />} />
          <Route path="scraper" element={<ApifyScraper />} />
          <Route path="scraper-history" element={<LeadsHistory />} />
          <Route path="fiscal" element={<FiscalManagement />} />
          <Route path="recommendations" element={<RecommendationsManagement />} />
          <Route path="claims" element={<ClaimsManagement />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
