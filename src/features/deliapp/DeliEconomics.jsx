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
  PAYOUT_CALENDAR,
  PILOT_PAYMENT_METHODS,
  SAT_WITHHOLDING_RATES,
  computeMerchantPlanCFee,
  computeOrderEconomics,
  computeSatWithholdings,
  evaluateCourierLftThreshold,
  formatMXN
} from './economics';
import DeliScopeCard from './DeliScopeCard';

export default function DeliEconomics() {
  const [foodPesos, setFoodPesos] = useState(250);
  const [km, setKm] = useState(2);
  const [approachKm, setApproachKm] = useState(1);
  const [waitMinutes, setWaitMinutes] = useState(5);
  const [tipPesos, setTipPesos] = useState(15);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [vehicleType, setVehicleType] = useState('moto');
  const [courierHasRfc, setCourierHasRfc] = useState(true);
  const [merchantHasRfc, setMerchantHasRfc] = useState(true);
  const [monthlyOrders, setMonthlyOrders] = useState(120);
  const [monthlyMerchantFoodPesos, setMonthlyMerchantFoodPesos] = useState(18000);
  const [isFounderBranch, setIsFounderBranch] = useState(true);
  const [copiedShare, setCopiedShare] = useState(false);

  const unit = useMemo(
    () =>
      computeOrderEconomics({
        foodCents: Math.round(Number(foodPesos || 0) * 100),
        km: Number(km || 0),
        approachKm: Number(approachKm || 0),
        waitMinutes: Number(waitMinutes || 0),
        tipCents: Math.round(Number(tipPesos || 0) * 100),
        paymentMethod
      }),
    [foodPesos, km, approachKm, waitMinutes, tipPesos, paymentMethod]
  );

  const courierTaxUnit = useMemo(
    () =>
      computeSatWithholdings({
        subjectType: 'courier',
        taxableGrossCents: unit.courierPayBeforeTipCents,
        hasValidRfc: courierHasRfc
      }),
    [unit.courierPayBeforeTipCents, courierHasRfc]
  );

  const merchantMonthPlan = useMemo(
    () =>
      computeMerchantPlanCFee({
        deliveredFoodCents: Math.round(Number(monthlyMerchantFoodPesos || 0) * 100),
        annualFeeAccruedCents: 0,
        isFounder: isFounderBranch
      }),
    [monthlyMerchantFoodPesos, isFounderBranch]
  );

  const merchantTaxMonth = useMemo(
    () =>
      computeSatWithholdings({
        subjectType: 'merchant',
        taxableGrossCents: Math.round(Number(monthlyMerchantFoodPesos || 0) * 100),
        hasValidRfc: merchantHasRfc
      }),
    [monthlyMerchantFoodPesos, merchantHasRfc]
  );

  const courierMonthlyGrossCents = unit.courierPayBeforeTipCents * Math.max(0, Number(monthlyOrders || 0));
  const courierMonthlyTipsCents = Math.round(Number(tipPesos || 0) * 100) * Math.max(0, Number(monthlyOrders || 0));
  const lftCheck = useMemo(
    () =>
      evaluateCourierLftThreshold({
        monthlyGrossRouteCents: courierMonthlyGrossCents,
        vehicleType
      }),
    [courierMonthlyGrossCents, vehicleType]
  );

  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://geobooker.com.mx';
  const shareUrl = `${origin}/deliapp/lanzamiento`;
  const courierShareText = `🛵 Simulé mi ganancia en DeliApp by GeoBooker: en un viaje de ${km} km gano ${formatMXN(unit.courierTotalWithTipCents)} (con propina 100% íntegra) y depósitos SPEI martes y viernes. Explora y regístrate aquí: ${shareUrl}`;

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
          Simulador transparente para <strong>repartidores</strong> y <strong>restaurantes</strong> en el piloto de México
          (efectivo y SPEI verificado). Los márgenes internos y el corte contable mensual de Geobooker son exclusivos del panel administrador.
        </p>
      </div>

      <div className="dl-econ-grid">
        <section className="dl-card">
          <h2><Calculator size={20} /> Simulador de viaje y jornada</h2>
          <label>
            Modalidad de cobro en el piloto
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
              Acercamiento (km)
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
              Vehículo repartidor (STPS)
              <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
                <option value="bicycle">Bicicleta / eléctrica (12% exclusión)</option>
                <option value="moto">Motocicleta (30% exclusión)</option>
                <option value="car">Automóvil (36% exclusión)</option>
              </select>
            </label>
          </div>

          <div className="dl-subbox">
            <label className="dl-check">
              <input type="checkbox" checked={courierHasRfc} onChange={(e) => setCourierHasRfc(e.target.checked)} />
              <span>Repartidor con RFC válido ({SAT_WITHHOLDING_RATES.courierWithRfc.label})</span>
            </label>
            <label className="dl-check">
              <input type="checkbox" checked={merchantHasRfc} onChange={(e) => setMerchantHasRfc(e.target.checked)} />
              <span>Restaurante con RFC válido ({SAT_WITHHOLDING_RATES.merchantWithRfc.label})</span>
            </label>
          </div>
        </section>

        <section className="dl-card">
          <h2><TrendingUp size={20} /> Tu ganancia estimada como repartidor</h2>
          <dl className="dl-dl">
            <div><dt>Pago base ruta ($36 hasta 2 km + $6/km + $4 acercamiento)</dt><dd>{formatMXN(unit.routePayCents)}</dd></div>
            <div><dt>Espera pagada en cocina ($1.50/min después de 5 min)</dt><dd>{formatMXN(unit.waitPayCents)}</dd></div>
            <div><dt>Propina voluntaria (100% íntegra para ti)</dt><dd className="dl-pos">{formatMXN(Math.round(Number(tipPesos || 0) * 100))}</dd></div>
            <div><dt><strong>Total bruto del viaje (ruta + espera + propina)</strong></dt><dd className="dl-pos"><strong>{formatMXN(unit.courierTotalWithTipCents)}</strong></dd></div>
            <div><dt>Retención SAT sobre pago de ruta ({courierTaxUnit.label})</dt><dd className="dl-neg">-{formatMXN(courierTaxUnit.totalWithheldCents)}</dd></div>
            <div>
              <dt><strong>Neto estimado del viaje en tu CLABE</strong></dt>
              <dd className="dl-pos"><strong>{formatMXN(unit.courierTotalWithTipCents - courierTaxUnit.totalWithheldCents)}</strong></dd>
            </div>
            <div><dt>Total que paga el cliente (alimentos + envío + servicio + propina)</dt><dd>{formatMXN(unit.customerTotalCents)}</dd></div>
          </dl>

          <div className="dl-subbox" style={{ marginTop: 14 }}>
            <strong>Comparte esta ganancia con otros repartidores:</strong>
            <div className="dl-actions">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(courierShareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="dl-soft"
                style={{ background: '#dcfce7', color: '#14532d' }}
              >
                <MessageCircle size={15} /> WhatsApp
              </a>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(courierShareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="dl-soft"
                style={{ background: '#dbeafe', color: '#1e3a8a' }}
              >
                <Facebook size={15} /> Facebook
              </a>
              <button type="button" className="dl-btn-yellow" onClick={handleCopyCourierShare}>
                {copiedShare ? <><Check size={15} /> ¡Copiado!</> : <><Copy size={15} /> Copiar resultado</>}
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
              <td>Reporte enviado el lunes; deduce Plan C (5%) hasta tope anual de $3,600 MXN.</td>
            </tr>
          </tbody>
        </table>
      </section>

      <div className="dl-econ-grid">
        <section className="dl-card">
          <h2><CalendarClock size={20} /> Plan C Híbrido y Programa México 2027 (Restaurantes)</h2>
          <p>{PAYOUT_CALENDAR.merchant.planLabel}</p>
          <p>
            <strong>Escalonamiento 2027 por local independiente:</strong> primeros 1,000 negocios MX = anualidad GRATIS desde 1 ene 2027 ·
            siguientes 1,000 = 50% desc. · siguientes 3,000 = 25% desc. (Cadenas grandes: <Link to="/enterprise/contact">Geobooker Empresas</Link>).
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
          <label className="dl-check">
            <input type="checkbox" checked={isFounderBranch} onChange={(e) => setIsFounderBranch(e.target.checked)} />
            <span>Aplicar bono Fundadores piloto (primeros 30 negocios verificados: hasta $600 MXN / 60 días)</span>
          </label>
          <dl className="dl-dl">
            <div><dt>Tarifa comercial bruta 5%</dt><dd>{formatMXN(merchantMonthPlan.rawFeeCents)}</dd></div>
            <div><dt>Bono fundador descontado</dt><dd className="dl-pos">-{formatMXN(merchantMonthPlan.founderCreditAppliedCents)}</dd></div>
            <div><dt><strong>Cargo comercial neto este mes</strong></dt><dd><strong>{formatMXN(merchantMonthPlan.netChargedToMerchantCents)}</strong></dd></div>
            <div><dt>Tope anual restante ($3,600 MXN/año)</dt><dd>{formatMXN(merchantMonthPlan.remainingAnnualCapCents)}</dd></div>
            <div><dt>Retención informativa SAT restaurante ({merchantTaxMonth.label})</dt><dd>{formatMXN(merchantTaxMonth.totalWithheldCents)}</dd></div>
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
            <div><dt>Exclusión STPS ({Math.round(lftCheck.exclusionRate * 100)}% por vehículo)</dt><dd>-{formatMXN(lftCheck.exclusionCents)}</dd></div>
            <div><dt><strong>Ingreso neto STPS para umbral LFT</strong></dt><dd><strong>{formatMXN(lftCheck.stpsNetIncomeCents)}</strong></dd></div>
          </dl>
          <p className={lftCheck.reachesImssThreshold ? 'dl-neg' : 'dl-pos'} style={{ marginTop: 10 }}>
            {lftCheck.classification}
          </p>
          <ul className="dl-note">
            <li><strong>Con RFC:</strong> 2.1% ISR + 8% IVA (repartidor) · 2.5% ISR + 8% IVA (comercio).</li>
            <li><strong>Sin RFC:</strong> 20% ISR + 16% IVA automático por ley SAT.</li>
          </ul>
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
