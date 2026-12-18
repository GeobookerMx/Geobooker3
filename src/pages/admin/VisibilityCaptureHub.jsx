import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { BarChart3, Globe, RefreshCw, Search, ShieldCheck, Store, TrendingUp } from 'lucide-react';

export default function VisibilityCaptureHub() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    businessesTotal: 0,
    businesses28d: 0,
    profilesTotal: 0,
    profiles28d: 0,
    deliMerchantsApproved: 0,
    deliCouriersApproved: 0,
    deliOrdersCompleted: 0,
    deliOrders28d: 0
  });

  const loadMetrics = async () => {
    setLoading(true);
    const since28d = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString();
    try {
      const [
        bizAll,
        biz28,
        profAll,
        prof28,
        merchApproved,
        courApproved,
        ordersDone,
        orders28
      ] = await Promise.all([
        supabase.from('businesses').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
        supabase.from('businesses').select('id', { count: 'exact', head: true }).eq('status', 'approved').gte('created_at', since28d),
        supabase.from('user_profiles').select('id', { count: 'exact', head: true }),
        supabase.from('user_profiles').select('id', { count: 'exact', head: true }).gte('created_at', since28d),
        supabase.from('deliapp_merchants').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
        supabase.from('deliapp_couriers').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
        supabase.from('deliapp_orders').select('id', { count: 'exact', head: true }).eq('status', 'delivered'),
        supabase.from('deliapp_orders').select('id', { count: 'exact', head: true }).eq('status', 'delivered').gte('created_at', since28d)
      ]);

      setStats({
        businessesTotal: bizAll.count || 0,
        businesses28d: biz28.count || 0,
        profilesTotal: profAll.count || 0,
        profiles28d: prof28.count || 0,
        deliMerchantsApproved: merchApproved.count || 0,
        deliCouriersApproved: courApproved.count || 0,
        deliOrdersCompleted: ordersDone.count || 0,
        deliOrders28d: orders28.count || 0
      });
    } catch {
      // Keep zeroed defaults if any table isn't migrated yet
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetrics();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-900">
            <ShieldCheck className="h-3.5 w-3.5" /> SECCIÓN PRIVADA ADMIN
          </span>
          <h1 className="mt-2 text-2xl font-bold text-gray-900">Visibilidad y captación</h1>
          <p className="text-sm text-gray-600">
            Separación de GeoBooker y DeliApp, cuentas confirmadas vs. visitantes y comparativa de últimos 28 días.
          </p>
        </div>
        <button
          type="button"
          onClick={loadMetrics}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-indigo-700">
            <Globe className="h-5 w-5" />
            <h2 className="text-lg font-bold">GeoBooker · Descubrimiento y Fichas</h2>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-gray-500">Fichas públicas aprobadas</p>
              <p className="text-2xl font-bold text-gray-900">{stats.businessesTotal}</p>
              <p className="text-xs text-emerald-700">+{stats.businesses28d} últimos 28d</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-gray-500">Cuentas confirmadas (perfiles)</p>
              <p className="text-2xl font-bold text-gray-900">{stats.profilesTotal}</p>
              <p className="text-xs text-emerald-700">+{stats.profiles28d} últimos 28d</p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-amber-200 bg-amber-50/40 p-5 shadow-sm">
          <div className="flex items-center gap-2 text-rose-700">
            <Store className="h-5 w-5" />
            <h2 className="text-lg font-bold">DeliApp by GeoBooker · Conversión Real</h2>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-lg bg-white p-3">
              <p className="text-xs text-gray-500">Sucursales activas</p>
              <p className="text-2xl font-bold text-gray-900">{stats.deliMerchantsApproved}</p>
            </div>
            <div className="rounded-lg bg-white p-3">
              <p className="text-xs text-gray-500">Repartidores aprobados</p>
              <p className="text-2xl font-bold text-gray-900">{stats.deliCouriersApproved}</p>
            </div>
            <div className="rounded-lg bg-white p-3">
              <p className="text-xs text-gray-500">Pedidos entregados</p>
              <p className="text-2xl font-bold text-emerald-700">{stats.deliOrdersCompleted}</p>
              <p className="text-xs text-gray-500">+{stats.deliOrders28d} últimos 28d</p>
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-gray-800">
          <Search className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-bold">Canales, buscadores y motores de respuesta (AEO)</h2>
        </div>
        <p className="mt-1 text-sm text-gray-600">
          Separa consultas de marca (GeoBooker / DeliApp) de búsquedas sin marca (comida local, negocios cerca, reparto).
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-gray-50 text-xs uppercase text-gray-600">
              <tr>
                <th className="px-3 py-2">Superficie / Fuente</th>
                <th className="px-3 py-2">Rol en embudo</th>
                <th className="px-3 py-2">Estado técnico</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              <tr>
                <td className="px-3 py-2 font-medium">Google Search Console &amp; Sitemap XML</td>
                <td className="px-3 py-2">Impresiones, clics, CTR sin marca y marca</td>
                <td className="px-3 py-2 text-emerald-700 font-semibold">Sitemap actualizado con DeliApp y lastmod real</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium">Bing Webmaster Tools &amp; IndexNow</td>
                <td className="px-3 py-2">Notificación de altas y cambios públicos</td>
                <td className="px-3 py-2 text-amber-700 font-semibold">Endpoint listo en modo prueba (INDEXNOW_ENABLED=false)</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium">Motores de respuesta (ChatGPT / Bing AI / Perplexity)</td>
                <td className="px-3 py-2">Referencias identificables y citas en llms.txt + JSON-LD</td>
                <td className="px-3 py-2 text-emerald-700 font-semibold">Edge SEO + JSON-LD + llms.txt listos</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium">Referencias de comercios (UTM + QR)</td>
                <td className="px-3 py-2">Visitas a ficha, apertura de menú y pedidos</td>
                <td className="px-3 py-2 text-emerald-700 font-semibold">Kit Compartir negocio/menú integrado en consola</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
