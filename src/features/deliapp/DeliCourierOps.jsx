import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bike,
  Calculator,
  CheckCircle2,
  KeyRound,
  LifeBuoy,
  LocateFixed,
  Navigation,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  Wallet
} from 'lucide-react';
import {
  acceptCourierOffer,
  completeCourierDelivery,
  confirmCourierPickup,
  declareCourierCashRemittance,
  fetchCourierOperations
} from '../../services/deliappService';
import { formatMXN } from './economics';
import { useCourierLocation } from './useCourierLocation';
import DeliShareModal from './DeliShareModal';

export default function DeliCourierOps({ courier }) {
  const [ops, setOps] = useState({ phase3Ready: true, offers: [], myOrders: [] });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [pinByOrder, setPinByOrder] = useState({});
  const [qrByOrder, setQrByOrder] = useState({});
  const [remitByOrder, setRemitByOrder] = useState({});
  const [msg, setMsg] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [lastCompleted, setLastCompleted] = useState(null);
  const gps = useCourierLocation();

  const loadOps = async () => {
    if (!courier?.id) return;
    setLoading(true);
    try {
      const res = await fetchCourierOperations(courier.id);
      setOps(res);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOps();
  }, [courier?.id]);

  const runAction = async (orderId, fn, successText) => {
    setBusyId(orderId);
    setMsg('');
    try {
      await fn();
      setMsg(successText);
      await loadOps();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const activeTrips = ops.myOrders.filter((o) => ['ready_for_pickup', 'picked_up'].includes(o.status));
  const cashHeldOrders = ops.myOrders.filter((o) => o.cash_custody_status === 'held_by_courier');
  const cashHeldTotalCents = cashHeldOrders.reduce((acc, o) => acc + (o.customer_total_cents || 0), 0);
  const earningsRouteCents = ops.myOrders
    .filter((o) => o.status === 'delivered')
    .reduce((acc, o) => acc + (o.courier_route_pay_cents || 0) + (o.courier_wait_pay_cents || 0), 0);
  const earningsTipsCents = ops.myOrders
    .filter((o) => o.status === 'delivered')
    .reduce((acc, o) => acc + (o.tip_cents || 0), 0);

  return (
    <section aria-label="Consola operativa del repartidor">
      <div className="dl-guide-strip" aria-label="Flujo de reparto paso a paso">
        <div className="dl-guide-step">
          <strong>1. Activa disponibilidad y GPS</strong>
          El GPS solo corre mientras estás en jornada o viaje activo.
        </div>
        <div className="dl-guide-step">
          <strong>2. Elige ofertas libremente</strong>
          Ves pago exacto, distancia y efectivo antes de aceptar; sin castigos.
        </div>
        <div className="dl-guide-step">
          <strong>3. Recoge y entrega con PIN</strong>
          Valida el retiro en mostrador y pide al cliente su PIN de 4 dígitos.
        </div>
        <div className="dl-guide-step">
          <strong>4. Cobra Martes y Viernes</strong>
          Reporta efectivo bajo custodia y recibe tus depósitos SPEI a tu CLABE.
        </div>
      </div>

      <div className="dl-card">
        <div className="dl-actions" style={{ justifyContent: 'space-between', marginTop: 0 }}>
          <h2><Bike size={20} /> Resumen de tu jornada y caja</h2>
          <button type="button" className="dl-soft" onClick={loadOps} disabled={loading}>
            <RefreshCw size={15} /> Actualizar ofertas
          </button>
        </div>

        <dl className="dl-dl">
          <div><dt>Ganancia acumulada ruta + espera</dt><dd className="dl-pos">{formatMXN(earningsRouteCents)}</dd></div>
          <div><dt>Propinas 100% íntegras</dt><dd className="dl-pos">{formatMXN(earningsTipsCents)}</dd></div>
          <div>
            <dt>Efectivo bajo tu custodia por rendir</dt>
            <dd className={cashHeldTotalCents > 0 ? 'dl-neg' : 'dl-pos'}>{formatMXN(cashHeldTotalCents)}</dd>
          </div>
          <div><dt>Próximo depósito SPEI a tu CLABE</dt><dd>Martes / Viernes</dd></div>
        </dl>

        <div className="dl-subbox">
          <strong><LocateFixed size={15} /> Ubicación GPS de reparto (privacidad por etapas)</strong>
          <p className="dl-note">
            Usamos tu ubicación únicamente mientras estás disponible o realizas una entrega activa para trazarte ruta y calcular distancias. El seguimiento se detiene al desconectarte o finalizar el viaje.
          </p>
          <div className="dl-actions">
            {!gps.tracking ? (
              <button type="button" className="dl-btn-yellow" onClick={gps.startTracking}>
                <LocateFixed size={16} /> Activar ubicación de entrega
              </button>
            ) : (
              <button type="button" className="dl-soft" onClick={gps.stopTracking}>
                Detener ubicación GPS
              </button>
            )}
            <a href="/support" className="dl-soft">
              <LifeBuoy size={15} /> Ayuda / Incidente
            </a>
            <Link to="/deliapp/tarifas" className="dl-soft">
              <Calculator size={15} /> Simulador de ganancias
            </Link>
            <button type="button" className="dl-soft" onClick={() => setShareOpen(true)}>
              <Share2 size={15} /> Compartir App
            </button>
          </div>
          <DeliShareModal open={shareOpen} onClose={() => setShareOpen(false)} />
          {gps.coords && (
            <p className="dl-note">
              GPS activo · Precisión ~{gps.coords.accuracy} m ({gps.coords.lat.toFixed(4)}, {gps.coords.lng.toFixed(4)})
            </p>
          )}
          {gps.error && <p className="dl-error">{gps.error}</p>}
        </div>
      </div>

      {!ops.phase3Ready && (
        <p className="dl-warning-box">
          Falta aplicar la migración <code>20261214200000_deliapp_phase3_pilot_operations.sql</code> en Supabase para activar la bolsa real de ofertas y validación de PIN.
        </p>
      )}

      {msg && <p role="status" className="dl-msg">{msg}</p>}

      {lastCompleted && (
        <section className="dl-card" style={{ borderLeft: '5px solid #176249', background: '#f2fbf7' }}>
          <h3><CheckCircle2 size={18} /> ¡Entrega {lastCompleted.order_code} cerrada con PIN!</h3>
          <p className="dl-note">
            Ganancia de ruta acreditada: <strong>{formatMXN(lastCompleted.courier_route_pay_cents)}</strong>
            {lastCompleted.tip_cents > 0 ? ` + Propina 100% íntegra ${formatMXN(lastCompleted.tip_cents)}` : ''}.
            {lastCompleted.payment_method === 'cash'
              ? ` Recuerda rendir o compensar el efectivo cobrado (${formatMXN(lastCompleted.customer_total_cents)}) antes del corte martes/viernes.`
              : ' Pago acreditado para tu próximo depósito SPEI (martes o viernes).'}
          </p>
          <div className="dl-actions">
            <button type="button" className="dl-btn-yellow" onClick={() => setShareOpen(true)}>
              <Share2 size={15} /> Compartir DeliApp con colegas
            </button>
            <button type="button" className="dl-soft" onClick={() => setLastCompleted(null)}>
              Cerrar aviso
            </button>
          </div>
        </section>
      )}

      {activeTrips.length > 0 && (
        <section className="dl-card">
          <h2>Viaje activo ({activeTrips.length})</h2>
          {activeTrips.map((trip) => (
            <article key={trip.id} className="dl-order">
              <strong>{trip.order_code} · {trip.status === 'ready_for_pickup' ? 'Recoger en restaurante' : 'En ruta hacia el cliente'}</strong>
              <p className="dl-note">
                Pago ruta: <strong>{formatMXN(trip.courier_route_pay_cents)}</strong>
                {trip.tip_cents > 0 ? ` + Propina ${formatMXN(trip.tip_cents)}` : ''} ·{' '}
                {trip.payment_method === 'cash'
                  ? `Cobrar efectivo: ${formatMXN(trip.customer_total_cents)}`
                  : 'Pagado por SPEI (no cobrar efectivo)'}
              </p>
              {trip.delivery_address && (
                <p>
                  <strong>Destino:</strong> {trip.delivery_address}
                  {trip.delivery_notes ? ` (${trip.delivery_notes})` : ''}
                </p>
              )}

              <div className="dl-subbox" style={{ marginTop: 10 }}>
                <strong><ShieldCheck size={14} /> Delimitación del envío (paso a paso):</strong>
                <p className="dl-note" style={{ margin: '4px 0 0' }}>
                  1) <strong>Comercio:</strong> responsable de calidad, higiene y sellado del paquete (≤ 12–15 kg / 40×40×40 cm).{' '}
                  2) <strong>Repartidor:</strong> elige su ruta libre en Maps/Waze y traslada el empaque sellado hasta el domicilio.{' '}
                  3) <strong>Cierre con PIN:</strong> al validar el PIN de 4 dígitos termina la entrega y se acredita el pago; Geobooker únicamente intermedia tecnológicamente el servicio urbano local.
                </p>
              </div>

              <div className="dl-actions">
                {trip.delivery_address && (
                  <a
                    href={
                      gps.coords
                        ? `https://www.google.com/maps/dir/?api=1&origin=${gps.coords.lat},${gps.coords.lng}&destination=${encodeURIComponent(trip.delivery_address)}`
                        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trip.delivery_address)}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dl-soft"
                  >
                    <Navigation size={15} /> Ver ruta en Maps
                  </a>
                )}
              </div>

              {trip.status === 'ready_for_pickup' ? (
                <div className="dl-subbox">
                  <label>
                    <QrCode size={15} /> Código QR de retiro del mostrador (opcional en prueba)
                    <input
                      placeholder="Ej. QR-A1B2C3"
                      value={qrByOrder[trip.id] || ''}
                      onChange={(e) => setQrByOrder((p) => ({ ...p, [trip.id]: e.target.value.toUpperCase() }))}
                    />
                  </label>
                  <button
                    type="button"
                    className="dl-btn-yellow"
                    disabled={busyId === trip.id}
                    onClick={() =>
                      runAction(
                        trip.id,
                        () => confirmCourierPickup(trip.id, qrByOrder[trip.id] || ''),
                        'Retiro confirmado. Dirígete con el cliente.'
                      )
                    }
                  >
                    Confirmar retiro de alimentos
                  </button>
                </div>
              ) : (
                <div className="dl-subbox">
                  <label>
                    <KeyRound size={15} /> Ingresar PIN de entrega (4 dígitos que muestra el cliente)
                    <input
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="Ej. 4829"
                      value={pinByOrder[trip.id] || ''}
                      onChange={(e) => setPinByOrder((p) => ({ ...p, [trip.id]: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                    />
                  </label>
                  <button
                    type="button"
                    className="dl-btn-yellow"
                    disabled={busyId === trip.id || (pinByOrder[trip.id] || '').length !== 4}
                    onClick={() =>
                      runAction(
                        trip.id,
                        async () => {
                          await completeCourierDelivery(trip.id, pinByOrder[trip.id]);
                          setLastCompleted(trip);
                        },
                        'Entrega completada y validada con PIN.'
                      )
                    }
                  >
                    <CheckCircle2 size={16} /> Confirmar entrega con PIN
                  </button>
                </div>
              )}
            </article>
          ))}
        </section>
      )}

      <section className="dl-card">
        <h2>Ofertas disponibles ({ops.offers.length})</h2>
        {!courier.is_available && (
          <p className="dl-warning-box">
            Activa el interruptor <strong>«Disponible para recibir ofertas»</strong> arriba para poder aceptar viajes.
          </p>
        )}
        {ops.offers.length === 0 ? (
          <p className="dl-note">No hay ofertas listas para retiro en este momento.</p>
        ) : (
          ops.offers.map((offer) => (
            <article key={offer.id} className="dl-item">
              <div>
                <strong>{offer.order_code} · {offer.branch_name} ({offer.city})</strong>
                <p>
                  Pago ruta: <strong>{formatMXN(offer.courier_route_pay_cents)}</strong>
                  {offer.tip_cents > 0 ? ` + ${formatMXN(offer.tip_cents)} propina` : ''} · {offer.distance_km} km ·{' '}
                  {offer.payment_method === 'cash'
                    ? `Efectivo en puerta: ${formatMXN(offer.customer_total_cents)}`
                    : 'Pagado por SPEI'}
                </p>
              </div>
              <button
                type="button"
                className="dl-btn-yellow"
                disabled={busyId === offer.id || !courier.is_available}
                onClick={() =>
                  runAction(offer.id, () => acceptCourierOffer(offer.id), `Oferta ${offer.order_code} asignada a tu cuenta.`)
                }
              >
                Aceptar oferta
              </button>
            </article>
          ))
        )}
      </section>

      {cashHeldOrders.length > 0 && (
        <section className="dl-card">
          <h2><Wallet size={20} /> Rendir efectivo bajo custodia</h2>
          <p className="dl-note">
            Registra el comprobante o referencia de entrega de efectivo a Geobooker; Finanzas confirma la recepción para limpiar tu saldo antes del corte semanal.
          </p>
          {cashHeldOrders.map((o) => (
            <article key={o.id} className="dl-order">
              <strong>{o.order_code} · Efectivo cobrado: {formatMXN(o.customer_total_cents)}</strong>
              {o.courier_cash_remittance_note ? (
                <p className="dl-note">
                  Comprobante reportado: <strong>{o.courier_cash_remittance_note}</strong> (pendiente confirmación de Finanzas).
                </p>
              ) : (
                <div className="dl-actions">
                  <input
                    placeholder="Referencia SPEI / recibo efectivo"
                    value={remitByOrder[o.id] || ''}
                    onChange={(e) => setRemitByOrder((p) => ({ ...p, [o.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    disabled={busyId === o.id || !(remitByOrder[o.id] || '').trim()}
                    onClick={() =>
                      runAction(
                        o.id,
                        () => declareCourierCashRemittance(o.id, remitByOrder[o.id]),
                        'Rendición enviada a Finanzas de Geobooker.'
                      )
                    }
                  >
                    Reportar rendición
                  </button>
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </section>
  );
}
