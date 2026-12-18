const { ensureCronOrAdmin } = require('./_cron-auth');
const { getCorsHeaders, handlePreflight, rejectUnauthorizedOrigin } = require('./_cors');

const ALLOWED_HOSTS = new Set(['geobooker.com.mx', 'www.geobooker.com']);
const MAX_BATCH = 50;

function sanitizePublicUrls(urls = []) {
  const unique = new Set();
  for (const raw of urls) {
    try {
      const u = new URL(String(raw));
      if (u.protocol !== 'https:' || !ALLOWED_HOSTS.has(u.hostname.toLowerCase())) continue;
      if (/^\/(admin|dashboard|login|signup|auth|deliapp\/operaciones)/.test(u.pathname)) continue;
      u.search = '';
      u.hash = '';
      unique.add(u.toString());
      if (unique.size >= MAX_BATCH) break;
    } catch {
      // Ignore malformed URLs
    }
  }
  return Array.from(unique);
}

exports.handler = async (event) => {
  const preflight = handlePreflight(event);
  if (preflight) return preflight;
  const headers = getCorsHeaders(event, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  });
  const originError = rejectUnauthorizedOrigin(event);
  if (originError) return originError;

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'method_not_allowed' }) };
  }

  const authError = await ensureCronOrAdmin(event);
  if (authError) return authError;

  let body = {};
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'invalid_json' }) };
  }

  const urlList = sanitizePublicUrls(Array.isArray(body.urls) ? body.urls : []);
  if (urlList.length === 0) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'no_valid_public_urls' }) };
  }

  const enabled = process.env.INDEXNOW_ENABLED === 'true';
  const apiKey = process.env.INDEXNOW_KEY || '';
  const host = new URL(urlList[0]).hostname;

  // Disabled during staging / testing unless explicitly enabled with a valid key
  if (!enabled || !apiKey || body.dryRun !== false) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        ok: true,
        dryRun: true,
        reason: !enabled ? 'INDEXNOW_ENABLED_NOT_TRUE' : 'DRY_RUN_MODE',
        host,
        dedupedCount: urlList.length,
        urlList
      })
    };
  }

  const payload = {
    host,
    key: apiKey,
    keyLocation: `https://${host}/${apiKey}.txt`,
    urlList
  };

  let lastStatus = 0;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload)
      });
      lastStatus = res.status;
      if (res.ok || res.status === 202) {
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({ ok: true, dryRun: false, status: res.status, count: urlList.length })
        };
      }
      if (res.status >= 400 && res.status < 500 && res.status !== 429) break;
    } catch {
      // Retry once on transient network failure
    }
  }

  return {
    statusCode: 502,
    headers,
    body: JSON.stringify({ ok: false, status: lastStatus, count: urlList.length })
  };
};
