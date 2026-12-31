import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { Bike, MapPin, ShoppingBag, Store, ClipboardList, Clock, Minus, Plus, Calculator, Megaphone, Share2, Smartphone, Sparkles } from 'lucide-react';
import { stores, total, money, deliveryFee } from './catalog';
import { query, session } from './session';
import './deli.css';
import { DeliBrandLockup } from './DeliBrand';
import DeliEconomics from './DeliEconomics';
import DeliLaunchKit from './DeliLaunchKit';
import DeliCourierDownload from './DeliCourierDownload';
import DeliClientOrder from './DeliClientOrder';
import DeliMerchantKitchen from './DeliMerchantKitchen';
import DeliCourierOps from './DeliCourierOps';
import DeliMobileShell from './DeliMobileShell';
import DeliShareModal from './DeliShareModal';
import DeliQuickRestaurantModal from './DeliQuickRestaurantModal';
import DeliWebPost from './DeliWebPost';
import DeliAeoAnswers from './DeliAeoAnswers';
import CourierRegistration from './CourierRegistration';
import MerchantRegistration from './MerchantRegistration';
import { useOptionalAuth } from '../../contexts/AuthContext';
import { createFunnelAttemptId, getAuthErrorCode, trackAuthFunnelEvent } from '../../services/analyticsService';
import {
  fetchMyCourierProfile,
  fetchMyMerchantProfile,
  fetchUserGeobookerBusinesses,
  saveCourierApplication,
  saveMerchantApplication,
  updateCourierAvailability,
  updateMerchantOperationalFlags,
  uploadDeliAppDocument,
  upsertPayoutAccount
} from '../../services/deliappService';

const shop = stores[0];
const roles = {
  cliente: ['Pedir comida', ShoppingBag],
  negocios: ['Mi restaurante', Store],
  repartidor: ['Repartidor', Bike],
  'app-repartidor': ['App Repartidor', Smartphone],
  tarifas: ['Tarifas y cortes', Calculator],
  lanzamiento: ['Lanzamiento y posts', Megaphone],
  operaciones: ['Revisión', ClipboardList]
};
const route = (r) => (r === 'cliente' ? '/deliapp' : '/deliapp/' + r);
const states = { Recibido: 'Aceptar en cocina', 'En preparación': 'Listo para retirar', Listo: 'Confirmar retiro' };
const driverSteps = { Listo: 'Aceptar oferta', Asignado: 'Confirmar retiro', 'En camino': 'Confirmar entrega' };

const STATUS_LABELS = {
  draft: 'Borrador (pendiente de envío)',
  pending_review: 'En revisión privada · Aún no puedes operar',
  changes_requested: 'Correcciones solicitadas · Revisa notas',
  approved: 'Expediente aprobado',
  suspended: 'Expediente suspendido'
};

function Orders({ data, role, act, busy }) {
  if (!data?.orders) return null;
  return (
    <section>
      <h2>{role === 'repartidor' ? 'Ofertas y viajes' : 'Pedidos'}</h2>
      {!data.orders.length && <p>Aquí aparecerán los folios de tus pedidos activos.</p>}
      {data.orders.map((o) => {
        const next = role === 'negocios' && data.merchant === 'Aprobado' && (o.status !== 'Listo' || o.mode === 'pickup')
          ? states[o.status]
          : role === 'repartidor' && (data.available || o.status !== 'Listo')
            ? driverSteps[o.status]
            : null;
        return (
          <article key={o.id} className="dl-order">
            <strong>{o.id} · {o.status}</strong>
            <p>{o.mode === 'delivery' ? 'A domicilio' : 'Recolección'} · {money(o.total)}</p>
            {o.qty.map((q, i) => q > 0 && <span key={i}>{q} × {shop.items[i][0]}　</span>)}
            <p><small>{o.history.map(([s, t]) => s + ' ' + new Date(t).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })).join(' → ')}</small></p>
            {role === 'repartidor' && <p>Oferta simulada de $45 · 2.4 km · 1 retiro y 1 entrega</p>}
            {next && <button disabled={busy} onClick={() => act({ action: 'step', id: o.id, from: o.status })}>{next}</button>}
          </article>
        );
      })}
    </section>
  );
}

function Checkout({ data, act, busy }) {
  const [qty, setQty] = useState([0, 0, 0]);
  const [mode, setMode] = useState('pickup');
  const [area, setArea] = useState(false);
  const ref = useRef(null);
  function update(v) { ref.current = null; setQty(v); }
  async function buy() {
    ref.current ??= crypto.randomUUID();
    if (await act({ action: 'order', key: ref.current, store: shop.id, qty, mode })) update([0, 0, 0]);
  }
  return (
    <>
      <div className="dl-hero">
        <div>
          <small>DEMO · COCINA MEXICANA</small>
          <h1>{shop.name}</h1>
          <p><Clock size={16} /> {shop.eta}　·　{data.open ? 'Cocina de ejemplo abierta' : 'Cocina de ejemplo cerrada'}</p>
        </div>
      </div>
      <div className="dl-cols">
        <section>
          <h2>Menú de la casa</h2>
          {shop.items.map(([name, price], i) => (
            <article className="dl-item" key={name}>
              <div>
                <h3>{name}</h3>
                <p>{['Tortillas calientes y salsa de la casa', 'Agua fresca preparada al día', 'Postre individual de la cocina'][i]}</p>
                <strong>{money(price)}</strong>
              </div>
              <div className="dl-counter">
                <button aria-label={'Quitar ' + name} disabled={!qty[i] || busy} onClick={() => update(qty.map((q, j) => q - (j === i)))}><Minus size={16} /></button>
                {qty[i]}
                <button aria-label={'Agregar ' + name} disabled={!data.open || busy || qty[i] >= 10} onClick={() => update(qty.map((q, j) => q + (j === i)))}><Plus size={16} /></button>
              </div>
            </article>
          ))}
          <button className="dl-soft" aria-expanded={area} onClick={() => setArea(!area)}><MapPin size={16} /> Ver zona de entrega</button>
          {area && (
            <div className="dl-map" aria-label="Esquema de cobertura de Coacalco">
              {data.pin ? <><MapPin /><b>{data.pin.label}</b></> : <b>Sin pin público · Puedes pedir por enlace</b>}
            </div>
          )}
        </section>
        <section className="dl-basket">
          <ShoppingBag />
          <h2>Tu pedido</h2>
          <label>
            Cómo lo recibirás
            <select value={mode} disabled={busy} onChange={(e) => { ref.current = null; setMode(e.target.value); }}>
              <option value="pickup">Recoger en tienda</option>
              <option value="delivery">Entrega a domicilio</option>
            </select>
          </label>
          {mode === 'delivery' && <p>Entrega local · Cobertura en tu zona<br />Envío {money(deliveryFee)}</p>}
          <p>{qty.reduce((a, b) => a + b, 0)} artículos</p>
          <h3>Total {money(total(shop, qty, mode))}</h3>
          <p className="dl-note">Demostración: no cobra ni genera un pedido real.</p><button disabled={!data.open || busy || !qty.some(Boolean)} onClick={buy}>Simular pedido</button>
        </section>
      </div>
    </>
  );
}

function Toggle({ value, children, action, busy }) {
  return (
    <button type="button" role="switch" aria-checked={value} disabled={busy} className="dl-switch" onClick={action}>
      <span>{children}</span>
      <b>{value ? 'Sí' : 'No'}</b>
    </button>
  );
}

export default function DeliApp() {
  const { pathname, search } = useLocation();
  const role = pathname.split('/')[2] || 'cliente';
  const searchParams = new URLSearchParams(search);
  const initialBusinessId = searchParams.get('businessId') || '';
  const initialPrivateKitchen = searchParams.get('privateKitchen') === '1';

  const auth = useOptionalAuth();
  const user = auth?.user || null;
  const authLoading = Boolean(auth?.loading);
  const isInvitePreview = typeof window !== 'undefined' && window.location.hash.includes('inv=');

  const [data, setData] = useState(null);
  const [keys, setKeys] = useState([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [quickRegOpen, setQuickRegOpen] = useState(false);

  // Estado real de Geobooker <-> DeliApp cuando hay sesión autenticada y tablas migradas
  const [realState, setRealState] = useState({ active: false, merchant: null, courier: null, businesses: [], docs: [] });
  const realActiveRef = useRef(false);

  const native = Capacitor.isNativePlatform();

  useEffect(() => {
    let live = true;
    let seq = 0;
    setData(null);
    setMsg('');
    setInvite('');
    realActiveRef.current = false;
    setRealState({ active: false, merchant: null, courier: null, businesses: [], docs: [] });

    if (!roles[role]) return;

    async function refresh() {
      const n = ++seq;
      try {
        if (role === 'tarifas' || role === 'lanzamiento' || role === 'app-repartidor') {
          realActiveRef.current = Boolean(user?.id && !isInvitePreview);
          setRealState((prev) => ({ ...prev, active: Boolean(user?.id && !isInvitePreview) }));
          setKeys(['cliente', 'negocios', 'repartidor', 'app-repartidor', 'tarifas', 'lanzamiento']);
          setData({ orders: [] });
          return;
        }
        if (user?.id && !isInvitePreview && ['negocios', 'repartidor'].includes(role)) {
          if (role === 'negocios') {
            const [profileRes, businesses] = await Promise.all([
              fetchMyMerchantProfile(user.id),
              fetchUserGeobookerBusinesses(user.id)
            ]);
            if (live && n === seq && profileRes.schemaReady) {
              realActiveRef.current = true;
              setRealState({
                active: true,
                merchant: profileRes.merchant,
                courier: null,
                businesses,
                docs: profileRes.documents
              });
              setKeys(['cliente', 'negocios', 'repartidor', 'app-repartidor', 'tarifas', 'lanzamiento']);
              setData({ orders: [] });
              return;
            }
          } else if (role === 'repartidor') {
            const profileRes = await fetchMyCourierProfile(user.id);
            if (live && n === seq && profileRes.schemaReady) {
              realActiveRef.current = true;
              setRealState({
                active: true,
                merchant: null,
                courier: profileRes.courier,
                businesses: [],
                docs: profileRes.documents
              });
              setKeys(['cliente', 'negocios', 'repartidor', 'app-repartidor', 'tarifas', 'lanzamiento']);
              setData({ orders: [] });
              return;
            }
          }
        }

        // En producción (sin enlace #inv= de vista previa local), nunca consultar /.netlify/functions/deli-review
        if (!isInvitePreview) {
          realActiveRef.current = true;
          setKeys(['cliente', 'negocios', 'repartidor', 'app-repartidor', 'tarifas', 'lanzamiento']);
          setData({
            orders: [],
            open: true,
            onMap: true,
            pin: { label: 'Coacalco Centro' },
            merchant: 'Borrador',
            courier: 'Borrador',
            available: false
          });
          return;
        }

        const room = await session();
        const next = await query(role);
        if (live && n === seq) {
          setData(next);
          setKeys([...Object.keys(room.keys), 'tarifas', 'lanzamiento']);
        }
      } catch (e) {
        if (live && n === seq) setMsg(e.message);
      }
    }

    refresh();
    const tick = setInterval(() => {
      if (!document.hidden && isInvitePreview && !realActiveRef.current) refresh();
    }, 6000);
    return () => {
      live = false;
      clearInterval(tick);
    };
  }, [role, native, user?.id, isInvitePreview]);

  async function act(cmd) {
    if (busy) return false;
    if (!isInvitePreview) {
      setMsg('Inicia sesión en Geobooker para guardar tu registro o confirmar un pedido real.');
      return false;
    }
    setBusy(true);
    setMsg('');
    try {
      const next = await query(role, cmd);
      setData(next);
      setMsg(cmd.action === 'order' ? 'Pedido confirmado · ' + next.orders[0].id : 'Cambio guardado.');
      return true;
    } catch (e) {
      setMsg(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleRealMerchantSubmit({ form, menuItems, files }) {
    if (busy) return false;
    const attemptId = createFunnelAttemptId();
    const record = (eventName, errorCode = null) => void trackAuthFunnelEvent(eventName, {
      funnel: 'business', method: 'merchant', userId: user?.id || null, errorCode,
      metadata: { attempt_id: attemptId }
    });
    if (!user?.id || user.is_anonymous) {
      record('deliapp_auth_required', 'missing_authentication');
      setMsg('Inicia sesión con tu cuenta de Geobooker y vuelve a este registro.');
      return false;
    }
    record('deliapp_application_submit');
    setBusy(true);
    setMsg('');
    try {
      const saved = await saveMerchantApplication({ user, form, menuItems, submitForReview: true });
      const uploadEntries = Object.entries(files || {}).filter(([, file]) => Boolean(file));
      for (const [docKind, file] of uploadEntries) {
        await uploadDeliAppDocument({ subjectType: 'merchant', subjectId: saved.id, docKind, file });
      }
      const refreshed = await fetchMyMerchantProfile(user.id);
      setRealState((prev) => ({ ...prev, merchant: refreshed.merchant, docs: refreshed.documents }));
      setMsg('Expediente y documentos enviados a revisión privada de Geobooker.');
      record('deliapp_application_success');
      return true;
    } catch (e) {
      record('deliapp_application_error', getAuthErrorCode(e));
      setMsg(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleRealCourierSubmit(payload) {
    if (busy) return false;
    const attemptId = createFunnelAttemptId();
    const record = (eventName, errorCode = null) => void trackAuthFunnelEvent(eventName, {
      funnel: 'business', method: 'courier', userId: user?.id || null, errorCode,
      metadata: { attempt_id: attemptId }
    });
    if (!user?.id || user.is_anonymous) {
      record('deliapp_auth_required', 'missing_authentication');
      setMsg('Inicia sesión con tu cuenta de Geobooker y vuelve a este registro.');
      return false;
    }
    record('deliapp_application_submit');
    setBusy(true);
    setMsg('');
    try {
      const saved = await saveCourierApplication({ user, form: payload, submitForReview: true });
      if (payload.clabeNumber && payload.clabeNumber.length === 18) {
        await upsertPayoutAccount({
          userId: user.id,
          subjectType: 'courier',
          subjectId: saved.id,
          holderFullName: payload.fullLegalName,
          bankName: payload.bankName || 'Pendiente SPEI',
          clabeNumber: payload.clabeNumber,
          rfc: payload.rfc || null
        });
      }
      const uploadEntries = Object.entries(payload.files || {}).filter(([, file]) => Boolean(file));
      for (const [docKind, file] of uploadEntries) {
        await uploadDeliAppDocument({ subjectType: 'courier', subjectId: saved.id, docKind, file });
      }
      const refreshed = await fetchMyCourierProfile(user.id);
      setRealState((prev) => ({ ...prev, courier: refreshed.courier, docs: refreshed.documents }));
      setMsg('Expediente de repartidor guardado y enviado a revisión privada.');
      record('deliapp_application_success');
      return true;
    } catch (e) {
      record('deliapp_application_error', getAuthErrorCode(e));
      setMsg(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (!roles[role]) return <Link to="/deliapp">Volver a DeliApp</Link>;

  const navKeys = keys.length > 0 ? keys : Object.keys(roles);

  return (
    <main className="dl">
      <div className="dl-actions" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: 0 }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <DeliBrandLockup
            statusBadge={realState.active ? 'En vivo · México' : 'DeliApp · México'}
          />
        </div>
        <div className="dl-header-ctas">
          <button type="button" className="dl-quick-trigger" onClick={() => setQuickRegOpen(true)}>
            <Sparkles size={16} /> + Registra tu restaurante GRATIS
          </button>
          <button type="button" className="dl-soft" onClick={() => setShareOpen(true)}>
            <Share2 size={16} /> Compartir
          </button>
        </div>
      </div>

      <DeliShareModal open={shareOpen} onClose={() => setShareOpen(false)} />
      <DeliQuickRestaurantModal
        open={quickRegOpen}
        onClose={() => setQuickRegOpen(false)}
        user={user}
        busy={busy}
        onQuickSubmit={handleRealMerchantSubmit}
      />

      <nav aria-label="Vistas de DeliApp">
        {navKeys.map((k) => {
          const [name, Icon] = roles[k];
          return (
            <Link key={k} aria-current={k === role ? 'page' : undefined} to={route(k)}>
              <Icon size={17} />
              {name}
            </Link>
          );
        })}
      </nav>

      {!native && !isInvitePreview && <section className="dl-card" aria-label="DeliApp 2027 pruebas">
        <DeliBrandLockup linked={false} statusBadge="PRUEBAS 2027" />
        <h2>Explora las próximas herramientas de DeliApp</h2>
        <p className="dl-note">Despliegue progresivo: prueba tu acceso y conoce las interfaces. Los pedidos, pagos y liquidaciones reales aún no están habilitados en esta versión web.</p>
        <div className="dl-actions">
          <a className="dl-btn-yellow" href="/deliapp-centro-demo.html">🍳 Probar centro de restaurante (demo)</a>
          <Link className="dl-soft" to="/deliapp/tarifas">Consultar tarifas previstas</Link>
        </div>
        <div className="dl-subbox" style={{marginTop:12}}><strong>📦 DeliApp Express · Próximamente</strong><p className="dl-note">Envíos de paquetes con cotizador, repartidor verificado y doble código. Servicio aún no disponible.</p></div>
      </section>}
      {msg && <p role="status" className="dl-msg">{msg}</p>}
      <DeliWebPost
        role={role}
        isNative={native}
        isInvitePreview={isInvitePreview}
        authLoading={authLoading}
        userId={user?.id || null}
      />
      {!user?.id && ['negocios', 'repartidor'].includes(role) && !isInvitePreview && !authLoading && (
        <div className="dl-subbox" style={{ marginBottom: 14 }}>
          <strong>¿Ya tienes cuenta de Geobooker?</strong> Inicia sesión o crea tu cuenta para guardar tu expediente real, controlar tu menú, pedidos y pagos SPEI.{' '}
          <Link to={`/login?next=${encodeURIComponent(pathname + search)}`}><strong>Iniciar sesión &rarr;</strong></Link>{' '}
          · <Link to={`/signup?next=${encodeURIComponent(pathname + search)}`}><strong>Crear cuenta &rarr;</strong></Link>
        </div>
      )}
      {!data && !msg && <p>Cargando la vista…</p>}

      {data && (
        <>
          {role === 'cliente' ? (
            !isInvitePreview ? (
              <DeliClientOrder user={user} fallbackNode={<Checkout data={data} act={act} busy={busy} />} />
            ) : (
              <Checkout data={data} act={act} busy={busy} />
            )
          ) : role === 'tarifas' ? (
            <DeliEconomics realMode={realState.active} />
          ) : role === 'lanzamiento' ? (
            <DeliLaunchKit />
          ) : role === 'app-repartidor' ? (
            <DeliCourierDownload />
          ) : (
            <>
              <div className="dl-heading">
                <small>{realState.active ? 'GEOBOOKER ↔ DELIAPP · FASE 1' : 'DELIVERY · COACALCO'}</small>
                <h1>{roles[role][0]}</h1>
              </div>

              {realState.active && role === 'negocios' && (
                <>
                  {realState.merchant && (
                    <p className="dl-msg">
                      Estado actual: <strong>{STATUS_LABELS[realState.merchant.status] || realState.merchant.status}</strong>
                      {realState.merchant.review_notes ? ` · Nota: ${realState.merchant.review_notes}` : ''}
                      {realState.docs?.length > 0 ? ` · ${realState.docs.length} archivo(s) en bóveda privada` : ''}
                    </p>
                  )}

                  {(!realState.merchant || ['draft', 'changes_requested'].includes(realState.merchant.status)) && (
                    <MerchantRegistration
                      act={act}
                      busy={busy}
                      userBusinesses={realState.businesses}
                      existingMerchant={realState.merchant}
                      initialBusinessId={initialBusinessId}
                      initialPrivateKitchen={initialPrivateKitchen}
                      isAuthenticatedMode={true}
                      onRealSubmit={handleRealMerchantSubmit}
                      onOpenQuickRegister={() => setQuickRegOpen(true)}
                      defaultBranchName={shop.name}
                    />
                  )}

                  {realState.merchant?.status === 'approved' && (
                    <section className="dl-card">
                      <h2>{realState.merchant.branch_name}</h2>
                      {!realState.merchant.is_private_kitchen && (
                        <Toggle
                          busy={busy}
                          value={Boolean(realState.merchant.show_public_pin)}
                          action={async () => {
                            const updated = await updateMerchantOperationalFlags({
                              merchantId: realState.merchant.id,
                              userId: user.id,
                              field: 'show_public_pin',
                              value: !realState.merchant.show_public_pin
                            });
                            setRealState((prev) => ({ ...prev, merchant: updated }));
                          }}
                        >
                          Mostrar mi sucursal en el mapa de DeliApp
                        </Toggle>
                      )}
                      <Toggle
                        busy={busy}
                        value={Boolean(realState.merchant.kitchen_open)}
                        action={async () => {
                          const updated = await updateMerchantOperationalFlags({
                            merchantId: realState.merchant.id,
                            userId: user.id,
                            field: 'kitchen_open',
                            value: !realState.merchant.kitchen_open
                          });
                          setRealState((prev) => ({ ...prev, merchant: updated }));
                        }}
                      >
                        Cocina digital abierta para nuevos pedidos
                      </Toggle>
                    </section>
                  )}

                  {realState.merchant?.status === 'approved' && (
                    <DeliMerchantKitchen merchant={realState.merchant} userId={user?.id} />
                  )}
                </>
              )}

              {realState.active && role === 'repartidor' && (
                <>
                  {realState.courier && (
                    <p className="dl-msg">
                      Estado actual: <strong>{STATUS_LABELS[realState.courier.status] || realState.courier.status}</strong>
                      {realState.courier.review_notes ? ` · Nota: ${realState.courier.review_notes}` : ''}
                      {realState.docs?.length > 0 ? ` · ${realState.docs.length} documento(s) recibidos` : ''}
                    </p>
                  )}

                  {(!realState.courier || ['draft', 'changes_requested'].includes(realState.courier.status)) && (
                    <CourierRegistration
                      act={act}
                      busy={busy}
                      existingCourier={realState.courier}
                      isAuthenticatedMode={true}
                      onRealSubmit={handleRealCourierSubmit}
                    />
                  )}

                  {realState.courier?.status === 'approved' && (
                    <Toggle
                      busy={busy}
                      value={Boolean(realState.courier.is_available)}
                      action={async () => {
                        const updated = await updateCourierAvailability({
                          courierId: realState.courier.id,
                          userId: user.id,
                          online: !realState.courier.is_available
                        });
                        setRealState((prev) => ({ ...prev, courier: updated }));
                      }}
                    >
                      Disponible para recibir ofertas
                    </Toggle>
                  )}

                  {realState.courier?.status === 'approved' && (
                    <DeliCourierOps courier={realState.courier} />
                  )}
                </>
              )}

              {!realState.active && ['negocios', 'repartidor'].includes(role) && (
                (role === 'negocios' ? data.merchant : data.courier) === 'Borrador' ? (
                  role === 'repartidor' ? (
                    <CourierRegistration act={act} busy={busy} />
                  ) : (
                    <MerchantRegistration
                      act={act}
                      busy={busy}
                      initialBusinessId={initialBusinessId}
                      initialPrivateKitchen={initialPrivateKitchen}
                      defaultBranchName={shop.name}
                    />
                  )
                ) : (
                  <p className="dl-msg">Expediente · {role === 'negocios' ? data.merchant : data.courier}</p>
                )
              )}

              {!realState.active && role === 'negocios' && data.merchant === 'Aprobado' && (
                <section className="dl-card">
                  <h2>{shop.name}</h2>
                  <Toggle busy={busy} value={data.onMap} action={() => act({ action: 'setting', field: 'onMap', value: !data.onMap })}>
                    Mostrar mi sucursal en el mapa de DeliApp
                  </Toggle>
                  <Toggle busy={busy} value={data.open} action={() => act({ action: 'setting', field: 'open', value: !data.open })}>
                    Cocina digital abierta para nuevos pedidos
                  </Toggle>
                  <p>Los folios en curso permanecen en la bandeja al cerrar la cocina.</p>
                </section>
              )}

              {!realState.active && role === 'repartidor' && data.courier === 'Aprobado' && (
                <Toggle busy={busy} value={data.available} action={() => act({ action: 'availability', online: !data.available })}>
                  Disponible para recibir ofertas
                </Toggle>
              )}

              {role === 'operaciones' && (
                <section className="dl-card">
                  <h2>Revisión de expedientes ficticios</h2>
                  {[['merchant', 'Sucursal', data.merchant], ['courier', 'Repartidor', data.courier]].map(([k, label, status]) => (
                    <article className="dl-item" key={k}>
                      <strong>{label} · {status}</strong>
                      {status === 'En revisión' && (
                        <button disabled={busy} onClick={() => act({ action: 'approve', subject: k })}>
                          Aprobar prueba
                        </button>
                      )}
                    </article>
                  ))}
                </section>
              )}
            </>
          )}

          {!realState.active && !['tarifas', 'lanzamiento', 'app-repartidor'].includes(role) && <Orders role={role} data={data} act={act} busy={busy} />}

          {!realState.active && !['tarifas', 'lanzamiento', 'app-repartidor'].includes(role) && keys.length > 1 && (
            <details>
              <summary>Probar este rol en otro teléfono</summary>
              <p>El enlace permite operar este rol dentro de esta prueba.</p>
              <button
                onClick={async () => {
                  const s = await session();
                  setInvite(location.origin + route(role) + '#inv=' + [s.id, role, s.keys[role]].join('.'));
                }}
              >
                Generar enlace de prueba
              </button>
              {invite && <input aria-label="Enlace de invitación" readOnly value={invite} onFocus={(e) => e.target.select()} />}
            </details>
          )}
        </>
      )}

      <DeliAeoAnswers role={role} />
      <DeliMobileShell activeRole={role} native={native} />
    </main>
  );
}
