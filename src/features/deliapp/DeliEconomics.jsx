import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calculator,
  CalendarClock,
  Check,
  Copy,
  Facebook,
  Landmark,
  MessageCircle,
  Scale,
  ShieldCheck,
  TrendingUp
} from 'lucide-react';
import {
  DELIAPP_TERMS_VERSION,
  PAYOUT_CALENDAR,
  PILOT_PAYMENT_METHODS,
  computeMerchantPlanCFee,
  computeOrderEconomics,
  formatMXN
} from './economics';
import DeliScopeCard from './DeliScopeCard';

export default function DeliEconomics() {
  const [foodPesos, setFoodPesos] = useState(250);
  const [km, setKm] = useState(2);
  const [approachKm, setApproachKm] = useState(1);
  const [waitMinutes, setWaitMinutes] = useState(5);
  const [tipPesos, setTipPesos] = useState(15);
  const [expensePesos, setExpensePesos] = useState(12);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [monthlyOrders, setMonthlyOrders] = useState(120);
  const [monthlyMerchantFoodPesos, setMonthlyMerchantFoodPesos] = useState(18000);
  const [merchantPlan, setMerchantPlan] = useState('plan_c');
  const [shareConfirmed, setShareConfirmed] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const expenseCents = Math.max(0, Math.round(Number(expensePesos || 0) * 100));

  const unit = useMemo(
    () =>
      computeOrderEconomics({
        foodCents: Math.round(Number(foodPesos || 0) * 100),
        km: Number(km || 0),
        approachKm: Number(approachKm || 0),
        waitMinutes: Number(waitMinutes || 0),
        tipCents: Math.round(Number(tipPesos || 0) * 100),
        expenseCents,
        paymentMethod
      }),
    [foodPesos, km, approachKm, waitMinutes, tipPesos, expenseCents, paymentMethod]
  );

  const merchantMonthPlan = useMemo(
    () =>
      computeMerchantPlanCFee({
        deliveredFoodCents: Math.round(Number(monthlyMerchantFoodPesos || 0) * 100),
        annualFeeAccruedCents: 0,
        plan: merchantPlan
      }),
    [monthlyMerchantFoodPesos, merchantPlan]
  );

  const courierMonthlyGrossCents = unit.courierPayBeforeTipCents * Math.max(0, Number(monthlyOrders || 0));
  const courierMonthlyTipsCents = Math.round(Number(tipPesos || 0) * 100) * Math.max(0, Number(monthlyOrders || 0));
  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://geobooker.com.mx';
  const shareUrl = `${origin}/deliapp/lanzamiento`;
  const estimatedNetAfterExpensesCents = Math.max(
    0,
    unit.courierNetAfterUserExpensesCents
  );
  const courierShareText = `🛵 Estimación ilustrativa en DeliApp by GeoBooker (${km} km, descontando ${formatMXN(expenseCents)} de gasolina/mantenimiento, antes de impuestos): resultado estimado ${formatMXN(estimatedNetAfterExpensesCents)}. El resultado real varía según ruta y demanda: ${shareUrl}`;

  const handleCopyCourierShare = async () => {
    try {
      await navigator.clipboard.writeText(courierShareText);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      setCopiedShare(false);
    }
  };

  return (
    <section aria-label="Simulador de ganancias, cortes y reglas fiscales de DeliApp">
      <div className="dl-heading">
        <span className="dl-overline">
          <Calculator size={15} /> SIMULADOR TRANSPARENTE · GANANCIAS, CORTES Y REGLAS SAT / LFT
        </span>
        <h1>Calcula tu ganancia y tarifas claras</h1>
        <p>
          Simulador transparente para <strong>repartidores</strong> y <strong>restaurantes</strong> en México
          (simulación; pagos y liquidaciones reales pendientes de validación). Los márgenes internos y el corte contable mensual de Geobooker son exclusivos del panel administrador.
        </p>
      </div>

      <div className="dl-econ-grid">
        <section className="dl-card">
          <h2><Calculator size={20} /> Simulador de viaje y jornada</h2>
          <label>
            Modalidad de cobro
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              {Object.entries(PILOT_PAYMENT_METHODS).map(([k, lbl]) => (
                <option key={k} value={k}>{lbl}</option>
              ))}
            </select>
          </label>

          <div className="dl-grid">
            <label>
              Alimentos ($ MXN)
              <input type="number" min={50} max={5000} value={foodPesos} onChange={(e) => setFoodPesos(e.target.value)} />
            </label>
            <label>
              Distancia entrega (km)
              <input type="number" min={0.5} max={25} step={0.5} value={km} onChange={(e) => setKm(e.target.value)} />
            </label>
            <label>
              Acercamiento (km, referencia operativa)
              <input type="number" min={0} max={10} step={0.5} value={approachKm} onChange={(e) => setApproachKm(e.target.value)} />
            </label>
            <label>
              Espera en cocina (min)
              <input type="number" min={0} max={45} value={waitMinutes} onChange={(e) => setWaitMinutes(e.target.value)} />
            </label>
            <label>
              Propina voluntaria ($ MXN)
              <input type="number" min={0} max={200} value={tipPesos} onChange={(e) => setTipPesos(e.target.value)} />
            </label>
            <label>
              Gasolina y mantenimiento por viaje ($ MXN)
              <input type="number" min={0} max={300} value={expensePesos} onChange={(e) => setExpensePesos(e.target.value)} />
            </label>
          </div>
          <p className="dl-note">Retenciones y seguridad social 2027 pendientes de validación fiscal según perfil.</p>
        </section>

        <section className="dl-card">
          <h2><TrendingUp size={20} /> Tu ganancia estimada como repartidor</h2>
          <dl className="dl-dl">
            <div><dt>Pago base ruta ($36 hasta 2 km + $9/km adicional)</dt><dd>{formatMXN(unit.routePayCents)}</dd></div>
            <div><dt>Espera pagada en cocina ($1.50/min después de 5 min)</dt><dd>{formatMXN(unit.waitPayCents)}</dd></div>
            <div><dt>Propina voluntaria (100% íntegra para ti)</dt><dd className="dl-pos">{formatMXN(Math.round(Number(tipPesos || 0) * 100))}</dd></div>
            <div><dt><strong>Total bruto del viaje (ruta + espera + propina)</strong></dt><dd className="dl-pos"><strong>{formatMXN(unit.courierTotalWithTipCents)}</strong></dd></div>
            <div><dt>Gastos capturados (gasolina y mantenimiento)</dt><dd className="dl-neg">-{formatMXN(expenseCents)}</dd></div>
            <div>
              <dt><strong>Resultado tras gastos capturados, antes de impuestos</strong></dt>
              <dd className="dl-pos"><strong>{formatMXN(estimatedNetAfterExpensesCents)}</strong></dd>
            </div>
            <div><dt>Total que paga el cliente (alimentos + envío + servicio + propina)</dt><dd>{formatMXN(unit.customerTotalCents)}</dd></div>
          </dl>

          <p className="dl-note" style={{ marginTop: 10 }}>
            <strong>Nota de estimación ({DELIAPP_TERMS_VERSION}):</strong> este cálculo descuenta únicamente los gastos de gasolina/mantenimiento que capturaste; no incluye retenciones, impuestos ni aportaciones pendientes de validación. Considera por separado tus datos móviles, seguro y desgaste de equipo. Un pago estimado no equivale a un pago ya liquidado.
          </p>

          <div className="dl-subbox" style={{ marginTop: 14 }}>
            <label className="dl-check" style={{ marginBottom: 10 }}>
              <input type="checkbox" checked={shareConfirmed} onChange={(e) => setShareConfirmed(e.target.checked)} />
              <span>Confirmo que esta cifra es una estimación personal de ejemplo (no un ingreso garantizado) antes de compartirla.</span>
            </label>
            <div className="dl-actions">
              <a
                href={shareConfirmed ? `https://wa.me/?text=${encodeURIComponent(courierShareText)}` : '#'}
                aria-disabled={!shareConfirmed}
                onClick={(e) => { if (!shareConfirmed) e.preventDefault(); }}
                target="_blank"
                rel="noopener noreferrer"
                className="dl-soft"
                style={{ background: shareConfirmed ? '#dcfce7' : '#e5e7eb', color: shareConfirmed ? '#14532d' : '#6b7280', pointerEvents: shareConfirmed ? 'auto' : 'none' }}
              >
                <MessageCircle size={15} /> WhatsApp
              </a>
              <a
                href={shareConfirmed ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(courierShareText)}` : '#'}
                aria-disabled={!shareConfirmed}
                onClick={(e) => { if (!shareConfirmed) e.preventDefault(); }}
                target="_blank"
                rel="noopener noreferrer"
                className="dl-soft"
                style={{ background: shareConfirmed ? '#dbeafe' : '#e5e7eb', color: shareConfirmed ? '#1e3a8a' : '#6b7280', pointerEvents: shareConfirmed ? 'auto' : 'none' }}
              >
                <Facebook size={15} /> Facebook
              </a>
              <button type="button" className="dl-btn-yellow" disabled={!shareConfirmed} onClick={handleCopyCourierShare}>
                {copiedShare ? <><Check size={15} /> ¡Copiado!</> : <><Copy size={15} /> Copiar estimación</>}
              </button>
            </div>
          </div>
        </section>
      </div>

      <section className="dl-card">
        <h2><Landmark size={20} /> Depósitos a repartidores y cortes semanales</h2>
        <p>
          Cada repartidor registra su <strong>CLABE interbancaria de 18 dígitos a su nombre</strong> (coincidente con INE y RFC).
          Se liquida por <strong>SPEI bancario</strong> conciliando cualquier efectivo cobrado en puerta.
        </p>
        <table className="dl-table">
          <thead>
            <tr>
              <th>Perfil</th>
              <th>Periodo de corte (hora CDMX)</th>
              <th>Día de depósito SPEI</th>
              <th>Regla operativa</th>
            </tr>
          </thead>
          <tbody>
            {PAYOUT_CALENDAR.courier.map((row) => (
              <tr key={row.depositDay}>
                <td>Repartidor</td>
                <td>{row.window}</td>
                <td><strong>{row.depositDay}</strong></td>
                <td>{row.note}</td>
              </tr>
            ))}
            <tr>
              <td>Restaurante</td>
              <td>{PAYOUT_CALENDAR.merchant.window}</td>
              <td><strong>{PAYOUT_CALENDAR.merchant.depositDay}</strong></td>
              <td>Estado de cuenta antes del depósito. Plan C opcional: 5% + IVA, tope base anual $3,600; sin segundo cargo al Fundador.</td>
            </tr>
          </tbody>
        </table>
      </section>

      <div className="dl-econ-grid">
        <section className="dl-card">
          <h2><CalendarClock size={20} /> Plan C Híbrido y Programa México 2027 (Restaurantes)</h2>
          <p>{PAYOUT_CALENDAR.merchant.planLabel}</p>
          <p>
            {PAYOUT_CALENDAR.merchant.founderLabel} (Cadenas: <Link to="/enterprise/contact">GeoBooker Empresas</Link>).
          </p>
          <div className="dl-grid">
            <label>
              Venta mensual alimentos del restaurante ($ MXN)
              <input
                type="number"
                min={0}
                max={300000}
                step={500}
                value={monthlyMerchantFoodPesos}
                onChange={(e) => setMonthlyMerchantFoodPesos(e.target.value)}
              />
            </label>
          </div>
          <label>Plan de ejemplo (no activa ni cobra)<select value={merchantPlan} onChange={(e) => setMerchantPlan(e.target.value)}><option value="base">Base 0%</option><option value="plan_c">Plan C opcional</option><option value="founder_prepaid">Fundador prepagado</option></select></label>
          <dl className="dl-dl">
            <div><dt>Cuota Plan C (base)</dt><dd>{formatMXN(merchantMonthPlan.cappedFeeCents)}</dd></div>
            <div><dt>IVA 16%</dt><dd>{formatMXN(merchantMonthPlan.vatCents)}</dd></div>
            <div><dt><strong>Cargo comercial neto este mes</strong></dt><dd><strong>{formatMXN(merchantMonthPlan.netChargedToMerchantCents)}</strong></dd></div>
            {merchantPlan === 'plan_c' && <div><dt>Tope anual restante (base antes de IVA)</dt><dd>{formatMXN(merchantMonthPlan.remainingAnnualCapCents)}</dd></div>}
          </dl>
        </section>

        <section className="dl-card">
          <h2><Scale size={20} /> Proyección mensual del repartidor y reglas LFT / SAT</h2>
          <label>
            Viajes estimados al mes
            <input type="number" min={1} max={1000} value={monthlyOrders} onChange={(e) => setMonthlyOrders(e.target.value)} />
          </label>
          <dl className="dl-dl">
            <div><dt>Ingreso bruto mensual por rutas (sin propinas)</dt><dd>{formatMXN(courierMonthlyGrossCents)}</dd></div>
            <div><dt>Propinas estimadas del mes (100% íntegras)</dt><dd className="dl-pos">{formatMXN(courierMonthlyTipsCents)}</dd></div>
          </dl>
          <p className="dl-note">Las obligaciones fiscales y laborales se determinarán mediante las reglas vigentes y los datos de cada perfil; esta proyección no determina elegibilidad IMSS ni retenciones.</p>
          <div className="dl-actions">
            <Link to="/deliapp/repartidor" className="dl-soft"><ShieldCheck size={16} /> Registrarme como repartidor</Link>
            <Link to="/deliapp/negocios" className="dl-soft">Registrar mi restaurante</Link>
          </div>
        </section>
      </div>

      <DeliScopeCard />
    </section>
  );
}
