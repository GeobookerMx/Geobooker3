const { createClient } = require('@supabase/supabase-js');
const publicGlobalMarkets = require('../../src/config/publicGlobalMarkets.json');
const enterpriseSeoPages = require('../../src/config/enterpriseSeoPages.json');
const geoSeo = require('../../src/config/geoSeo.json');

const GLOBAL_ORIGIN = 'https://www.geobooker.com';
const MX_ORIGIN = 'https://geobooker.com.mx';
const MAX_URLS = 49000;

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const isGlobalHost = (host = '') => host.includes('geobooker.com') && !host.includes('geobooker.com.mx');
const xmlEscape = (value = '') => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

const normalizePath = (path = '') => {
  const clean = String(path || '').split('?')[0].split('#')[0];
  if (!clean || clean === '/') return '';
  return clean.startsWith('/') ? clean : '/' + clean;
};

const toDate = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().split('T')[0];
};
const marketSlug = (market) => String(market.id || '').replace(/^[a-z]{2}-/, '');
const INDEXABLE_MARKETS = publicGlobalMarkets.markets.filter(
  (market) => market.status === 'active' && Number(market.currentRecords) > 0
);

exports.handler = async (event) => {
  const host = String(event.headers.host || event.headers.Host || '').toLowerCase();
  const globalMode = isGlobalHost(host);
  const origin = globalMode ? GLOBAL_ORIGIN : MX_ORIGIN;
  const alternateOrigin = globalMode ? MX_ORIGIN : GLOBAL_ORIGIN;
  const primaryLang = globalMode ? 'en' : 'es-MX';
  const alternateLang = globalMode ? 'es-MX' : 'en';

  const routes = new Map();
  const { geoPathForRecord } = await import('./_geo-directory.mjs');
  const addRoute = (path, lastmod, priority = '0.8', changefreq = 'weekly') => {
    if (routes.size >= MAX_URLS) return;
    const normalizedPath = normalizePath(path);
    routes.set(normalizedPath, { path: normalizedPath, lastmod: toDate(lastmod), priority, changefreq });
  };

  const staticRoutes = [
    ['', '1.0', 'daily'],
    ['/categories', '0.9', 'weekly'],
    ['/geoscore', '0.9', 'weekly'],
    ['/estudio-mercado', '0.9', 'weekly'],
    ['/what-is-geobooker', '0.9', 'monthly'],
    ['/que-es-geobooker', '0.9', 'monthly'],
    ['/local-business-search', '0.9', 'monthly'],
    ['/buscar-negocios-cerca', '0.9', 'monthly'],
    ['/products-services-near-me', '0.9', 'monthly'],
    ['/productos-y-servicios-cerca', '0.9', 'monthly'],
    ['/logistics-providers', '0.8', 'monthly'],
    ['/proveedores-logisticos', '0.8', 'monthly'],
    ['/local-advertising', '0.8', 'monthly'],
    ['/publicidad-local', '0.8', 'monthly'],
    ['/ai-business-search', '0.8', 'monthly'],
    ['/busqueda-con-ia-negocios', '0.8', 'monthly'],
    ['/download', '0.9', 'weekly'],
    ['/deliapp', '0.9', 'weekly'],
    ['/deliapp/negocios', '0.9', 'weekly'],
    ['/deliapp/repartidor', '0.9', 'weekly'],
    ['/deliapp/tarifas', '0.8', 'weekly'],
    ['/deliapp/lanzamiento', '0.8', 'weekly'],
    ['/deliapp/app-repartidor', '0.8', 'weekly'],
    ['/advertise', '0.9', 'weekly'],
    ['/enterprise', '0.9', 'weekly'],
    ['/enterprise/media-kit', '0.9', 'weekly'],
    ['/enterprise/contact', '0.8', 'weekly'],
    ['/b2b-connect', '0.8', 'weekly'],
    ['/proveedores', '0.8', 'weekly'],
    ['/biblioteca', '0.8', 'weekly'],
    ['/emprende', '0.8', 'weekly'],
    ['/claim', '0.8', 'weekly'],
    ['/business/register', '0.8', 'weekly'],
    ['/space/register', '0.7', 'weekly'],
    ['/whatsapp-consent', '0.6', 'monthly'],
    ['/about', '0.7', 'monthly'],
    ['/quienes-somos', '0.7', 'monthly'],
    ['/community', '0.7', 'monthly'],
    ['/comunidad', '0.7', 'monthly'],
    ['/support', '0.6', 'monthly'],
    ['/soporte', '0.6', 'monthly'],
    ['/faq', '0.6', 'monthly'],
    ['/seguridad', '0.5', 'monthly'],
    ['/legal/ads-policy', '0.5', 'monthly'],
    ['/legal/fiscal', '0.5', 'monthly'],
    ['/guia-resico', '0.5', 'monthly'],
    ['/privacy', '0.4', 'monthly'],
    ['/terms', '0.4', 'monthly'],
    ['/data-deletion', '0.4', 'monthly'],
  ];
  staticRoutes.forEach(([path, priority, changefreq]) => addRoute(path, null, priority, changefreq));

  (enterpriseSeoPages.markets || []).forEach((market) => {
    addRoute('/markets/' + market.slug, null, '0.9', 'weekly');
  });

  (enterpriseSeoPages.industries || []).forEach((industry) => {
    addRoute('/industries/' + industry.slug, null, '0.9', 'weekly');
  });

  const libraryDocumentRoutes = [
    '/biblioteca/punto-de-partida-geobooker',
    '/biblioteca/liderar-sin-cargo',
    '/biblioteca/radiografia-del-negocio',
    '/biblioteca/abrir-con-criterio',
    '/biblioteca/encontrar-al-cliente-correcto',
    '/biblioteca/numeros-que-sostienen',
    '/biblioteca/ordenar-la-operacion',
    '/biblioteca/vender-atender-y-regresar',
    '/biblioteca/aparecer-donde-el-cliente-busca',
    '/biblioteca/confianza-que-se-puede-ver',
    '/biblioteca/negocio-que-puede-durar',
    '/biblioteca/construir-sin-romperse'
  ];
  if (!globalMode) {
    libraryDocumentRoutes.forEach((route) => addRoute(route, null, '0.7', 'monthly'));
  }

  const emprendeChallengeRoutes = [
    '/emprende/reto/primera-decision-negocio-local',
    '/emprende/reto/precio-margen-y-caja-del-negocio',
    '/emprende/reto/producto-servicio-y-busqueda-real',
    '/emprende/reto/operacion-en-hora-pico',
    '/emprende/reto/visibilidad-local-categoria-ciudad',
    '/emprende/reto/liderazgo-equipo-pequeno',
    '/emprende/reto/crecimiento-sostenible-negocio-local',
    '/emprende/reto/crisis-reputacion-postventa'
  ];
  emprendeChallengeRoutes.forEach((route) => addRoute(route, null, '0.7', 'monthly'));

  const globalCityRoutes = INDEXABLE_MARKETS.map((market) => `/cities/${marketSlug(market)}`);
  const mexicoCityRoutes = [
    '/ciudad/cdmx', '/ciudad/guadalajara', '/ciudad/monterrey', '/ciudad/puebla',
    '/ciudad/tijuana', '/ciudad/merida', '/ciudad/queretaro', '/ciudad/leon'
  ];
  (globalMode ? globalCityRoutes : mexicoCityRoutes).forEach((route) => addRoute(route, null, '0.8', 'weekly'));

  const categoryRoutes = [
    '/c/restaurantes', '/c/bares', '/c/tiendas', '/c/servicios', '/c/hogar_autos',
    '/c/salud', '/c/entretenimiento', '/c/educacion', '/c/alojamiento',
    '/c/inmobiliarias', '/c/finanzas', '/c/tecnologia', '/c/eventos'
  ];
  categoryRoutes.forEach((route) => addRoute(route, null, '0.8', 'weekly'));

  if (globalMode) {
    ['/en/advertise-in-mexico', '/en/pricing', '/en/industries'].forEach((route) => addRoute(route, null, '0.8', 'monthly'));
    // High-value international SEO landing pages
    addRoute('/en/find-businesses-near-me', null, '0.9', 'weekly');
    addRoute('/en/nearshoring-mexico', null, '0.9', 'weekly');
    addRoute('/en/mexico-business-directory', null, '0.8', 'weekly');
  }

  if (supabase) {
    if (!globalMode) {
      try {
        const { data: businesses, error } = await supabase
          .from('businesses')
          .select('id, slug, updated_at, country, country_code, city, category')
          .eq('status', 'approved')
          .order('updated_at', { ascending: false })
          .limit(10000);
        if (!error && businesses) {
          businesses
            .filter((biz) => String(biz.country || 'MX').toUpperCase() === 'MX')
            .forEach((biz) => {
              addRoute('/business/' + (biz.slug || biz.id), biz.updated_at, '0.7', 'weekly');
              const geoPath = biz.slug && biz.country_code === 'MX' ? geoPathForRecord(biz) : null;
              if (geoPath) addRoute(geoPath, biz.updated_at, '0.8', 'weekly');
            });
        }
      } catch (err) {
        console.warn('[sitemap-generator] businesses skipped:', err.message);
      }
      try {
        const { data: candidates, error } = await supabase.from('business_candidates')
          .select('slug, city_name, category_normalized, updated_at')
          .eq('moderation_status', 'approved').eq('country_code', 'MX')
          .not('slug', 'is', null).order('updated_at', { ascending: false }).limit(10000);
        if (error) throw error;
        (candidates || []).forEach(record => {
          const geoPath = geoPathForRecord(record);
          if (geoPath) addRoute(geoPath, record.updated_at, '0.8', 'weekly');
        });
      } catch (err) {
        console.warn('[sitemap-generator] geo directory skipped:', err.message);
      }
      try {
        const categorySamples = await Promise.all(Object.values(geoSeo.categories).map(async category => {
          const { data, error } = await supabase.from('international_businesses')
            .select('slug, city, state_code, category, updated_at')
            .eq('country_code', 'MX').eq('status', 'approved').eq('is_visible', true)
            .in('category', category.aliases).not('slug', 'is', null)
            .order('updated_at', { ascending: false }).limit(100);
          if (error) throw error;
          return data || [];
        }));
        categorySamples.flat().forEach(record => {
          const geoPath = geoPathForRecord(record);
          if (geoPath) addRoute(geoPath, record.updated_at, '0.8', 'weekly');
        });
      } catch (err) {
        console.warn('[sitemap-generator] open inventory skipped:', err.message);
      }
    }

    if (globalMode && INDEXABLE_MARKETS.length > 0) {
      try {
        const activeCitiesByCountry = new Map();
        INDEXABLE_MARKETS.forEach((market) => {
          const cities = activeCitiesByCountry.get(market.countryCode) || new Set();
          cities.add(String(market.city).toLowerCase());
          activeCitiesByCountry.set(market.countryCode, cities);
        });

        const { data: internationalBusinesses, error } = await supabase
          .from('international_businesses')
          .select('id, slug, updated_at, country_code, city')
          .in('country_code', [...activeCitiesByCountry.keys()])
          .eq('status', 'approved')
          .eq('is_visible', true)
          .order('updated_at', { ascending: false })
          .limit(8000);

        if (!error && internationalBusinesses) {
          internationalBusinesses
            .filter((business) => activeCitiesByCountry
              .get(String(business.country_code || '').toUpperCase())
              ?.has(String(business.city || '').toLowerCase()))
            .forEach((business) => addRoute(
              `/business/${business.slug || business.id}`,
              business.updated_at,
              '0.7',
              'weekly'
            ));
        }
      } catch (err) {
        console.warn('[sitemap-generator] international businesses skipped:', err.message);
      }
    }
  }

  const urls = Array.from(routes.values());
  const body = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    .concat(urls.map((entry) => {
      const loc = origin + entry.path;
      const alternate = alternateOrigin + entry.path;
      return [
        '  <url>',
        '    <loc>' + xmlEscape(loc) + '</loc>',
        ...(entry.lastmod ? ['    <lastmod>' + entry.lastmod + '</lastmod>'] : []),
        '    <changefreq>' + entry.changefreq + '</changefreq>',
        '    <priority>' + entry.priority + '</priority>',
        '    <xhtml:link rel="alternate" hreflang="' + primaryLang + '" href="' + xmlEscape(loc) + '"/>',
        '    <xhtml:link rel="alternate" hreflang="' + alternateLang + '" href="' + xmlEscape(alternate) + '"/>',
        '    <xhtml:link rel="alternate" hreflang="x-default" href="' + xmlEscape(GLOBAL_ORIGIN + entry.path) + '"/>',
        '  </url>'
      ].join('\n');
    }))
    .concat(['</urlset>', ''])
    .join('\n');

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600'
    },
    body
  };
};
