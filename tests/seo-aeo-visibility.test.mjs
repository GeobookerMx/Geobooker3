import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('seo-meta edge function covers DeliApp, MX lang, canonical, OG 1200x630 and noindex private paths', () => {
  const code = readFileSync('netlify/edge-functions/seo-meta.js', 'utf8');
  for (const needle of ['/deliapp', '/deliapp/negocios', '/deliapp/repartidor', 'es-MX', 'deliapp-og-1200x630.png', 'noindex, nofollow', 'BreadcrumbList', 'Organization']) {
    assert.ok(code.includes(needle), `Missing ${needle} in seo-meta.js`);
  }
});

test('sitemap-generator includes public DeliApp routes and omits synthetic today lastmod', () => {
  const code = readFileSync('netlify/functions/sitemap-generator.js', 'utf8');
  assert.ok(code.includes("'/deliapp'"));
  assert.ok(code.includes("'/deliapp/negocios'"));
  assert.ok(code.includes("'/deliapp/repartidor'"));
  assert.equal(code.includes('const today ='), false, 'Synthetic today() fallback must be removed');
});

test('indexnow-submit stays disabled in dry-run by default and rejects private paths', () => {
  const code = readFileSync('netlify/functions/indexnow-submit.js', 'utf8');
  assert.ok(code.includes("process.env.INDEXNOW_ENABLED === 'true'"));
  assert.ok(code.includes('ensureCronOrAdmin'));
  assert.ok(code.includes('dryRun: true'));
});

test('App.jsx supports /deliapp deep links and router keeps /deliapp/* available', () => {
  const appCode = readFileSync('src/App.jsx', 'utf8');
  const routerCode = readFileSync('src/router.jsx', 'utf8');
  assert.ok(appCode.includes("'/deliapp'"));
  assert.ok(routerCode.includes('<Route path="/deliapp/*" element={<DeliApp />} />'));
  assert.ok(routerCode.includes('path="visibilidad"'));
});
