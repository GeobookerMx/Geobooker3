import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Crown, MapPin, Megaphone, Globe2, Store, ArrowRight, ShieldCheck } from 'lucide-react';
import SEO from '../SEO';
import { IS_IOS_NATIVE } from '../../utils/iosStore';
import { GEOGRAPHIC_CATALOG, formatCommercialMxn, quoteMxVat, discountMinor, FOUNDER_LAUNCH_DISCOUNT_PCT } from '../../config/commercial2027';

const copy = {
 es: {
   heading: 'Tu negocio, en la ciudad correcta',
   sub: 'Elige dónde quieres ser visto. La ubicación de tus clientes, no el país de tu empresa, define la cobertura.',
   tag: 'Próximas soluciones de visibilidad · 2027',
   rule: 'Vista previa de tarifas 2027; las ofertas de pago todavía no están habilitadas. Los anuncios requieren disponibilidad, revisión y audiencia comprobada. No se venden espacios sin inventario verificado.',
   promo: 'Registro de negocios gratis. Premium gratis hasta el 4 de abril de 2027, sin cargo automático.',
   cards: [
     ['Premium Negocio','Prioridad por ciudad y categoría, ficha, galería, cupones y estadísticas.','Consultar Premium'],
     ['Destacado Ciudad','Presencia rotativa, máximo cinco anunciantes por ciudad y periodo; impresiones y clics medidos.','Consultar disponibilidad'],
     ['Sponsor de Ciudad','Una marca por ciudad y periodo, únicamente en mercados con audiencia comprobada.','Solicitar disponibilidad'],
     ['Paquete Geográfico','Varias ciudades, una región o evento con cotización por periodo y mercado.','Solicitar cotización'],
     ['Anual Fundador','Premium durante un año y Plan C DeliApp cubierto por la anualidad; sujeto a condiciones y cupo del lanzamiento.','Consultar condiciones']
   ],
   from:'Desde', tax:'+ IVA 16%', total:'Total', month:'/mes', year:'/año', cityMonth:'/ciudad/mes', taxForeign:'Impuestos según jurisdicción; cotización asistida.',
   adsTitle:'¿También quieres Google Ads?', adsBody:'Servicio previsto, no habilitado. Cotización asistida local, nacional o global dentro de Paquete Geográfico. El presupuesto de medios y la gestión se presentan por separado; sin cargos automáticos ni garantía de resultados.',
   founderOffer:'60% de descuento · primeros 1,000 negocios reales verificados durante 2027',founderBase:'Precio base anual',
   adsCta:'Consultar campañas', terms:'Cada anuncio se revisará antes de publicarse; se informará alcance, periodo, precio total y disponibilidad.'
 },
 en: {
   heading:'Your business, in the right city',
   sub:'Choose where you want to be seen. Your customers’ location, not your company’s country, determines coverage.',
   tag:'Upcoming visibility solutions · 2027',
   rule:'2027 price preview. Paid offers are not enabled yet. Ads require verified audience, availability and review. Inventory is not sold where it is not verified.',
   promo:'Free business registration. Free Premium through April 4, 2027, with no automatic charge.',
   cards:[
     ['Business Premium','Priority by city and category, profile, gallery, coupons and insights.','Explore Premium'],
     ['City Featured','Rotating placement, maximum five advertisers per city and period; measured impressions and clicks.','Check availability'],
     ['City Sponsor','One brand per city and period, only in markets with verified audiences.','Check availability'],
     ['Geographic package','Multiple cities, a region or event quoted by period and market.','Request a quote'],
     ['Annual Founder','One year of Premium and DeliApp Plan C covered by the annual fee; subject to launch terms and capacity.','Review terms']
   ], from:'From',tax:'+ VAT 16%',total:'Total',month:'/month',year:'/year',cityMonth:'/city/month',taxForeign:'Tax depends on jurisdiction; assisted quote.',
   adsTitle:'Interested in Google Ads?',adsBody:'Planned service, not enabled. Assisted local, national or global quote within Geographic package. Media budget and management are separate; no automatic charges or guaranteed outcomes.',
   founderOffer:'60% off · first 1,000 verified real businesses in 2027',founderBase:'Annual base price',
   adsCta:'Request campaign details',terms:'Every advertisement is reviewed before publication; coverage, period, total price and inventory are confirmed first.'
 }
};
const icons=[Crown,MapPin,Megaphone,Globe2,Store];

export default function CommercialCatalog2027(){
 const {i18n}=useTranslation();
 const c=copy[(i18n.resolvedLanguage||i18n.language||'es').startsWith('en')?'en':'es'];
 if(IS_IOS_NATIVE) return <Navigate to="/" replace/>;
 return <div className="min-h-screen bg-slate-50">
   <SEO title="GeoBooker | Publicidad por geografía" description={c.sub}/>
   <header className="bg-slate-900 text-white py-12 px-6">
     <div className="max-w-6xl mx-auto">
       <span className="rounded-full bg-emerald-400/20 text-emerald-200 px-3 py-1 text-sm font-semibold">{c.tag}</span>
       <h1 className="mt-5 text-3xl sm:text-5xl font-black">{c.heading}</h1>
       <p className="mt-3 text-lg max-w-2xl text-slate-200">{c.sub}</p>
       <p className="mt-5 inline-flex rounded-xl bg-white/10 p-3 text-sm font-semibold">{c.promo}</p>
     </div>
   </header>
   <main className="max-w-6xl mx-auto px-5 py-8">
     <p className="rounded-xl bg-amber-50 border border-amber-200 text-amber-900 p-4 mb-6 flex gap-2"><ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true"/>{c.rule}</p>
     <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
       {GEOGRAPHIC_CATALOG.map((p,i)=>{
        const Icon=icons[i], [name,description,cta]=c.cards[i];
        const from=['city_featured','city_sponsor','geographic'].includes(p.code);
        const period=p.period==='year'?c.year:p.period==='city-month'?c.cityMonth:c.month;
        const founder=p.code==='founder';
        const chargeBase=founder?discountMinor(p.baseMinor,FOUNDER_LAUNCH_DISCOUNT_PCT):p.baseMinor;
        const vat=p.currency==='MXN'?quoteMxVat(chargeBase):null;
        const price=p.currency==='MXN'?formatCommercialMxn(chargeBase):new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(p.baseMinor/100);
        return <article key={p.code} data-product={p.code} className="flex flex-col rounded-2xl bg-white border border-slate-200 p-6 shadow-sm motion-safe:transition motion-safe:hover:-translate-y-1">
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700"><Icon aria-hidden="true"/></span>
          <h2 className="mt-4 font-bold text-xl text-slate-900">{name}</h2>
          <p className="mt-2 text-slate-600 text-sm grow">{description}</p>
          {founder&&<p className="mt-4 font-bold text-emerald-800 text-sm">{c.founderOffer}</p>}
          {founder&&<p className="text-xs text-slate-600">{c.founderBase}: {formatCommercialMxn(p.baseMinor)} MXN + IVA</p>}
          <div className="mt-5 font-black text-2xl text-slate-900">{from?c.from+' ':''}{price} {p.currency}<span className="text-sm font-normal">{period}</span></div>
          <p className="mt-1 text-xs text-slate-700">{vat?c.tax+' · '+c.total+' '+formatCommercialMxn(vat.totalMinor)+' MXN'+period:c.taxForeign}</p>
          <Link to={p.code==='premium'?'/premium':'/enterprise/contact'} className="mt-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 p-3 font-semibold text-center text-white flex items-center justify-center gap-2">{cta}<ArrowRight className="w-4 h-4" aria-hidden="true"/></Link>
        </article>
       })}
     </div>
     <section className="mt-8 p-6 rounded-2xl border bg-white"><h2 className="text-xl font-bold">{c.adsTitle}</h2><p className="mt-2 text-slate-700">{c.adsBody}</p><Link className="inline-block mt-3 font-bold text-emerald-800 underline" to="/enterprise/contact">{c.adsCta}</Link></section>
     <p className="mt-6 text-sm text-slate-600">{c.terms}</p>
   </main>
 </div>;
}
