import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
const read = p => readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const migration = read('supabase/migrations/20261227022415_own_advertising.sql');
const panel = read('src/components/admin/HouseAdsPanel.jsx');
const slot = read('src/components/ads/HouseAdSlot.jsx');
const home = read('src/pages/HomePage.jsx');
const svc = read('src/services/houseAdsService.js');
test('own ads do not enter commercial tables or payment flows', () => {
  assert.match(migration,/CREATE TABLE public.house_ad_campaigns/);
  assert.doesNotMatch(migration,/(INSERT INTO|UPDATE) public.ad_campaigns/i);
  assert.match(panel,/\.from\('house_ad_campaigns'\)/);
    assert.doesNotMatch(panel,/stripe|payment_status|\.from\('ad_campaigns'\)/i);
  assert.match(panel,/status:form.id && form.status !== 'draft' \? 'paused' : 'draft'/);
});
test('public placements and commercial priority are narrowly bounded', () => {
  assert.match(migration,/s.name IN \('max_espacio','tarjeta_patrocinada'\)/);
  assert.match(migration,/c.payment_status='paid'/);
  assert.match(migration,/NOT EXISTS/);
  assert.match(migration,/CURRENT_DATE BETWEEN h.start_date AND h.end_date/);
  assert.match(home,/!isNativeApp && !showLegacyAdFormats/);
  assert.match(home,/allowHouse=\{!isNativeApp\}/);
});
test('measurement separated and based on visible impression', () => {
  assert.match(migration,/PRIMARY KEY\(campaign_id,event_type,visit_token\)/);
  assert.match(migration,/ON CONFLICT DO NOTHING/);
  assert.match(slot,/IntersectionObserver/);
  assert.match(slot,/recordHouseAdEvent/);
  assert.doesNotMatch(slot,/trackClick|record_ad_impression|record_ad_click/);
  assert.match(svc,/https:/);
});
