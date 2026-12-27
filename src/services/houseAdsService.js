import { supabase } from '../lib/supabase';

export const HOUSE_SPACES = Object.freeze({
  max_espacio: { label: 'Banner principal · Máximo espacio', desktop: '970 × 250', mobile: '320 × 100' },
  tarjeta_patrocinada: { label: 'Tarjeta patrocinada · Resultados', desktop: 'Responsive', mobile: 'Responsive' },
});
export const HOUSE_BRANDS = Object.freeze({
  LovIA: { title: 'Conoce LovIA (18+)', description: 'Explora una forma diferente de crear conexiones. Solo mayores de 18 años.', cta_url: 'https://lovia.com.mx/', cta_text: 'Conocer LovIA' },
  Geobooker: { title: 'Descubre Geobooker', description: 'Encuentra negocios cerca de ti.', cta_url: 'https://geobooker.com.mx/', cta_text: 'Explorar' },
  DeliApp: { title: 'Descubre DeliApp', description: 'Delivery by Geobooker.', cta_url: 'https://geobooker.com.mx/deliapp', cta_text: 'Conocer DeliApp' },
});

export function safeHouseUrl(value) {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && !/\s/.test(value.trim()) ? url.href : null;
  } catch { return null; }
}
export function houseImageUrl(path) {
  if (!/^[0-9a-f-]{36}\/house-ads\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path || '')) return null;
  return supabase.storage.from('ad-creatives').getPublicUrl(path).data.publicUrl;
}
export async function uploadHouseImage(file) {
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file?.type];
  if (!extension || !file.size || file.size > 10 * 1024 * 1024) throw new Error('Sube una imagen JPG, PNG o WebP de máximo 10 MB.');
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new Error('Inicia sesión de administrador nuevamente.');
  const path = user.id + '/house-ads/' + crypto.randomUUID() + '.' + extension;
  const { error } = await supabase.storage.from('ad-creatives').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}
export async function getHouseAds(spaceName, country) {
  if (!Object.hasOwn(HOUSE_SPACES, spaceName)) return [];
  const { data, error } = await supabase.rpc('get_house_ads_v1', { p_space_name: spaceName, p_country: country || null });
  if (error) throw error;
  return (data || []).filter(ad => safeHouseUrl(ad.cta_url) && houseImageUrl(ad.desktop_path));
}
let tabVisitToken;
function getVisitToken() {
  if (tabVisitToken) return tabVisitToken;
  try {
    tabVisitToken = sessionStorage.getItem('geobooker.house_ads.visit.v1') || crypto.randomUUID();
    sessionStorage.setItem('geobooker.house_ads.visit.v1', tabVisitToken);
  } catch { tabVisitToken = crypto.randomUUID(); }
  return tabVisitToken;
}
export async function recordHouseAdEvent(adId, spaceName, country, type) {
  try {
    await supabase.rpc('record_house_ad_event_v1', { p_campaign_id: adId, p_space_name: spaceName, p_country: country || null, p_event_type: type, p_visit_token: getVisitToken() });
  } catch { /* Non-commercial measurement must never block navigation. */ }
}
