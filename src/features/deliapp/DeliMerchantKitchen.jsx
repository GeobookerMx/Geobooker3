import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Landmark,
  Plus,
  QrCode,
  RefreshCw,
  UtensilsCrossed,
  XCircle
} from 'lucide-react';
import {
  addMerchantMenuItem,
  advanceMerchantOrder,
  fetchMerchantMenuItems,
  fetchMerchantOrders,
  toggleMerchantMenuItemAvailability
} from '../../services/deliappService';
import { formatMXN } from './economics';
import DeliMerchantShareKit from './DeliMerchantShareKit';

const STATUS_TEXT = {
  created: 'Nuevo · Por aceptar',
  accepted: 'Aceptado',
  preparing: 'En preparación',
  ready_for_pickup: 'Listo para retiro',
  picked_up: 'En camino con repartidor',
  delivered: 'Entregado',
  cancelled: 'Cancelado'
};

export default function DeliMerchantKitchen({ merchant, userId }) {
  const [tab, setTab] = useState('orders');
  const [orderFilter, setOrderFilter] = useState('active');
  const [orders, setOrders] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState('');
  const [newDish, setNewDish] = useState({ name: '', priceMxn: '', category: 'Platillos', description: '' });

  const loadAll = async () => {
    if (!merchant?.id) return;
    setLoading(true);
    try {
      const [orderList, itemList] = await Promise.all([
        fetchMerchantOrders(merchant.id),
        fetchMerchantMenuItems(merchant.id)
      ]);
      setOrders(orderList);
      setMenuItems(itemList);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [merchant?.id]);

  const handleAction = async (orderId, action) => {
    setBusyId(orderId);
    setMsg('');
    try {
      await advanceMerchantOrder(orderId, action);
      await loadAll();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleDish = async (item) => {
    if (!userId) return;
    setBusyId(item.id);
    setMsg('');
    try {
      const updated = await toggleMerchantMenuItemAvailability({
        itemId: item.id,
        userId,
        isAvailable: !item.is_available
      });
      setMenuItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleAddDish = async (e) => {
    e.preventDefault();
    if (!userId || !merchant?.id) return;
    setBusyId('add-dish');
    setMsg('');
    try {
      const created = await addMerchantMenuItem({
        merchantId: merchant.id,
        userId,
        ...newDish
      });
      setMenuItems((prev) => [...prev, created]);
      setNewDish({ name: '', priceMxn: '', category: 'Platillos', description: '' });
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const activeOrders = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status));
  const deliveredOrders = orders.filter((o) => o.status === 'delivered');
  const visibleOrders =
    orderFilter === 'active'
      ? activeOrders
      : orderFilter === 'delivered'
        ? deliveredOrders
        : orders;

  const deliveredSalesCents = deliveredOrders.reduce((acc, o) => acc + (o.food_subtotal_cents || 0), 0);
  const deliveredFeesCents = deliveredOrders.reduce((acc, o) => acc + (o.merchant_commercial_fee_cents || 0), 0);
  const deliveredNetCents = deliveredOrders.reduce((acc, o) => acc + (o.merchant_net_payout_cents || 0), 0);

  return (
    <section className="dl-card" aria-label="Consola del dueño de negocio">
      <div className="dl-actions" style={{ justifyContent: 'space-between', marginTop: 0 }}>
        <h2><ChefHat size={20} /> Panel de control de tu negocio</h2>
        <button type="button" className="dl-soft" onClick={loadAll} disabled={loading}>
          <RefreshCw size={15} /> Actualizar
        </button>
      </div>

      <div className="dl-actions">
        <button
          type="button"
          className={tab === 'orders' ? 'dl-btn-yellow' : 'dl-soft'}
          onClick={() => setTab('orders')}
        >
          <ChefHat size={16} /> Pedidos en vivo ({activeOrders.length})
        </button>
        <button
          type="button"
          className={tab === 'menu' ? 'dl-btn-yellow' : 'dl-soft'}
          onClick={() => setTab('menu')}
        >
          <UtensilsCrossed size={16} /> Mi Menú y Precios ({menuItems.length})
        </button>
        <button
          type="button"
          className={tab === 'payouts' ? 'dl-btn-yellow' : 'dl-soft'}
          onClick={() => setTab('payouts')}
        >
          <Landmark size={16} /> Mis Ventas y Pagos SPEI
        </button>
      </div>

      {msg && <p className="dl-error">{msg}</p>}

      {tab === 'orders' && (
        <>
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

          <div className="dl-actions">
            {[
              ['active', `Por atender (${activeOrders.length})`],
              ['delivered', `Entregados (${deliveredOrders.length})`],
              ['all', `Todos (${orders.length})`]
            ].map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={orderFilter === k ? '' : 'dl-soft'}
                onClick={() => setOrderFilter(k)}
              >
                {lbl}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="dl-note">Consultando folios de cocina…</p>
          ) : visibleOrders.length === 0 ? (
            <p className="dl-note">No hay pedidos en esta vista por ahora.</p>
          ) : (
            visibleOrders.map((order) => (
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
        </>
      )}

      {tab === 'menu' && (
        <div style={{ marginTop: 14 }}>
          <p className="dl-note">
            Activa o pausa platillos en 1 clic si se agotaron hoy, o agrega nuevos productos al instante (siempre a precio de mostrador).
          </p>

          {menuItems.map((item) => (
            <article key={item.id} className="dl-item">
              <div>
                <strong>{item.name}</strong> · <span>{formatMXN(item.price_cents)}</span>
                <p className="dl-note">
                  {item.category || 'Platillos'}{item.description ? ` · ${item.description}` : ''}
                </p>
              </div>
              <button
                type="button"
                className={item.is_available ? 'dl-btn-yellow' : 'dl-soft'}
                disabled={busyId === item.id}
                onClick={() => handleToggleDish(item)}
              >
                {item.is_available ? 'Disponible (pausar)' : 'Agotado (activar)'}
              </button>
            </article>
          ))}

          <form className="dl-subbox" onSubmit={handleAddDish} style={{ marginTop: 14 }}>
            <strong><Plus size={15} /> Agregar nuevo producto al menú</strong>
            <div className="dl-grid">
              <label>
                Nombre del producto
                <input
                  required
                  maxLength={80}
                  placeholder="Ej. Quesadillas de flor"
                  value={newDish.name}
                  onChange={(e) => setNewDish((p) => ({ ...p, name: e.target.value }))}
                />
              </label>
              <label>
                Precio ($ MXN)
                <input
                  required
                  type="number"
                  min={1}
                  max={5000}
                  placeholder="85"
                  value={newDish.priceMxn}
                  onChange={(e) => setNewDish((p) => ({ ...p, priceMxn: e.target.value }))}
                />
              </label>
              <label>
                Categoría
                <input
                  maxLength={40}
                  placeholder="Platillos / Bebidas"
                  value={newDish.category}
                  onChange={(e) => setNewDish((p) => ({ ...p, category: e.target.value }))}
                />
              </label>
            </div>
            <button type="submit" className="dl-btn-yellow" disabled={busyId === 'add-dish'}>
              <Plus size={16} /> Guardar producto en mi menú
            </button>
          </form>
        </div>
      )}

      {tab === 'payouts' && (
        <div style={{ marginTop: 14 }}>
          <dl className="dl-dl">
            <div><dt>Pedidos entregados registrados</dt><dd>{deliveredOrders.length}</dd></div>
            <div><dt>Venta bruta de alimentos</dt><dd>{formatMXN(deliveredSalesCents)}</dd></div>
            <div><dt>Cuota comercial registrada (pendiente conciliación)</dt><dd>-{formatMXN(deliveredFeesCents)}</dd></div>
            <div><dt><strong>Neto estimado para tu comercio</strong></dt><dd className="dl-pos"><strong>{formatMXN(deliveredNetCents)}</strong></dd></div>
            <div><dt>Cuenta CLABE registrada</dt><dd>{merchant?.payout_clabe_last4 ? `**** ${merchant.payout_clabe_last4}` : 'Pendiente de capturar'}</dd></div>
            <div><dt>Calendario semanal SPEI</dt><dd>Martes y viernes previstos · sujetos a habilitación y conciliación</dd></div>
          </dl>
        </div>
      )}

      <DeliMerchantShareKit merchant={merchant} />
    </section>
  );
}
