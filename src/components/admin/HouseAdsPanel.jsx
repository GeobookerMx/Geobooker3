import React, { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { supabase } from '../../lib/supabase';
import { HOUSE_BRANDS, HOUSE_SPACES, houseImageUrl, safeHouseUrl, uploadHouseImage } from '../../services/houseAdsService';

const localDay = (offset = 0) => {
  const date = new Date(); date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
};
const blank = () => ({
  advertiser_name: 'LovIA', ...HOUSE_BRANDS.LovIA, ad_space_id: '', description: HOUSE_BRANDS.LovIA.description,
  start_date: localDay(), end_date: localDay(30), target_country: '', campaign_kind: 'house',
  desktop_path: '', mobile_path: null, status: 'draft',
});
const fieldClass = 'w-full border border-gray-300 rounded-lg p-2 text-sm';
const labelClass = 'block text-sm font-semibold text-slate-700 space-y-1';
const states = {draft: 'Borrador', active: 'Activa', paused: 'Pausada'};
function useImagePreview(file) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file) { setUrl(null); return; }
    const objectUrl = URL.createObjectURL(file); setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url;
}

export default function HouseAdsPanel({ adSpaces }) {
  const spaces = adSpaces.filter(s => s.is_active && Object.hasOwn(HOUSE_SPACES,s.name));
  const [rows,setRows] = useState([]);
  const [metrics,setMetrics] = useState({});
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [form,setForm] = useState(null);
  const [desktop,setDesktop] = useState(null);
  const [mobile,setMobile] = useState(null);
  const desktopPreview = useImagePreview(desktop);
  const mobilePreview = useImagePreview(mobile);

  const refresh = async () => {
    setLoading(true); setError('');
    try {
      const [campaigns,stats] = await Promise.all([
        supabase.from('house_ad_campaigns').select('*').order('created_at',{ascending:false}),
        supabase.from('house_ad_metrics_v1').select('campaign_id,impressions,clicks')
      ]);
      if (campaigns.error) throw campaigns.error;
      if (stats.error) throw stats.error;
      setRows(campaigns.data || []);
      setMetrics(Object.fromEntries((stats.data || []).map(m => [m.campaign_id,m])));
    } catch (e) { setError(e.message || 'El módulo no está disponible.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void refresh(); }, []);
  const change = (key,value) => setForm(old => ({...old,[key]:value}));
  const open = (row) => { setDesktop(null); setMobile(null); setForm(row ? {...row} : {...blank(),ad_space_id:spaces[0]?.id || ''}); };
  const close = () => {setForm(null);setDesktop(null);setMobile(null);};
  const save = async event => {
    event.preventDefault();
    const url = safeHouseUrl(form.cta_url);
    if (!url) return toast.error('El destino debe ser una URL HTTPS válida.');
    if (!spaces.some(s => s.id === form.ad_space_id)) return toast.error('Selecciona un espacio disponible.');
    if (!form.advertiser_name.trim() || !form.title.trim() || !form.cta_text.trim() || (!desktop && !form.desktop_path)) return toast.error('Completa marca, título, CTA e imagen.');
    if (form.end_date < form.start_date) return toast.error('La fecha final debe ser posterior o igual a la inicial.');
    setBusy(true);
    try {
      let desktopPath = form.desktop_path, mobilePath = form.mobile_path;
      if (desktop) { desktopPath = await uploadHouseImage(desktop); }
      if (mobile) { mobilePath = await uploadHouseImage(mobile); }
      const values = {
        advertiser_name:form.advertiser_name.trim(), title:form.title.trim(), description:form.description.trim(),
        cta_text:form.cta_text.trim(), cta_url:url, ad_space_id:form.ad_space_id,
        start_date:form.start_date,end_date:form.end_date,target_country:(form.target_country || '').trim().toUpperCase() || null,
        campaign_kind:form.campaign_kind,desktop_path:desktopPath,mobile_path:mobilePath || null,
        status:form.id && form.status !== 'draft' ? 'paused' : 'draft',
      };
      const query = form.id
        ? supabase.from('house_ad_campaigns').update(values).eq('id',form.id)
        : supabase.from('house_ad_campaigns').insert(values);
      const { data, error: saveError } = await query.select('id').single();
      if (saveError || !data) throw saveError || new Error('No se guardó la campaña.');
      toast.success('Guardado sin cobro. Revisa la vista previa antes de activar.');
      close(); await refresh();
    } catch (e) {
      // If response was uncertain, preserve uploads; never remove a referenced creative.
      toast.error(e.message || 'No se pudo guardar. Comprueba si apareció antes de reintentar.');
    } finally { setBusy(false); }
  };
  const setStatus = async (row,status) => {
    setBusy(true);
    try {
      if (status === 'active' && (!spaces.some(s => s.id === row.ad_space_id) || row.end_date < localDay())) throw new Error('Verifica espacio y fechas antes de activar.');
      const { data,error: updateError } = await supabase.from('house_ad_campaigns').update({status}).eq('id',row.id).select('id').single();
      if (updateError || !data) throw updateError || new Error('No se actualizó la campaña.');
      toast.success(status === 'active' ? 'Activada; se mostrará cuando el espacio esté disponible.' : 'Campaña pausada.');
      await refresh();
    } catch(e) { toast.error(e.message || 'No se pudo actualizar.'); }
    finally {setBusy(false);}
  };
  const selectedSpace = spaces.find(s => s.id === form?.ad_space_id);

  return <section className="space-y-5">
    <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-bold text-slate-900">Publicidad propia y ejemplos</h2>
      <p className="text-sm text-slate-700">Promociona LovIA, Geobooker, DeliApp o una marca autorizada. Sin cobros, contratos ni ingresos ficticios. El anuncio cede el espacio a toda campaña comercial pagada vigente. Disponible inicialmente en web móvil y escritorio.</p></div>
      <button type="button" disabled={busy || loading || !!error || !spaces.length} onClick={() => open()} className="bg-indigo-700 text-white rounded-lg px-4 py-2 font-bold disabled:opacity-50">Nueva publicidad propia / demo</button>
    </div>
    {error && <div role="alert" className="rounded-lg bg-red-50 text-red-800 p-3">{error} <button type="button" onClick={refresh} className="underline">Reintentar</button></div>}
    {form && <form onSubmit={save} className="rounded-xl border bg-white p-4 space-y-4">
      <h3 className="font-bold text-lg">{form.id ? 'Editar campaña' : 'Crear borrador'}</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className={labelClass}>Marca
          <input className={fieldClass} required maxLength={80} value={form.advertiser_name} onChange={e => change('advertiser_name',e.target.value)} list="house-brands" />
          <datalist id="house-brands">{Object.keys(HOUSE_BRANDS).map(b=><option key={b} value={b}/>)}</datalist>
        </label>
        <label className={labelClass}>Usar plantilla
          <select className={fieldClass} value="" onChange={e=>{const p=HOUSE_BRANDS[e.target.value];if(p)setForm(old=>({...old,...p,advertiser_name:e.target.value}));}}><option value="">Seleccionar</option>{Object.keys(HOUSE_BRANDS).map(b=><option key={b}>{b}</option>)}</select>
        </label>
        <label className={labelClass}>Tipo
          <select className={fieldClass} value={form.campaign_kind} onChange={e=>change('campaign_kind',e.target.value)}><option value="house">Publicidad propia</option><option value="demo">Ejemplo publicitario</option></select>
        </label>
        <label className={labelClass}>Espacio
          <select required className={fieldClass} value={form.ad_space_id} onChange={e=>change('ad_space_id',e.target.value)}><option value="">Seleccionar</option>{spaces.map(s=><option key={s.id} value={s.id}>{HOUSE_SPACES[s.name].label}</option>)}</select>
        </label>
        <label className={labelClass}>Inicio<input required type="date" className={fieldClass} value={form.start_date} onChange={e=>change('start_date',e.target.value)}/></label>
        <label className={labelClass}>Fin<input required type="date" min={form.start_date} className={fieldClass} value={form.end_date} onChange={e=>change('end_date',e.target.value)}/></label>
        <label className={labelClass}>País (ISO, vacío = global)<input className={fieldClass} maxLength={2} pattern="[A-Za-z]{2}" value={form.target_country || ''} onChange={e=>change('target_country',e.target.value.toUpperCase())} placeholder="MX"/></label>
        <label className={labelClass}>Título<input required maxLength={120} className={fieldClass} value={form.title} onChange={e=>change('title',e.target.value)}/></label>
        <label className={labelClass}>Texto breve<textarea maxLength={240} className={fieldClass} value={form.description} onChange={e=>change('description',e.target.value)}/></label>
        <label className={labelClass}>Botón<input required maxLength={40} className={fieldClass} value={form.cta_text} onChange={e=>change('cta_text',e.target.value)}/></label>
        <label className={labelClass}>Enlace HTTPS<input required type="url" maxLength={1024} className={fieldClass} value={form.cta_url} onChange={e=>change('cta_url',e.target.value)}/></label>
        <label className={labelClass}>Imagen escritorio {selectedSpace && '('+HOUSE_SPACES[selectedSpace.name].desktop+')'}
          <input type="file" accept="image/jpeg,image/png,image/webp" className={fieldClass} onChange={e=>setDesktop(e.target.files[0] || null)}/>
        </label>
        <label className={labelClass}>Imagen móvil opcional {selectedSpace && '('+HOUSE_SPACES[selectedSpace.name].mobile+')'}
          <input type="file" accept="image/jpeg,image/png,image/webp" className={fieldClass} onChange={e=>setMobile(e.target.files[0] || null)}/>
        </label>
      </div>
      <div className="flex flex-wrap gap-4">
        {[['Escritorio',desktopPreview || houseImageUrl(form.desktop_path)],['Móvil',mobilePreview || houseImageUrl(form.mobile_path) || desktopPreview || houseImageUrl(form.desktop_path)]].map(([label,url])=>url && <div key={label} className="space-y-1"><p className="text-xs text-slate-500">{label} · Vista previa</p><img className="max-w-full max-h-44 object-contain rounded border" src={url} alt={form.title}/></div>)}
      </div>
      <p className="text-xs text-slate-500">JPG, PNG o WebP, hasta 10 MB. Las imágenes publicitarias se almacenan en una ubicación de medios pública. Guardar una campaña activa la pausa hasta que vuelvas a activarla.</p>
      <div className="flex gap-2"><button disabled={busy} className="bg-indigo-700 text-white px-4 py-2 rounded-lg font-bold disabled:opacity-50">{busy?'Guardando…':'Guardar sin cobrar'}</button><button type="button" disabled={busy} onClick={close} className="px-4 py-2 border rounded-lg">Cerrar</button></div>
    </form>}
    {loading ? <p>Consultando campañas…</p> : !rows.length ? <p className="text-slate-600">Todavía no hay campañas propias. Empieza con LovIA.</p> :
      <div className="grid md:grid-cols-2 gap-4">{rows.map(row=>{
        const space=adSpaces.find(s=>s.id===row.ad_space_id);
        const m=metrics[row.id];
        return <article key={row.id} className="rounded-xl border bg-white p-4 space-y-3">
          <div className="flex justify-between gap-2"><strong>{row.advertiser_name} · {states[row.status]}</strong><span className="text-xs text-slate-500">{row.campaign_kind==='demo'?'Ejemplo':'Propia'}</span></div>
          <img src={houseImageUrl(row.desktop_path)} alt={row.title} className="w-full max-h-36 object-contain rounded"/>
          <div><h3 className="font-bold">{row.title}</h3><p className="text-xs text-slate-600">{space?.display_name || 'Espacio no disponible'} · {row.target_country || 'Global'} · {row.start_date} a {row.end_date}</p></div>
          <p className="text-sm text-slate-600">Impresiones internas: {m?.impressions || 0} · Clics internos: {m?.clicks || 0} · Ingresos: $0</p>
          <div className="flex gap-2"><button disabled={busy} type="button" onClick={()=>open(row)} className="border px-3 py-1 rounded">Editar / vista previa</button><button disabled={busy} type="button" onClick={()=>setStatus(row,row.status==='active'?'paused':'active')} className="bg-indigo-700 text-white px-3 py-1 rounded">{row.status==='active'?'Pausar':'Activar'}</button></div>
          {row.status==='active' && <p className="text-xs text-slate-500">Sujeta a fechas, país y disponibilidad comercial; activa no significa impresión confirmada.</p>}
        </article>;
      })}</div>}
    <p className="text-xs text-slate-500">Medición interna por sesión de navegador, no usuarios únicos, instalaciones ni ventas verificadas.</p>
  </section>;
}
