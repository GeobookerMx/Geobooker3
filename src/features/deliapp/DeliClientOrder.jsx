import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { buildAuthPath } from '../../utils/authNavigation';
import {
  Clock,
  KeyRound,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Wallet
} from 'lucide-react';
import {
  createPilotOrder,
  fetchMyCustomerOrders,
  fetchPublicDeliAppCatalog
} from '../../services/deliappService';
import { computeOrderEconomics, formatMXN } from './economics';

const ORDER_STATUS_LABEL = {
  created: 'Recibido en cocina',
  accepted: 'Aceptado por restaurante',
  preparing: 'En preparación',
  ready_for_pickup: 'Listo para retiro',
  picked_up: 'En camino contigo',
  delivered: 'Entregado',
  cancelled: 'Cancelado'
};

export default function DeliClientOrder({ user, fallbackNode }) {
  const location = useLocation();
  const authDestination = location.pathname + location.search + location.hash;
  const [loading, setLoading] = useState(true);
  const [merchants, setMerchants] = useState([]);
  const [selectedMerchantId, setSelectedMerchantId] = useState('');
  const [cart, setCart] = useState({});
  const [fulfillmentMode, setFulfillmentMode] = useState('delivery');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [tipCents, setTipCents] = useState(0);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [cashChangePesos, setCashChangePesos] = useState('');
  const [myOrders, setMyOrders] = useState([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const [catRes, ordersRes] = await Promise.all([
        fetchPublicDeliAppCatalog(),
        user?.id ? fetchMyCustomerOrders(user.id) : Promise.resolve([])
      ]);
      setMerchants(catRes.merchants || []);
      if (catRes.merchants?.length > 0 && !selectedMerchantId) {
        setSelectedMerchantId(catRes.merchants[0].id);
      }
      setMyOrders(ordersRes || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const activeMerchant = useMemo(
    () => merchants.find((m) => m.id === selectedMerchantId) || merchants[0] || null,
    [merchants, selectedMerchantId]
  );

  const selectedLines = useMemo(() => {
    if (!activeMerchant) return [];
    return (activeMerchant.items || [])
      .map((item) => ({ ...item, qty: cart[item.id] || 0 }))
      .filter((item) => item.qty > 0);
  }, [activeMerchant, cart]);

  const foodCents = useMemo(
    () => selectedLines.reduce((acc, it) => acc + it.price_cents * it.qty, 0),
    [selectedLines]
  );

  const econ = useMemo(() => {
    if (fulfillmentMode === 'pickup') {
      return {
        deliveryFeeCents: 0,
        serviceFeeCents: 0,
        customerTotalCents: foodCents
      };
    }
    return computeOrderEconomics({
      foodCents,
      km: 2,
      tipCents,
      paymentMethod
    });
  }, [foodCents, fulfillmentMode, tipCents, paymentMethod]);

  const adjustQty = (itemId, delta) => {
    setCart((prev) => {
      const next = Math.max(0, Math.min(20, (prev[itemId] || 0) + delta));
      return { ...prev, [itemId]: next };
    });
  };

  const handleConfirmOrder = async (e) => {
    e.preventDefault();
    if (!user?.id || user.is_anonymous) {
      setFeedback({ type: 'error', text: 'Inicia sesión en Geobooker para confirmar pedidos reales.' });
      return;
    }
    if (!activeMerchant || selectedLines.length === 0) return;

    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const result = await createPilotOrder({
        merchantId: activeMerchant.id,
        items: selectedLines.map((l) => ({ item_id: l.id, qty: l.qty })),
        fulfillmentMode,
        paymentMethod,
        tipCents: fulfillmentMode === 'delivery' ? tipCents : 0,
        deliveryAddress: fulfillmentMode === 'delivery' ? deliveryAddress : '',
        deliveryNotes,
        distanceKm: 2,
        cashChangeForCents:
          paymentMethod === 'cash' && Number(cashChangePesos) > 0
            ? Math.round(Number(cashChangePesos) * 100)
            : null
      });
      setCart({});
      setTipCents(0);
      setCashChangePesos('');
      setFeedback({
        type: 'ok',
        text: `Pedido ${result.order_code} enviado a cocina. Guarda tu PIN de entrega: ${result.delivery_pin_code}.`
      });
      const refreshed = await fetchMyCustomerOrders(user.id);
      setMyOrders(refreshed);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p className="dl-msg">Cargando restaurantes verificados de DeliApp…</p>;
  }

  // Si aún no hay restaurantes aprobados en producción, conserva la experiencia interactiva de prueba
  if (merchants.length === 0) {
    return (
      <>
        <div className="dl-msg">
          <strong>DeliApp listo para recibir pedidos:</strong> Cuando apruebes el primer restaurante en{' '}
          <Link to="/admin/deliapp">Panel Admin &rarr; DeliApp Hub</Link> y abra su cocina digital,
          aparecerá automáticamente aquí para pedidos reales en efectivo o SPEI. Mientras tanto puedes explorar la vista de ejemplo:
        </div>
        {fallbackNode}
      </>
    );
  }

  return (
    <section aria-label="Pedir comida en DeliApp">
      <div className="dl-hero">
        <div>
          <span className="dl-overline" style={{ color: '#f8df2d' }}>
            {activeMerchant.city} · {activeMerchant.cuisine_type}
          </span>
          <h1>{activeMerchant.branch_name}</h1>
          <p>
            <Clock size={16} /> ~{activeMerchant.prep_time_minutes || 25} min ·{' '}
            {activeMerchant.kitchen_open ? 'Cocina abierta para pedidos' : 'Cocina cerrada'}
          </p>
          <p>
            <MapPin size={16} /> {activeMerchant.public_area_label}
          </p>
        </div>
      </div>

      <div className="dl-guide-strip" aria-label="Cómo funciona tu pedido">
        <div className="dl-guide-step">
          <strong>1. Arma tu pedido</strong>
          Agrega tus platillos con los botones + y − al precio real de mostrador.
        </div>
        <div className="dl-guide-step">
          <strong>2. Elige entrega y pago</strong>
          Domicilio o recoger en tienda · Efectivo (indica si ocupas cambio) o SPEI.
        </div>
        <div className="dl-guide-step">
          <strong>3. Recibe con tu PIN</strong>
          Comparte tu código de 4 dígitos únicamente al tener tu pedido en mano.
        </div>
      </div>

      {merchants.length > 1 && (
        <div className="dl-card">
          <label>
            <Store size={15} /> Elegir restaurante verificado
            <select
              value={activeMerchant.id}
              onChange={(e) => {
                setSelectedMerchantId(e.target.value);
                setCart({});
              }}
            >
              {merchants.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.branch_name} ({m.city}) {m.kitchen_open ? '· Abierto' : '· Cerrado'}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {feedback.text && (
        <p role="status" className={feedback.type === 'error' ? 'dl-error' : 'dl-msg'}>
          {feedback.text}
        </p>
      )}

      <div className="dl-cols">
        <section>
          <h2>Menú verificado</h2>
          {(activeMerchant.items || []).length === 0 ? (
            <p className="dl-note">Este comercio aún no ha publicado platillos disponibles.</p>
          ) : (
            activeMerchant.items.map((item) => {
              const qty = cart[item.id] || 0;
              return (
                <article className="dl-item" key={item.id}>
                  <div>
                    <h3>{item.name}</h3>
                    {item.description && <p>{item.description}</p>}
                    <strong>{formatMXN(item.price_cents)}</strong>
                  </div>
                  <div className="dl-counter">
                    <button
                      type="button"
                      aria-label={`Quitar ${item.name}`}
                      disabled={!qty || busy}
                      onClick={() => adjustQty(item.id, -1)}
                    >
                      <Minus size={16} />
                    </button>
                    <span>{qty}</span>
                    <button
                      type="button"
                      aria-label={`Agregar ${item.name}`}
                      disabled={!activeMerchant.kitchen_open || busy}
                      onClick={() => adjustQty(item.id, 1)}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>

        <form className="dl-basket" onSubmit={handleConfirmOrder}>
          <h2><ShoppingBag size={20} /> Tu pedido</h2>

          <label>
            Modalidad de entrega
            <select
              value={fulfillmentMode}
              onChange={(e) => setFulfillmentMode(e.target.value)}
              disabled={busy}
            >
              <option value="delivery">Entrega a domicilio</option>
              <option value="pickup">Recoger en tienda</option>
            </select>
          </label>

          <label>
            <Wallet size={15} /> Forma de pago
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              disabled={busy}
            >
              <option value="cash">Efectivo al entregar</option>
              <option value="transfer_pilot">Transferencia SPEI verificada</option>
            </select>
          </label>

          {fulfillmentMode === 'delivery' && (
            <>
              <label>
                Dirección de entrega
                <input
                  required
                  maxLength={180}
                  placeholder="Calle, número, colonia y referencias"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                />
              </label>

              <fieldset className="dl-fieldset">
                <legend>Propina voluntaria (100% al repartidor)</legend>
                <div className="dl-actions">
                  {[0, 1000, 1500, 2500].map((val) => (
                    <button
                      key={val}
                      type="button"
                      className={tipCents === val ? '' : 'dl-soft'}
                      onClick={() => setTipCents(val)}
                    >
                      {val === 0 ? 'Sin propina' : formatMXN(val)}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}

          {paymentMethod === 'cash' && (
            <label>
              ¿Con qué billete pagas? (opcional, para llevar cambio)
              <input
                type="number"
                min={0}
                max={2000}
                placeholder="Ej. 500"
                value={cashChangePesos}
                onChange={(e) => setCashChangePesos(e.target.value)}
              />
            </label>
          )}

          <label>
            Notas para cocina o repartidor (opcional)
            <input
              maxLength={140}
              placeholder="Sin cebolla, tocar timbre, etc."
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
            />
          </label>

          <dl className="dl-dl">
            <div><dt>Alimentos</dt><dd>{formatMXN(foodCents)}</dd></div>
            {fulfillmentMode === 'delivery' && (
              <>
                <div><dt>Envío dinámico</dt><dd>{formatMXN(econ.deliveryFeeCents)}</dd></div>
                <div><dt>Servicio plataforma (6%)</dt><dd>{formatMXN(econ.serviceFeeCents)}</dd></div>
                <div><dt>Propina (100% repartidor)</dt><dd>{formatMXN(tipCents)}</dd></div>
              </>
            )}
            <div><dt><strong>Total a pagar</strong></dt><dd><strong>{formatMXN(econ.customerTotalCents)}</strong></dd></div>
          </dl>

          <div className="dl-actions">
            <button
              type="submit"
              className="dl-btn-yellow"
              disabled={busy || !activeMerchant.kitchen_open || foodCents <= 0}
              style={{ width: '100%' }}
            >
              {busy ? 'Enviando pedido…' : 'Confirmar pedido real'}
            </button>
          </div>
          {(!user?.id || user.is_anonymous) && (
            <p className="dl-note">
              Necesitas <Link to={buildAuthPath('/login', authDestination)}>iniciar sesión en Geobooker</Link> o <Link to={buildAuthPath('/signup', authDestination)}>crear tu cuenta</Link> para confirmar tu pedido.
            </p>
          )}
        </form>
      </div>

      {myOrders.length > 0 && (
        <section className="dl-card">
          <h2>Mis pedidos recientes</h2>
          {myOrders.map((o) => (
            <article key={o.id} className="dl-order">
              <div className="dl-actions" style={{ justifyContent: 'space-between', marginTop: 0 }}>
                <strong>{o.order_code} · {ORDER_STATUS_LABEL[o.status] || o.status}</strong>
                <strong>{formatMXN(o.customer_total_cents)}</strong>
              </div>
              <p className="dl-note">
                {o.fulfillment_mode === 'delivery' ? 'A domicilio' : 'Recoger en tienda'} ·{' '}
                {o.payment_method === 'cash' ? 'Efectivo' : 'SPEI'} ·{' '}
                {new Date(o.created_at).toLocaleString('es-MX')}
              </p>
              {o.fulfillment_mode === 'delivery' && o.status !== 'delivered' && o.status !== 'cancelled' && (
                <div className="dl-subbox">
                  <KeyRound size={15} /> <strong>Tu PIN de entrega: {o.delivery_pin_code}</strong> —
                  Compártelo con la persona repartidora únicamente al recibir tus alimentos.
                </div>
              )}
              {o.status === 'delivered' && (
                <div className="dl-subbox" style={{ background: '#f2fbf7', borderColor: '#bfe6d4' }}>
                  <strong>¡Gracias por pedir en DeliApp by GeoBooker!</strong> Tu entrega concluyó con PIN verificado.
                  {o.tip_cents > 0 ? ` El 100% de tu propina (${formatMXN(o.tip_cents)}) fue asignada íntegra al repartidor.` : ''}{' '}
                  ¿Algún detalle o faltante? <Link to="/support">Abrir aclaración</Link> ·{' '}
                  <Link to="/deliapp/lanzamiento">Compartir DeliApp</Link>.
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </section>
  );
}
