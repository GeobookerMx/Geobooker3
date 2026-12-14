import React from 'react';
import { Ban, CheckCircle2, Package, ShieldAlert } from 'lucide-react';

/**
 * Clear scope & legal boundary for DeliApp by Geobooker:
 * Urban last-mile point-to-point delivery (NOT heavy parcel / national freight).
 */
export default function DeliScopeCard() {
  return (
    <section className="dl-card" aria-label="Alcance de envíos locales y delimitación legal">
      <span className="dl-overline">
        <Package size={15} /> ALCANCE DE ENVÍOS LOCALES · DELIMITACIÓN OPERATIVA Y LEGAL
      </span>
      <h2>Qué SÍ y qué NO enviamos en DeliApp by GeoBooker</h2>
      <p className="dl-note">
        Geobooker opera como <strong>plataforma de entrega urbana exprés punto a punto (última milla local)</strong> —{' '}
        <strong>no</strong> como empresa de paquetería nacional, mudanzas ni transporte de carga pesada.
      </p>

      <div className="dl-grid">
        <div className="dl-subbox">
          <strong>Límites físicos estándar (mochila / caja de moto)</strong>
          <ul className="dl-note">
            <li><strong>Peso máximo:</strong> hasta 8 kg en bicicleta · hasta 12–15 kg en motocicleta.</li>
            <li><strong>Medidas máximas:</strong> 40 × 40 × 40 cm (cerrado dentro de la caja).</li>
            <li><strong>Radio urbano:</strong> misma ciudad / zona metropolitana (≤ 10 km, sin almacenaje).</li>
            <li><strong>Valor declarado máximo:</strong> hasta $2,500 MXN por envío en piloto.</li>
          </ul>
        </div>

        <div className="dl-subbox">
          <strong><CheckCircle2 size={15} /> Comercios y envíos SÍ aceptados</strong>
          <ul className="dl-note">
            <li><strong>Alimentos y abarrotes:</strong> restaurantes, cafeterías, panaderías, cremerías, fruterías (empaque sellado).</li>
            <li><strong>Farmacia OTC (venta libre):</strong> medicamentos sin receta retenida, higiene, pañales, curación y suplementos.</li>
            <li><strong>Refacciones y ferretería ligera:</strong> filtros, bandas, bujías, focos, tornillería, herramienta manual (secos, sin filos ni líquidos).</li>
            <li><strong>Papelería y mandados locales:</strong> documentos, contratos, llaves, floristería compacta, accesorios de mascotas (≤ 10 kg), ropa y regalos.</li>
          </ul>
        </div>

        <div className="dl-warning-box" style={{ margin: 0 }}>
          <strong><Ban size={15} /> Artículos PROHIBIDOS (COFEPRIS y seguridad)</strong>
          <ul className="dl-note">
            <li><strong>Medicamentos controlados o antibióticos</strong> que requieran receta física retenida.</li>
            <li><strong>Químicos y refacciones peligrosas:</strong> baterías de auto con ácido, gasolina, solventes, thinner, cilindros de gas o pinturas sin sello industrial.</li>
            <li><strong>Alto riesgo o restringidos:</strong> dinero en efectivo dentro de sobres, joyería, armas, vapeadores/tabaco, animales vivos o paquetes sin contenido declarado.</li>
            <li><strong>Carga pesada o foránea:</strong> muebles, electrodomésticos, llantas o envíos entre estados.</li>
          </ul>
        </div>
      </div>

      <p className="dl-note" style={{ marginTop: 12 }}>
        <ShieldAlert size={14} style={{ display: 'inline', verticalAlign: '-2px' }} />{' '}
        <strong>Responsabilidad del remitente/comercio:</strong> el negocio o remitente garantiza la licitud del contenido declarado, el empaque cerrado y el cumplimiento sanitario aplicable; Geobooker intermedia únicamente el traslado urbano local.
      </p>
    </section>
  );
}
