// src/components/admin/Sidebar.jsx
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    Home,
    Store,
    Users,
    TrendingUp,
    Settings,
    LogOut,
    BarChart3,
    DollarSign,
    Menu,
    X,
    Newspaper,
    Gift,
    Database,
    Mail,
    Globe,
    Shield,
    MessageCircle,
    MapPin
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { featureFlags } from '../../config/featureFlags';

function isMissingListingTypeColumn(error) {
    const message = `${error?.message || ''} ${error?.details || ''}`.toLowerCase();
    return error?.code === '42703' && message.includes('listing_type');
}

const Sidebar = ({ onLogout }) => {
    const location = useLocation();
    const [pendingBusinesses, setPendingBusinesses] = useState(0);
    const [pendingRentalSpaces, setPendingRentalSpaces] = useState(0);
    const [pendingCampaigns, setPendingCampaigns] = useState(0);
    const [pendingRecommendations, setPendingRecommendations] = useState(0);
    const [pendingClaims, setPendingClaims] = useState(0);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    useEffect(() => {
        setIsMobileMenuOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        loadPendingCounts();
        const interval = setInterval(loadPendingCounts, 30000);
        return () => clearInterval(interval);
    }, []);

    const loadPendingCounts = async () => {
        try {
            const businessResponse = await supabase
                .from('businesses')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'pending')
                .or('listing_type.is.null,listing_type.eq.business');
            if (businessResponse.error) {
                if (isMissingListingTypeColumn(businessResponse.error)) {
                    const fallbackBusinessResponse = await supabase
                        .from('businesses')
                        .select('*', { count: 'exact', head: true })
                        .eq('status', 'pending');
                    setPendingBusinesses(fallbackBusinessResponse.count || 0);
                    setPendingRentalSpaces(0);
                } else {
                    throw businessResponse.error;
                }
            } else {
                setPendingBusinesses(businessResponse.count || 0);

                const rentalSpacesResponse = await supabase
                    .from('businesses')
                    .select('*', { count: 'exact', head: true })
                    .eq('status', 'pending')
                    .eq('listing_type', 'space_rental');
                if (rentalSpacesResponse.error && !isMissingListingTypeColumn(rentalSpacesResponse.error)) {
                    throw rentalSpacesResponse.error;
                }
                setPendingRentalSpaces(rentalSpacesResponse.count || 0);
            }

            const { count: campaignCount } = await supabase
                .from('ad_campaigns')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'pending_review');
            setPendingCampaigns(campaignCount || 0);

            const { count: recsCount } = await supabase
                .from('user_recommendations')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'pending');
            setPendingRecommendations(recsCount || 0);

            const [nativeClaims, internationalClaims] = await Promise.all([
                supabase
                    .from('business_claims')
                    .select('*', { count: 'exact', head: true })
                    .in('status', ['submitted', 'under_review']),
                supabase
                    .from('international_business_claims')
                    .select('*', { count: 'exact', head: true })
                    .in('status', ['submitted', 'under_review'])
            ]);
            setPendingClaims((nativeClaims.count || 0) + (internationalClaims.count || 0));
        } catch (error) {
            console.error('Error loading pending counts:', error);
        }
    };

    const menuSections = [
        {
            title: 'General',
            items: [
                { path: '/admin/dashboard', icon: Home, label: 'Vista General' },
                { path: '/admin/analytics', icon: BarChart3, label: 'Analytics' },
                { path: '/admin/visibilidad', icon: TrendingUp, label: 'Visibilidad y captación' },
                { path: '/admin/revenue', icon: DollarSign, label: 'Ingresos' },
                { path: 'https://clarity.microsoft.com/projects', icon: BarChart3, label: 'Clarity (Heatmaps)', external: true }
            ]
        },
        {
            title: 'Negocios y Usuarios',
            items: [
                { path: '/admin/businesses', icon: Store, label: 'Negocios', badge: pendingBusinesses, badgeColor: 'yellow' },
                { path: '/admin/deliapp', icon: Store, label: 'DeliApp Hub' },
                { path: '/admin/rental-spaces', icon: Home, label: 'Espacios en renta', badge: pendingRentalSpaces, badgeColor: 'green' },
                { path: '/admin/users', icon: Users, label: 'Usuarios' },
                { path: '/admin/reports', icon: BarChart3, label: 'Reportes Negocios' }
            ]
        },
        {
            title: 'Publicidad',
            items: [
                { path: '/admin/ads', icon: TrendingUp, label: 'Ads y Campañas', badge: pendingCampaigns, badgeColor: 'red' },
                { path: '/admin/ads-qa', icon: BarChart3, label: 'Ads QA Tool' },
                { path: '/admin/inventory', icon: BarChart3, label: 'Ad Inventory' },
                { path: '/admin/ad-reports', icon: BarChart3, label: 'Reportes Anuncios' }
            ]
        },
        {
            title: 'Comunidad',
            items: [
                { path: '/admin/recommendations', icon: Store, label: 'Recomendaciones', badge: pendingRecommendations, badgeColor: 'yellow' },
                { path: '/admin/claims', icon: Shield, label: 'Reclamos', badge: pendingClaims, badgeColor: 'yellow' },
                { path: '/admin/referrals', icon: Gift, label: 'Referidos' },
                { path: '/admin/blog', icon: Newspaper, label: 'Blog' }
            ]
        },
        {
            title: 'Marketing y CRM',
            items: [
                { path: '/admin/crm', icon: Mail, label: 'CRM y Marketing' },
                { path: '/admin/whatsapp', icon: MessageCircle, label: 'WhatsApp Center' },
                { path: '/admin/geoscore', icon: MapPin, label: 'GeoScore' },
                ...(featureFlags.crm2ImportReview
                    ? [{ path: '/admin/crm2-imports', icon: Database, label: 'CRM 2.0 Staging' }]
                    : []),
                ...(featureFlags.crm2Operations
                    ? [{ path: '/admin/crm2-operations', icon: TrendingUp, label: 'CRM 2.0 Operaciones' }]
                    : []),
                ...(featureFlags.crm2Directory
                    ? [{ path: '/admin/crm2-directory', icon: Users, label: 'CRM 2.0 Directorio' }]
                    : []),
                { path: '/admin/scan-invite', icon: Users, label: 'Scan Local' },
                { path: '/admin/scraper', icon: Globe, label: 'Apify Scraper (Global)' },
                { path: '/admin/scraper-history', icon: Database, label: 'Leads x Scraping' }
            ]
        },
        {
            title: 'Sistema',
            items: [
                { path: '/admin/import', icon: Database, label: 'Importar Datos' },
                { path: '/admin/fiscal', icon: Database, label: 'Control Fiscal' },
                { path: '/admin/settings', icon: Settings, label: 'Control Admin' }
            ]
        }
    ];

    const routeAliases = {
        '/admin/crm': ['/admin/crm', '/admin/marketing', '/admin/campaigns']
    };

    const isActive = (path) => {
        const aliases = routeAliases[path];
        if (aliases) {
            return aliases.includes(location.pathname);
        }
        return location.pathname === path;
    };

    const SidebarContent = () => (
        <>
            <div className="p-6 border-b border-gray-800 dark:border-gray-700 pt-[calc(1.5rem+var(--safe-area-inset-top))] pb-4">
                <img
                    src="/images/geobooker-logo.png"
                    alt="Geobooker"
                    className="h-10 w-auto mb-2"
                />
                <p className="text-xs text-gray-400">Panel de Administracion</p>
            </div>

            <nav className="flex-1 overflow-y-auto py-2">
                {menuSections.map((section, sectionIndex) => (
                    <div key={section.title}>
                        {sectionIndex > 0 && <div className="border-t border-gray-700/50 mx-4 my-2" />}
                        <p className="px-6 pt-3 pb-1 text-[10px] uppercase tracking-wider text-gray-500 font-bold">
                            {section.title}
                        </p>
                        {section.items.map((item) => {
                            const Icon = item.icon;
                            const linkClass = `flex items-center justify-between px-6 py-2.5 transition-colors text-sm ${isActive(item.path)
                                ? 'bg-blue-600 text-white border-l-4 border-blue-400'
                                : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                                }`;

                            const content = (
                                <>
                                    <div className="flex items-center">
                                        <Icon className="w-4 h-4 mr-3" />
                                        <span className="font-medium">{item.label}</span>
                                    </div>
                                    {item.badge > 0 && (
                                        <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${item.badgeColor === 'red'
                                            ? 'bg-red-500 text-white animate-pulse'
                                            : 'bg-yellow-400 text-gray-900'
                                            }`}>
                                            {item.badge}
                                        </span>
                                    )}
                                </>
                            );

                            if (item.external) {
                                return (
                                    <a
                                        key={item.path}
                                        href={item.path}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={linkClass}
                                    >
                                        {content}
                                    </a>
                                );
                            }

                            return (
                                <Link
                                    key={item.path}
                                    to={item.path}
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className={linkClass}
                                >
                                    {content}
                                </Link>
                            );
                        })}
                    </div>
                ))}
            </nav>

            <div className="p-4 border-t border-gray-800 dark:border-gray-700">
                <button
                    onClick={onLogout}
                    className="flex items-center w-full px-4 py-3 text-gray-300 hover:bg-red-600 hover:text-white rounded-lg transition-colors"
                >
                    <LogOut className="w-5 h-5 mr-3" />
                    <span className="font-medium">Cerrar Sesion</span>
                </button>
            </div>
        </>
    );

    return (
        <>
            <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="md:hidden fixed top-[calc(1rem+var(--safe-area-inset-top))] left-4 z-50 p-2 bg-gray-900 text-white rounded-lg shadow-lg"
                aria-label="Abrir menu"
            >
                {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

            {isMobileMenuOpen && (
                <div
                    className="md:hidden fixed inset-0 bg-black/50 z-40"
                    onClick={() => setIsMobileMenuOpen(false)}
                />
            )}

            <div
                className={`
                md:hidden fixed inset-y-0 left-0 z-50 flex w-[min(88vw,18rem)] flex-col bg-gray-900 text-white shadow-2xl
                transform transition-transform duration-300 ease-in-out
                ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
            `}
            >
                <SidebarContent />
            </div>

            <div className="hidden md:fixed md:inset-y-0 md:left-0 md:flex md:w-64 md:flex-col md:bg-gray-900 md:text-white">
                <SidebarContent />
            </div>
        </>
    );
};

export default Sidebar;
