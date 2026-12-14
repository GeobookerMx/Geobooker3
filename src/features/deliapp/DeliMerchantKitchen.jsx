import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChefHat, QrCode, RefreshCw, XCircle } from 'lucide-react';
import { advanceMerchantOrder, fetchMerchantOrders } from '../../services/deliappService';
import { formatMXN } from './economics';

const STATUS_TEXT = {
  created: 'Nuevo · Por aceptar',
  accepted: 'Aceptado',
  preparing: 'En preparación',
  ready_for_pickup: 'Listo para retiro',
  picked_up: 'En camino con repartidor',
  delivered: 'Entregado',
  cancelled: 'Cancelado'
};

export default function DeliMerchantKitchen({ merchant }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState('');

  const loadOrders = async () => {
    if (!merchant?.id) return;
    setLoading(true);
    try {
      const list = await fetchMerchantOrders(merchant.id);
      setOrders(list);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [merchant?.id]);

  const handleAction = async (orderId, action) => {
    setBusyId(orderId);
    setMsg('');
    try {
      await advanceMerchantOrder(orderId, action);
      await loadOrders();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const deliveredSalesCents = orders
    .filter((o) => o.status === 'delivered')
    .reduce((acc, o) => acc + (o.food_subtotal_cents || 0), 0);

  return (
    <section className="dl-card" aria-label="Bandeja de cocina en vivo">
      <div className="dl-actions" style={{ justifyContent: 'space-between', marginTop: 0 }}>
        <h2><ChefHat size={20} /> Bandeja de pedidos en cocina</h2>
        <button type="button" className="dl-soft" onClick={loadOrders} disabled={loading}>
          <RefreshCw size={15} /> Actualizar
        </button>
      </div>

      <p className="dl-note">
        Ventas entregadas en bandeja: <strong>{formatMXN(deliveredSalesCents)}</strong> · Liquidación semanal SPEI los <strong>miércoles</strong> (Plan C 5% hasta tope anual de $3,600 MXN).
      </p>

      <div className="dl-guide-strip" aria-label="Flujo de cocina paso a paso">
        <div className="dl-guide-step">
          <strong>1. Acepta y prepara</strong>
          Confirma el pedido en cuanto entra para avisar al cliente en tiempo real.
        </div>
        <div className="dl-guide-step">
          <strong>2. Marca «Listo para retirar»</strong>
          Al hacerlo, se publica la oferta a repartidores y se genera el código QR de mostrador.
        </div>
        <div className="dl-guide-step">
          <strong>3. Valida QR y entrega</strong>
          Verifica el folio QR del repartidor al entregar la bolsa sellada.
        </div>
      </div>

      {msg && <p className="dl-error">{msg}</p>}

      {loading ? (
        <p className="dl-note">Consultando folios de cocina…</p>
      ) : orders.length === 0 ? (
        <p className="dl-note">Aún no llegan pedidos reales a tu cocina digital.</p>
      ) : (
        orders.map((order) => (
          <article key={order.id} className="dl-order">
            <div className="dl-actions" style={{ justifyContent: 'space-between', marginTop: 0 }}>
              <strong>{order.order_code} · {STATUS_TEXT[order.status] || order.status}</strong>
              <strong>{formatMXN(order.food_subtotal_cents)}</strong>
            </div>

            <p className="dl-note">
              {order.fulfillment_mode === 'delivery' ? 'Entrega con repartidor DeliApp' : 'Cliente recoge en mostrador'} ·{' '}
              {order.payment_method === 'cash' ? 'Efectivo' : 'SPEI'} ·{' '}
              Neto estimado comercio: <strong>{formatMXN(order.merchant_net_payout_cents)}</strong>
            </p>

            {Array.isArray(order.items_json) && order.items_json.length > 0 && (
              <ul>
                {order.items_json.map((it, idx) => (
                  <li key={idx}>
                    {it.qty} × {it.name} ({formatMXN(it.line_total_cents)})
                  </li>
                ))}
              </ul>
            )}

            {order.delivery_notes && <p className="dl-note">Nota: {order.delivery_notes}</p>}

            {order.fulfillment_mode === 'delivery' && order.status === 'ready_for_pickup' && (
              <div className="dl-subbox">
                <QrCode size={15} /> <strong>Código QR de retiro en mostrador: {order.pickup_qr_code}</strong>
                <p className="dl-note">
                  {order.courier_id
                    ? 'Repartidor asignado en camino a recoger. Valida este folio al entregar la bolsa.'
                    : 'Esperando a que un repartidor aprobado acepte la oferta.'}
                </p>
              </div>
            )}

            <div className="dl-actions">
              {order.status === 'created' && (
                <button
                  type="button"
                  className="dl-btn-yellow"
                  disabled={busyId === order.id}
                  onClick={() => handleAction(order.id, 'accept')}
                >
                  <CheckCircle2 size={16} /> Aceptar pedido
                </button>
              )}
              {order.status === 'accepted' && (
                <button
                  type="button"
                  disabled={busyId === order.id}
                  onClick={() => handleAction(order.id, 'prepare')}
                >
                  Iniciar preparación
                </button>
              )}
              {['accepted', 'preparing'].includes(order.status) && (
                <button
                  type="button"
                  className="dl-btn-yellow"
                  disabled={busyId === order.id}
                  onClick={() => handleAction(order.id, 'ready')}
                >
                  Marcar listo para retirar
                </button>
              )}
              {order.fulfillment_mode === 'pickup' && order.status === 'ready_for_pickup' && (
                <button
                  type="button"
                  disabled={busyId === order.id}
                  onClick={() => handleAction(order.id, 'confirm_counter_pickup')}
                >
                  Confirmar retiro en mostrador
                </button>
              )}
              {['created', 'accepted'].includes(order.status) && (
                <button
                  type="button"
                  className="dl-soft"
                  disabled={busyId === order.id}
                  onClick={() => handleAction(order.id, 'cancel')}
                >
                  <XCircle size={15} /> Cancelar
                </button>
              )}
            </div>
          </article>
        ))
      )}
    </section>
  );
}
