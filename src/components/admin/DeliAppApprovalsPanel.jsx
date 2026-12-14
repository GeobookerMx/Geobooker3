import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { toast } from 'react-hot-toast';
import { Bike, Check, Eye, FileSpreadsheet, FileText, PackageCheck, RotateCcw, Store, Ban, Wallet } from 'lucide-react';
import {
  adminSettleCashCustody,
  fetchAdminDeliAppOverview,
  fetchAdminLiveOrders,
  fetchMonthlyAccountingCut,
  getSignedDeliAppDocumentUrl
} from '../../services/deliappService';
import { buildMonthlyAccountingCsv, formatMXN } from '../../features/deliapp/economics';

const STATUS_BADGE = {
  draft: 'bg-gray-100 text-gray-700',
  pending_review: 'bg-amber-100 text-amber-800',
  changes_requested: 'bg-orange-100 text-orange-800',
  approved: 'bg-emerald-100 text-emerald-800',
  suspended: 'bg-red-100 text-red-800'
};

export default function DeliAppApprovalsPanel() {
  const [subjectType, setSubjectType] = useState('merchant');
  const [rows, setRows] = useState([]);
  const [docsBySubject, setDocsBySubject] = useState({});
  const [loading, setLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [notesById, setNotesById] = useState({});
  const [busyId, setBusyId] = useState(null);
  const now = new Date();
  const [cutYear, setCutYear] = useState(now.getFullYear());
  const [cutMonth, setCutMonth] = useState(now.getMonth() + 1);
  const [accountingData, setAccountingData] = useState({ schemaMissing: false, summary: null, thresholds: [] });
  const [overview, setOverview] = useState(null);
  const [liveOrders, setLiveOrders] = useState([]);

  const loadOverview = async () => {
    try {
      const res = await fetchAdminDeliAppOverview();
      if (res.phase3Ready) setOverview(res.overview);
    } catch {
      // Optional before Phase 3 migration is applied
    }
  };

  const loadExpedientes = async () => {
    setLoading(true);
    setSchemaMissing(false);
    try {
      await loadOverview();

      if (subjectType === 'orders') {
        const list = await fetchAdminLiveOrders();
        setLiveOrders(list);
        setRows([]);
        return;
      }

      if (subjectType === 'accounting') {
        const res = await fetchMonthlyAccountingCut(Number(cutYear), Number(cutMonth));
        setAccountingData(res);
        setSchemaMissing(res.schemaMissing);
        setRows([]);
        return;
      }

      const table = subjectType === 'merchant' ? 'deliapp_merchants' : 'deliapp_couriers';
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        if (error.code === '42P01' || `${error.message || ''}`.includes('does not exist')) {
          setSchemaMissing(true);
          setRows([]);
          return;
        }
        throw error;
      }

      const list = data || [];
      setRows(list);

      if (list.length > 0) {
        const { data: docs } = await supabase
          .from('deliapp_documents')
          .select('id, subject_id, doc_kind, original_filename, mime_type, byte_size, status')
          .eq('subject_type', subjectType)
          .in('subject_id', list.map((r) => r.id));

        const grouped = {};
        (docs || []).forEach((doc) => {
          grouped[doc.subject_id] = grouped[doc.subject_id] || [];
          grouped[doc.subject_id].push(doc);
        });
        setDocsBySubject(grouped);
      } else {
        setDocsBySubject({});
      }
    } catch (err) {
      toast.error('Error cargando expedientes DeliApp: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExpedientes();
  }, [subjectType, cutYear, cutMonth]);

  const handleDownloadAccountingCsv = () => {
    if (!accountingData.summary) return;
    const csv = buildMonthlyAccountingCsv(accountingData.summary);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `geobooker-deliapp-corte-contadora-${cutYear}-${String(cutMonth).padStart(2, '0')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenDoc = async (docId) => {
    try {
      const url = await getSignedDeliAppDocumentUrl(docId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleReview = async (subjectId, status) => {
    setBusyId(subjectId);
    try {
      const { error } = await supabase.rpc('admin_review_deliapp_subject', {
        p_subject_type: subjectType,
        p_subject_id: subjectId,
        p_status: status,
        p_review_notes: notesById[subjectId]?.trim() || null
      });
      if (error) throw error;
      toast.success(`Expediente actualizado a: ${status}`);
      await loadExpedientes();
    } catch (err) {
      toast.error('No se pudo actualizar: ' + err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleSettleCash = async (orderId, newStatus) => {
    setBusyId(orderId);
    try {
      await adminSettleCashCustody(orderId, newStatus, 'Confirmado desde Panel Admin DeliApp');
      toast.success(
        newStatus === 'settled_to_geobooker'
          ? 'Efectivo marcado como recibido por Geobooker.'
          : 'Efectivo marcado como compensado en corte semanal.'
      );
      await loadExpedientes();
    } catch (err) {
      toast.error('No se pudo conciliar efectivo: ' + err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-amber-300 bg-[#fbf9f1] p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-block rounded-full bg-[#f8df2d] px-3 py-0.5 text-xs font-extrabold uppercase tracking-wide text-[#1b1741]">
              DeliApp by Geobooker · Centro Operativo
            </span>
            <h2 className="mt-1 text-xl font-extrabold text-[#1b1741]">
              Expedientes, Pedidos en Vivo, Efectivo y Corte Contable Día 10
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/deliapp/lanzamiento"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-[#f8df2d] px-3.5 py-2 text-xs font-extrabold text-[#1b1741] hover:bg-amber-300"
            >
              Kit Comercial y Posts &rarr;
            </a>
            <a
              href="/deliapp/tarifas"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-[#5052b3] bg-white px-3.5 py-2 text-xs font-bold text-[#5052b3] hover:bg-indigo-50"
            >
              Abrir simulador de tarifas &rarr;
            </a>
          </div>
        </div>

        {overview && (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-xl border border-[#e5dfd2] bg-white p-3">
              <div className="text-xs font-semibold text-gray-500">Expedientes pendientes</div>
              <div className="mt-1 text-2xl font-extrabold text-[#b61949]">
                {(overview.pending_merchants || 0) + (overview.pending_couriers || 0)}
              </div>
              <div className="text-xs text-gray-500">
                {overview.pending_merchants || 0} rest. · {overview.pending_couriers || 0} rep.
              </div>
            </div>
            <div className="rounded-xl border border-[#e5dfd2] bg-white p-3">
              <div className="text-xs font-semibold text-gray-500">Activos aprobados</div>
              <div className="mt-1 text-2xl font-extrabold text-[#1b1741]">
                {(overview.approved_merchants || 0) + (overview.approved_couriers || 0)}
              </div>
              <div className="text-xs text-gray-500">
                {overview.approved_merchants || 0} rest. · {overview.approved_couriers || 0} rep.
              </div>
            </div>
            <div className="rounded-xl border border-[#e5dfd2] bg-white p-3">
              <div className="text-xs font-semibold text-gray-500">Pedidos en vivo / entregados</div>
              <div className="mt-1 text-2xl font-extrabold text-[#5052b3]">
                {overview.active_orders || 0} / {overview.delivered_orders || 0}
              </div>
              <div className="text-xs text-gray-500">Efectivo y SPEI</div>
            </div>
            <div className="rounded-xl border border-[#e5dfd2] bg-white p-3">
              <div className="text-xs font-semibold text-gray-500">Efectivo bajo custodia</div>
              <div className={`mt-1 text-2xl font-extrabold ${(overview.cash_held_by_couriers_cents || 0) > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                {formatMXN(overview.cash_held_by_couriers_cents)}
              </div>
              <div className="text-xs text-gray-500">Pendiente de conciliar</div>
            </div>
            <div className="rounded-xl border border-[#e5dfd2] bg-white p-3">
              <div className="text-xs font-semibold text-gray-500">Ingresos propios mes</div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-700">
                {formatMXN(overview.month_geobooker_revenue_cents)}
              </div>
              <div className="text-xs text-gray-500">Envío + 6% + Plan C</div>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubjectType('merchant')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-semibold transition ${
            subjectType === 'merchant' ? 'bg-indigo-700 text-white' : 'bg-white text-gray-700 border border-gray-200'
          }`}
        >
          <Store className="h-4 w-4" /> Restaurantes / Comercios
        </button>
        <button
          type="button"
          onClick={() => setSubjectType('courier')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-semibold transition ${
            subjectType === 'courier' ? 'bg-indigo-700 text-white' : 'bg-white text-gray-700 border border-gray-200'
          }`}
        >
          <Bike className="h-4 w-4" /> Repartidores
        </button>
        <button
          type="button"
          onClick={() => setSubjectType('orders')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-semibold transition ${
            subjectType === 'orders' ? 'bg-indigo-700 text-white' : 'bg-white text-gray-700 border border-gray-200'
          }`}
        >
          <PackageCheck className="h-4 w-4" /> Pedidos y Efectivo
        </button>
        <button
          type="button"
          onClick={() => setSubjectType('accounting')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-semibold transition ${
            subjectType === 'accounting' ? 'bg-indigo-700 text-white' : 'bg-white text-gray-700 border border-gray-200'
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" /> Corte Contable Día 10
        </button>
      </div>

      {schemaMissing && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {subjectType === 'accounting'
            ? <>Falta aplicar la migración <code>20261214180000_deliapp_phase2_economics_ledger.sql</code> en Supabase para activar pedidos, cortes semanales y el reporte mensual para la contadora.</>
            : <>Falta aplicar la migración <code>20261214120000_deliapp_onboarding_foundation.sql</code> en Supabase para activar la revisión de expedientes DeliApp.</>}
        </div>
      )}

      {subjectType === 'orders' ? (
        <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-gray-900">Pedidos en vivo y conciliación de efectivo</h3>
              <p className="text-sm text-gray-600">
                Supervisa cada folio y confirma la recepción de efectivo bajo custodia antes del corte semanal.
              </p>
            </div>
            <button
              type="button"
              onClick={loadExpedientes}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-50"
            >
              Actualizar
            </button>
          </div>
          {liveOrders.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">Todavía no hay pedidos registrados en la tabla deliapp_orders.</p>
          ) : (
            <div className="grid gap-3">
              {liveOrders.map((o) => (
                <div key={o.id} className="rounded-xl border border-gray-200 bg-gray-50 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-gray-900">
                      {o.order_code} · <span className="uppercase text-indigo-700">{o.status}</span> · {formatMXN(o.customer_total_cents)}
                    </div>
                    <div className="text-xs text-gray-600">
                      {o.fulfillment_mode === 'delivery' ? 'Domicilio' : 'Recoger en tienda'} · {o.payment_method === 'cash' ? 'Efectivo' : 'SPEI'} · Custodia:{' '}
                      <strong>{o.cash_custody_status}</strong>
                      {o.courier_cash_remittance_note ? ` · Ref. repartidor: ${o.courier_cash_remittance_note}` : ''}
                    </div>
                  </div>
                  {o.cash_custody_status === 'held_by_courier' && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === o.id}
                        onClick={() => handleSettleCash(o.id, 'settled_to_geobooker')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Wallet className="h-3.5 w-3.5" /> Confirmar recibido
                      </button>
                      <button
                        type="button"
                        disabled={busyId === o.id}
                        onClick={() => handleSettleCash(o.id, 'offset_in_weekly_cut')}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-50"
                      >
                        Compensar en corte
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : subjectType === 'accounting' ? (
        !schemaMissing && (
          <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Cierre mensual Geobooker para contadora (antes del día 10)</h3>
                <p className="text-sm text-gray-600">
                  Separa ingresos propios de Geobooker (envío, servicio 6%, Plan C 5%) vs. flujo de terceros (alimentos y propinas) y retenciones SAT / umbrales LFT 291-A.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={2024}
                  max={2035}
                  value={cutYear}
                  onChange={(e) => setCutYear(Number(e.target.value))}
                  className="w-24 rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                />
                <select
                  value={cutMonth}
                  onChange={(e) => setCutMonth(Number(e.target.value))}
                  className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                >
                  {[
                    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
                    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
                  ].map((m, idx) => (
                    <option key={m} value={idx + 1}>{m}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleDownloadAccountingCsv}
                  disabled={!accountingData.summary}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-900 hover:bg-amber-300 disabled:opacity-50"
                >
                  <FileSpreadsheet className="h-4 w-4" /> Exportar CSV Contadora
                </button>
              </div>
            </div>

            {accountingData.summary && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <div className="text-xs text-gray-500">Pedidos entregados</div>
                  <div className="text-xl font-bold text-gray-900">{accountingData.summary.delivered_orders_count || 0}</div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <div className="text-xs text-gray-500">Ingresos propios Geobooker</div>
                  <div className="text-xl font-bold text-emerald-700">{formatMXN(accountingData.summary.geobooker_total_own_revenue_cents)}</div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <div className="text-xs text-gray-500">Flujo terceros (comida + propinas)</div>
                  <div className="text-xl font-bold text-gray-900">
                    {formatMXN((accountingData.summary.third_party_food_gmv_cents || 0) + (accountingData.summary.third_party_tips_cents || 0))}
                  </div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <div className="text-xs text-gray-500">Fecha límite contadora</div>
                  <div className="text-xl font-bold text-indigo-700">{accountingData.summary.accountant_deadline}</div>
                </div>
              </div>
            )}

            {accountingData.thresholds?.length > 0 && (
              <div className="overflow-x-auto">
                <h4 className="mb-2 text-sm font-bold text-gray-800">Monitor mensual LFT Art. 291-A / STPS por repartidor</h4>
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase text-gray-500">
                      <th className="py-2 pr-4">Repartidor</th>
                      <th className="py-2 pr-4">Vehículo</th>
                      <th className="py-2 pr-4">Bruto ruta</th>
                      <th className="py-2 pr-4">Neto STPS</th>
                      <th className="py-2">Estatus LFT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {accountingData.thresholds.map((t) => (
                      <tr key={t.courier_id}>
                        <td className="py-2 pr-4 font-medium text-gray-900">{t.full_name}</td>
                        <td className="py-2 pr-4 text-gray-600">{t.vehicle_type} (-{Math.round(Number(t.stps_exclusion_rate) * 100)}%)</td>
                        <td className="py-2 pr-4">{formatMXN(t.gross_route_cents)}</td>
                        <td className="py-2 pr-4 font-semibold">{formatMXN(t.stps_net_income_cents)}</td>
                        <td className="py-2">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${t.reaches_imss_threshold ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'}`}>
                            {t.reaches_imss_threshold ? '>= 1 SM (IMSS completo)' : '< 1 SM (Independiente + riesgo trabajo)'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      ) : loading ? (
        <div className="rounded-xl bg-white p-8 text-center text-gray-500">Cargando expedientes...</div>
      ) : null}

      {!['accounting', 'orders'].includes(subjectType) && !loading && rows.length === 0 && (
        <div className="rounded-xl bg-white p-8 text-center text-gray-500">
          No hay expedientes de {subjectType === 'merchant' ? 'comercios' : 'repartidores'} todavía.
        </div>
      )}

      {!['accounting', 'orders'].includes(subjectType) && !loading && rows.length > 0 && (
        <div className="grid gap-4">
          {rows.map((row) => {
            const docs = docsBySubject[row.id] || [];
            return (
              <div key={row.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">
                      {subjectType === 'merchant' ? row.branch_name : row.full_legal_name}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {subjectType === 'merchant'
                        ? `${row.cuisine_type} · ${row.city} · Tel: ${row.contact_phone} · ${row.is_private_kitchen ? 'Cocina privada' : 'Pública'}`
                        : `${row.vehicle_type} (${row.vehicle_brand_model || 'Sin modelo'}) · ${row.city} · Tel: ${row.phone}`}
                    </p>
                    {subjectType === 'courier' && row.plate_number && (
                      <p className="text-xs text-gray-500">
                        Placas: {row.plate_number} · Vigencia licencia: {row.license_expiry || 'N/D'}
                      </p>
                    )}
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_BADGE[row.status] || 'bg-gray-100'}`}>
                    {row.status}
                  </span>
                </div>

                {docs.length > 0 && (
                  <div className="rounded-lg bg-gray-50 p-3">
                    <p className="mb-2 text-xs font-bold uppercase text-gray-600 flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" /> Documentos adjuntos ({docs.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {docs.map((doc) => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => handleOpenDoc(doc.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {doc.doc_kind}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    placeholder="Notas de revisión o corrección (opcional)"
                    value={notesById[row.id] ?? row.review_notes ?? ''}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [row.id]: e.target.value }))}
                    className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === row.id}
                      onClick={() => handleReview(row.id, 'approved')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" /> Aprobar
                    </button>
                    <button
                      type="button"
                      disabled={busyId === row.id}
                      onClick={() => handleReview(row.id, 'changes_requested')}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Pedir correcciones
                    </button>
                    <button
                      type="button"
                      disabled={busyId === row.id}
                      onClick={() => handleReview(row.id, 'suspended')}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      <Ban className="h-3.5 w-3.5" /> Suspender
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
