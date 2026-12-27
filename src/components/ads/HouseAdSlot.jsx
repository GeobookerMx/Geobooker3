import React, { useEffect, useRef, useState } from 'react';
import { getHouseAds, houseImageUrl, recordHouseAdEvent, safeHouseUrl } from '../../services/houseAdsService';
import { getStoredUserCountryCode } from '../../services/adService';

/** Web-only fallback. This component never uses the commercial tracking RPCs. */
export default function HouseAdSlot({ spaceName, fallback = null }) {
  const [ads, setAds] = useState([]);
  const [index, setIndex] = useState(0);
  const [country, setCountry] = useState(null);
  const visibleRef = useRef(null);
  useEffect(() => {
    let alive = true;
    let pending = false;
    const refresh = async () => {
      if (pending) return;
      pending = true;
      const location = getStoredUserCountryCode();
      try {
        const next = await getHouseAds(spaceName, location);
        if (alive) { setCountry(location); setAds(next); setIndex(0); }
      } catch { if (alive) setAds([]); }
      finally { pending = false; }
    };
    refresh();
    const timer = setInterval(refresh, 60_000);
    return () => { alive = false; clearInterval(timer); };
  }, [spaceName]);
  useEffect(() => {
    if (ads.length < 2) return;
    const timer = setInterval(() => setIndex(i => (i + 1) % ads.length), 10000);
    return () => clearInterval(timer);
  }, [ads.length]);
  const ad = ads[index] || ads[0];
  useEffect(() => {
    if (!ad || !visibleRef.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5)) {
        void recordHouseAdEvent(ad.id, spaceName, country, 'impression');
        observer.disconnect();
      }
    }, { threshold: 0.5 });
    observer.observe(visibleRef.current);
    return () => observer.disconnect();
  }, [ad, spaceName, country]);
  if (!ad) return fallback;
  const href = safeHouseUrl(ad.cta_url);
  if (!href) return fallback;
  const banner = spaceName === 'max_espacio';
  return (
    <aside ref={visibleRef} className="max-w-[970px] mx-auto rounded-xl border border-slate-200 overflow-hidden bg-white shadow-sm" aria-label="Publicidad propia">
      <a href={href} target="_blank" rel="noopener noreferrer sponsored" onClick={() => { void recordHouseAdEvent(ad.id, spaceName, country, 'click'); }} className={banner ? 'block' : 'flex gap-3 items-center p-3'}>
        <picture className={banner ? 'block' : 'w-24 shrink-0'}>
          {ad.mobile_path && <source media="(max-width: 767px)" srcSet={houseImageUrl(ad.mobile_path)} />}
          <img src={houseImageUrl(ad.desktop_path)} alt={ad.title} className={banner ? 'w-full h-auto object-contain' : 'w-24 h-24 object-contain rounded-lg'} loading="lazy" />
        </picture>
        <div className={banner ? 'flex gap-2 items-center justify-between px-3 py-2' : 'min-w-0 flex-1'}>
          <div>
            <span className="text-xs font-semibold text-slate-500">{ad.campaign_kind === 'demo' ? 'Ejemplo publicitario' : 'Publicidad propia'} · {ad.advertiser_name}</span>
            <h3 className="text-sm font-bold text-slate-900">{ad.title}</h3>
            {!banner && ad.description && <p className="text-xs text-slate-600">{ad.description}</p>}
          </div>
          <span className="text-sm font-semibold text-blue-700">{ad.cta_text} ↗</span>
        </div>
      </a>
    </aside>
  );
}
