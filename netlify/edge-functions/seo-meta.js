// Netlify Edge Function: injects route-specific HTML language, <title>, <meta description>,
// clean canonical URL, Open Graph / Twitter cards, and JSON-LD into initial HTML responses
// so search engines and answer engines see accurate metadata without waiting for JS.

const MX_ORIGIN = 'https://geobooker.com.mx';
const GLOBAL_ORIGIN = 'https://www.geobooker.com';

const STATIC_ROUTE_META = {
  '/': {
    es: {
      title: 'GeoBooker México — Descubre negocios, servicios y entregas cerca de ti',
      description: 'Explora negocios locales verificados, mapas en tiempo real, análisis comercial GeoScore y pedidos locales con DeliApp by GeoBooker en México.',
      h1: 'Encuentra negocios y servicios cerca de ti'
    },
    en: {
      title: 'GeoBooker — Find Local Businesses, Services & Delivery Near You',
      description: 'Discover verified local businesses, real-time maps, GeoScore market analysis, and local commerce tools on GeoBooker.',
      h1: 'Find local businesses near you'
    }
  },
  '/deliapp': {
    es: {
      title: 'DeliApp by GeoBooker — Pedidos locales, cobertura y alta de negocios y repartidores',
      description: 'Qué es DeliApp by GeoBooker en México: consulta cobertura por colonia o código postal, registra tu restaurante o regístrate como repartidor.',
      h1: 'DeliApp by GeoBooker en México'
    },
    en: {
      title: 'DeliApp by GeoBooker — Local Food Ordering, Restaurants & Couriers in Mexico',
      description: 'Discover DeliApp by GeoBooker: check neighborhood coverage, onboard your restaurant, or join as an independent courier.',
      h1: 'DeliApp by GeoBooker'
    }
  },
  '/deliapp/negocios': {
    es: {
      title: 'Registrar restaurante en DeliApp by GeoBooker — Alta web y menú digital',
      description: 'Registra tu restaurante o comercio en DeliApp by GeoBooker: requisitos vigentes, menú digital, aprobación y condiciones comerciales en México.',
      h1: '¿Qué se cocina hoy en tu barrio? Registra tu restaurante en DeliApp'
    },
    en: {
      title: 'Register Your Restaurant on DeliApp by GeoBooker',
      description: 'Web onboarding for restaurants and local merchants on DeliApp by GeoBooker in Mexico.',
      h1: 'Onboard your restaurant on DeliApp by GeoBooker'
    }
  },
  '/deliapp/repartidor': {
    es: {
      title: 'Reparte con DeliApp by GeoBooker — Requisitos, rutas y simulador',
      description: 'Conoce los requisitos por vehículo, zonas activas, aceptación de ofertas y simulador personal de estimación de ganancias en DeliApp by GeoBooker.',
      h1: '¿Cuánto te deja cada entrega? Reparte con DeliApp by GeoBooker'
    },
    en: {
      title: 'Deliver with DeliApp by GeoBooker — Requirements & Earnings Simulator',
      description: 'Join DeliApp by GeoBooker as an independent courier in Mexico.',
      h1: 'Deliver locally with DeliApp by GeoBooker'
    }
  },
  '/deliapp/tarifas': {
    es: {
      title: 'Tarifas, simulador y reglas SAT/LFT — DeliApp by GeoBooker',
      description: 'Simulador personal transparente para repartidores y comercios en México: cálculo con gastos de gasolina/mantenimiento y condiciones vigentes.',
      h1: 'Simulador transparente y condiciones vigentes'
    },
    en: {
      title: 'DeliApp by GeoBooker — Transparent Tariffs & Simulator',
      description: 'Personal earnings and merchant fee estimator for DeliApp by GeoBooker in Mexico.',
      h1: 'Transparent tariffs and simulator'
    }
  },
  '/deliapp/lanzamiento': {
    es: {
      title: 'Programa México 2027 y Kit Comercial — DeliApp by GeoBooker',
      description: 'Condiciones comerciales autorizadas de DeliApp by GeoBooker en México, escalonamiento 2027 y alcance de envíos locales.',
      h1: 'Programa México 2027 · DeliApp by GeoBooker'
    },
    en: {
      title: 'DeliApp by GeoBooker — Mexico 2027 Program',
      description: 'Authorized commercial terms for independent businesses on DeliApp by GeoBooker.',
      h1: 'Mexico 2027 Program · DeliApp by GeoBooker'
    }
  },
  '/deliapp/app-repartidor': {
    es: {
      title: 'App GeoBooker Repartidor — Android e iOS | DeliApp',
      description: 'Descarga o instala GeoBooker Repartidor para recibir ofertas locales, navegar con GPS y confirmar entregas con PIN de seguridad.',
      h1: 'App GeoBooker Repartidor'
    },
    en: {
      title: 'GeoBooker Courier App — Android & iOS | DeliApp',
      description: 'Install GeoBooker Repartidor for local deliveries in Mexico.',
      h1: 'GeoBooker Courier App'
    }
  },
  '/categories': {
    es: {
      title: 'Categorías de Negocios Locales en México — GeoBooker',
      description: 'Explora restaurantes, tiendas, salud, servicios profesionales, hogar y más categorías verificadas cerca de ti en GeoBooker.',
      h1: 'Categorías de negocios en GeoBooker'
    },
    en: {
      title: 'Local Business Categories — GeoBooker',
      description: 'Browse verified restaurants, shops, health, professional services, and local categories on GeoBooker.',
      h1: 'Business categories on GeoBooker'
    }
  },
  '/geoscore': {
    es: {
      title: 'GeoScore™ — Análisis de ubicación comercial y mercado en México | GeoBooker',
      description: 'Evalúa zonas comerciales, competencia y potencial de mercado antes de abrir o expandir tu negocio con GeoScore™.',
      h1: 'GeoScore™ · Análisis de ubicación comercial'
    },
    en: {
      title: 'GeoScore™ — Location & Market Intelligence | GeoBooker',
      description: 'Analyze local demand, competition, and commercial potential with GeoScore™.',
      h1: 'GeoScore™ Location Intelligence'
    }
  },
  '/biblioteca': {
    es: {
      title: 'Biblioteca de Negocios y Guías Prácticas — GeoBooker',
      description: 'Guías prácticas gratuitas de GeoBooker sobre operación, costos, marketing local y crecimiento para negocios independientes.',
      h1: 'Biblioteca GeoBooker'
    },
    en: {
      title: 'GeoBooker Business Library & Guides',
      description: 'Practical business guides for local entrepreneurs.',
      h1: 'GeoBooker Library'
    }
  },
  '/emprende': {
    es: {
      title: 'GeoBooker Emprende — Herramientas y retos para negocios locales',
      description: 'Aprende a estructurar precios, clientes y operación de tu negocio local con GeoBooker Emprende.',
      h1: 'GeoBooker Emprende'
    },
    en: {
      title: 'GeoBooker Emprende — Local Business Tools',
      description: 'Practical entrepreneurship challenges and tools.',
      h1: 'GeoBooker Emprende'
    }
  },
  '/b2b-connect': {
    es: {
      title: 'GeoBooker B2B Connect — Proveedores y red empresarial',
      description: 'Conecta con proveedores verificados y oportunidades comerciales B2B en GeoBooker.',
      h1: 'Proveedores B2B Connect'
    },
    en: {
      title: 'GeoBooker B2B Connect — Verified Suppliers',
      description: 'Connect with verified B2B suppliers and partners.',
      h1: 'GeoBooker B2B Connect'
    }
  },
  '/download': {
    es: {
      title: 'Descarga GeoBooker para Android e iOS',
      description: 'Instala GeoBooker en iPhone y Android para descubrir negocios cercanos, consultar menús y usar DeliApp.',
      h1: 'Descarga GeoBooker'
    },
    en: {
      title: 'Download GeoBooker for iOS & Android',
      description: 'Install the GeoBooker mobile app to discover local businesses near you.',
      h1: 'Download GeoBooker'
    }
  }
};

const NOINDEX_PREFIXES = ['/admin', '/dashboard', '/login', '/signup', '/auth/', '/reset-password', '/forgot-password', '/deliapp/operaciones'];

function escapeAttr(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function titleCaseSlug(slug = '') {
  return decodeURIComponent(String(slug))
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function resolveRouteMeta(pathname, isEnglish) {
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  const langKey = isEnglish ? 'en' : 'es';

  if (STATIC_ROUTE_META[cleanPath]) {
    return { ...STATIC_ROUTE_META[cleanPath][langKey], cleanPath, noindex: false };
  }

  if (NOINDEX_PREFIXES.some((p) => cleanPath === p || cleanPath.startsWith(p))) {
    return {
      title: isEnglish ? 'GeoBooker — Account & Operations' : 'GeoBooker — Cuenta y Operación',
      description: isEnglish ? 'Private GeoBooker workspace.' : 'Sección privada de GeoBooker.',
      cleanPath,
      noindex: true
    };
  }

  if (cleanPath.startsWith('/ciudad/') || cleanPath.startsWith('/cities/')) {
    const parts = cleanPath.split('/').filter(Boolean);
    const city = titleCaseSlug(parts[1] || 'México');
    const cat = parts[2] ? titleCaseSlug(parts[2]) : '';
    const title = cat
      ? `${cat} en ${city} — Negocios verificados | GeoBooker`
      : `Negocios y servicios en ${city} | GeoBooker`;
    return {
      title,
      description: `Directorio local de ${cat || 'negocios y servicios'} en ${city}. Consulta fichas verificadas, horarios y ubicación en GeoBooker.`,
      cleanPath,
      noindex: false
    };
  }

  if (cleanPath.startsWith('/c/')) {
    const cat = titleCaseSlug(cleanPath.slice(3));
    return {
      title: `${cat} cerca de ti en México | GeoBooker`,
      description: `Encuentra ${cat.toLowerCase()} verificados cerca de tu ubicación en GeoBooker.`,
      cleanPath,
      noindex: false
    };
  }

  if (cleanPath.startsWith('/business/')) {
    const slug = titleCaseSlug(cleanPath.slice(10));
    return {
      title: `${slug} — Ficha y menú | GeoBooker`,
      description: `Consulta ubicación, horarios, servicios y menú disponible de ${slug} en GeoBooker.`,
      cleanPath,
      noindex: false
    };
  }

  return null;
}

export default async function handler(request, context) {
  const url = new URL(request.url);
  const pathname = url.pathname || '/';

  if (
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/images/') ||
    pathname.startsWith('/.netlify/') ||
    /\.(js|css|png|jpg|jpeg|webp|svg|ico|json|xml|txt|pdf|woff2?)$/i.test(pathname)
  ) {
    return context.next();
  }

  const accept = request.headers.get('accept') || '';
  if (!accept.includes('text/html') && accept !== '*/*') {
    return context.next();
  }

  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  const host = url.hostname.toLowerCase();
  const isEnglish = host.includes('geobooker.com') && !host.includes('geobooker.com.mx');
  const origin = isEnglish ? GLOBAL_ORIGIN : MX_ORIGIN;
  const meta = resolveRouteMeta(pathname, isEnglish);
  if (!meta) return response;

  let html = await response.text();
  const langAttr = isEnglish ? 'en' : 'es-MX';
  const canonicalUrl = `${origin}${meta.cleanPath === '/' ? '/' : meta.cleanPath}`;
  const ogImage = `${origin}/images/deliapp/deliapp-og-1200x630.png`;

  // Set <html lang="...">
  if (/<html[^>]*\blang=/i.test(html)) {
    html = html.replace(/(<html[^>]*\blang=)["'][^"']*["']/i, `$1"${langAttr}"`);
  } else {
    html = html.replace(/<html\b/i, `<html lang="${langAttr}"`);
  }

  // Replace <title> and canonical
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(meta.title)}</title>`);
  if (/<link[^>]+rel=["']canonical["'][^>]*>/i.test(html)) {
    html = html.replace(/<link[^>]+rel=["']canonical["'][^>]*>/i, `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`);
  }

  const orgJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: 'GeoBooker',
        url: origin,
        logo: `${origin}/images/geobooker-logo.png`,
        sameAs: [
          'https://www.facebook.com/Geobooker',
          'https://www.instagram.com/geobookermx',
          'https://www.linkedin.com/company/geobooker',
          'https://www.tiktok.com/@geobookermx'
        ]
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: origin,
        name: 'GeoBooker',
        publisher: { '@id': `${origin}/#organization` },
        inLanguage: langAttr
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'GeoBooker', item: `${origin}/` },
          ...(meta.cleanPath !== '/'
            ? [{ '@type': 'ListItem', position: 2, name: meta.h1 || meta.title, item: canonicalUrl }]
            : [])
        ]
      }
    ]
  });

  const injectedTags = [
    meta.noindex ? '<meta name="robots" content="noindex, nofollow" />' : '<meta name="robots" content="index, follow" />',
    `<meta name="description" content="${escapeAttr(meta.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="GeoBooker" />`,
    `<meta property="og:title" content="${escapeAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(meta.description)}" />`,
    `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeAttr(ogImage)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="GeoBooker y DeliApp by GeoBooker" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(ogImage)}" />`,
    !meta.noindex ? `<script type="application/ld+json">${orgJsonLd}</script>` : ''
  ]
    .filter(Boolean)
    .join('\n  ');

  html = html.replace('</head>', `  ${injectedTags}\n</head>`);

  const headers = new Headers(response.headers);
  headers.delete('content-length');
  if (meta.noindex) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return new Response(html, { status: response.status, headers });
}

export const config = {
  path: '/*'
};
