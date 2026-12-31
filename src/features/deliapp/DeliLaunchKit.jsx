import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bike,
  Check,
  Copy,
  Megaphone,
  Rocket,
  Sparkles,
  Store,
  TrendingUp
} from 'lucide-react';
import { DeliBowlMark } from './DeliBrand';
import DeliScopeCard from './DeliScopeCard';
import { DeliSharePanel } from './DeliShareModal';
import { LAUNCH_2027_TIERS, formatMXN } from './economics';

const MARKETING_POSTS = [
  {
    id: 'courier-fb',
    audience: 'Repartidores',
    channel: 'Facebook / Instagram',
    title: 'Reclutamiento de repartidores locales',
    body: `🛵 Conoce DeliApp by GeoBooker.\nTarifa propuesta: $36 MXN base hasta 2 km + $9/km adicional y $1.50/min de espera según condiciones. Propinas íntegras. Registro sujeto a verificación; disponibilidad y liquidaciones pendientes de activación real.\nhttps://geobooker.com.mx/deliapp/repartidor`
  },
  {
    id: 'courier-reel',
    audience: 'Repartidores',
    channel: 'TikTok / Reels (20 seg)',
    title: 'Guion corto de alto impacto',
    body: `[0–5 s] ¿Repartes en moto, auto o bici?\n[5–15 s] Conoce DeliApp: revisa la distancia y compensación antes de aceptar.\n[15–20 s] Regístrate. Operación sujeta a verificación y disponibilidad.`
  },
  {
    id: 'merchant-wa',
    audience: 'Restaurantes',
    channel: 'WhatsApp Business (prospección)',
    title: 'Mensaje directo para dueños de restaurante',
    body: `Hola 👋 Conoce DeliApp by GeoBooker: registro gratis, plan base 0% sobre platillos y Plan C opcional 5% + IVA sobre alimentos entregados y pagados, con tope anual de $3,600 + IVA ($4,176 total). Anual Fundador: primeros 1,000 negocios verificados en México durante 2027, $1,440 + IVA ($1,670.40 total), incluye Premium y Plan C sin segundo 5%. Sujeto a cupo, verificación y operación disponible.\nhttps://geobooker.com.mx/deliapp/negocios`
  },
  {
    id: 'merchant-fb',
    audience: 'Restaurantes',
    channel: 'Facebook / Instagram',
    title: 'Plan C y Anual Fundador',
    body: `🍽️ Tu cocina, tu precio. Registro gratis en DeliApp by GeoBooker. Conoce Plan C opcional (5% + IVA, tope anual $3,600 + IVA) y Anual Fundador ($1,440 + IVA para los primeros 1,000 negocios reales verificados durante 2027). Sin duplicar cargos del plan prepagado. Consulta disponibilidad y condiciones antes de contratar.\nhttps://geobooker.com.mx/deliapp/negocios`
  },
  {
    id: 'client-ads',
    audience: 'Clientes',
    channel: 'Google Ads / Meta Ads (radio 3 km)',
    title: 'Anuncio local — Precios de mostrador',
    body: `Título: Descubre restaurantes cercanos con DeliApp by GeoBooker.\nDescripción: consulta disponibilidad, precios de mostrador y desglose de entrega; operación pendiente de activación por disponibilidad real.\nhttps://geobooker.com.mx/deliapp`
  },
  {
    id: 'qr-counter',
    audience: 'Mostrador',
    channel: 'Volante / Calcomanía QR en restaurante',
    title: 'Texto para exhibidor de caja',
    body: `¿Te gustó nuestra comida? Conoce nuestro menú en DeliApp by GeoBooker. Consulta disponibilidad y precio total. QR del menú de la sucursal verificada pendiente de generar.`
  }
];

const LAUNCH_WAVES = [
  {
    wave: 'Oleada 1 · Semanas 1–2',
    title: 'Captar restaurantes verificados donde haya demanda',
    detail:
      'Prioriza densidad de restaurantes y repartidores cercanos; registro abierto sin zonas fijas. Valida cupos Fundador y condiciones antes de contacto.'
  },
  {
    wave: 'Oleada 2 · Semanas 2–3',
    title: 'Activar 20 a 40 repartidores locales verificados',
    detail:
      'Verifica expedientes y capacidad; confirma compensaciones y liquidación antes de publicar campaña.'
  },
  {
    wave: 'Oleada 3 · Semana 4 en adelante',
    title: 'Encender demanda local con QR en mostrador y anuncios a 3 km',
    detail:
      'Genera QR por sucursal y activa campañas solo cuando pagos y cobertura sean verificables.'
  }
];

export default function DeliLaunchKit() {
  const [copiedId, setCopiedId] = useState('');
  const [filter, setFilter] = useState('Todos');

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(''), 2200);
    } catch {
      setCopiedId('');
    }
  };

  const visiblePosts =
    filter === 'Todos'
      ? MARKETING_POSTS
      : MARKETING_POSTS.filter((p) => p.audience === filter);

  return (
    <section aria-label="Centro comercial y kit de lanzamiento DeliApp">
      <div className="dl-heading">
        <span className="dl-overline">
          <Rocket size={15} /> KIT COMERCIAL Y LANZAMIENTO · DELIAPP BY GEOBOOKER
        </span>
        <h1>Material de lanzamiento · borradores para revisar</h1>
        <p>
          Borradores pendientes de validación de operación; no enviar todavía. Material para atraer <strong>repartidores</strong> y{' '}
          <strong>restaurantes fundadores</strong> con condiciones claras, sin prometer ingresos o cobertura.
        </p>
        <div className="dl-actions">
          <Link to="/deliapp/repartidor" className="dl-soft"><Bike size={16} /> Alta de repartidor</Link>
          <Link to="/deliapp/app-repartidor" className="dl-soft"><Rocket size={16} /> Descargar App Repartidor</Link>
          <Link to="/deliapp/negocios" className="dl-soft"><Store size={16} /> Alta de restaurante</Link>
          <Link to="/deliapp/tarifas" className="dl-soft"><TrendingUp size={16} /> Abrir simulador</Link>
        </div>
      </div>

      {/* Ventanas visuales promocionales listas para capturar o presentar */}
      <div className="dl-econ-grid">
        <article className="dl-card" style={{ borderTop: '5px solid #5052b3' }}>
          <div className="dl-actions" style={{ justifyContent: 'space-between', marginTop: 0 }}>
            <span className="dl-overline"><Bike size={15} /> VENTANA REPARTIDORES</span>
            <DeliBowlMark size={28} />
          </div>
          <h2>Tarifas de referencia para repartidores</h2>
          <table className="dl-table">
            <thead>
              <tr>
                <th>Concepto</th>
                <th>Condición</th>
                <th>DeliApp</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Viaje corto (≤ 2 km)</td>
                <td>Hasta 2 km</td>
                <td className="dl-pos">$36 base prevista</td>
              </tr>
              <tr>
                <td>Km adicional</td>
                <td>Distancia adicional</td>
                <td className="dl-pos">$9.00/km</td>
              </tr>
              <tr>
                <td>Espera en cocina (&gt;5 min)</td>
                <td>Después de 5 min</td>
                <td className="dl-pos">$1.50/min</td>
              </tr>
              <tr>
                <td>Propinas</td>
                <td>Voluntaria</td>
                <td className="dl-pos">100% íntegras</td>
              </tr>
              <tr>
                <td>Depósitos SPEI</td>
                <td>Conciliación previa</td>
                <td className="dl-pos">Martes y Viernes</td>
              </tr>
            </tbody>
          </table>
          <div className="dl-actions">
            <Link to="/deliapp/repartidor" className="dl-soft">Registrarme como repartidor &rarr;</Link>
            <Link to="/deliapp/app-repartidor" className="dl-soft">Descargar App Repartidor (QR) &rarr;</Link>
          </div>
        </article>

        <article className="dl-card" style={{ borderTop: '5px solid #f8df2d' }}>
          <div className="dl-actions" style={{ justifyContent: 'space-between', marginTop: 0 }}>
            <span className="dl-overline"><Store size={15} /> VENTANA RESTAURANTES FUNDADORES</span>
            <DeliBowlMark size={28} />
          </div>
          <h2>Tu cocina, tu precio: conoce tus planes</h2>
          <p className="dl-note">
            Condiciones de lanzamiento propuestas, pendientes de habilitación de pagos:
          </p>
          <dl className="dl-dl">
            <div><dt>Plan base</dt><dd>0% sobre platillos</dd></div>
            <div><dt>Plan C opcional (5% + IVA)</dt><dd>Tope anual $3,600 + IVA ($4,176 total)</dd></div>
            <div><dt>Anual Fundador (precio base)</dt><dd>$3,600 + IVA ($4,176 total)</dd></div>
            <div><dt>Primeros 1,000 negocios verificados</dt><dd>$1,440 + IVA ($1,670.40 total)</dd></div>
            <div><dt>Liquidación programada</dt><dd>Martes y viernes · previa conciliación</dd></div>
          </dl>
          <div className="dl-actions">
            <Link to="/deliapp/negocios" className="dl-soft">Apartar lugar de fundador &rarr;</Link>
          </div>
        </article>
      </div>

      {/* Escalonamiento Comercial México 2027 (1,000 al 60% · Empresas) */}
      <section className="dl-card" style={{ borderTop: '5px solid #D51B4B' }}>
        <span className="dl-overline"><Sparkles size={15} /> PROGRAMA DE LANZAMIENTO MÉXICO 2027 · POR LOCAL INDEPENDIENTE</span>
        <h2>Escalonamiento de anualidades y canal Geobooker Empresas</h2>
        <p className="dl-note">
          Beneficio aplicable <strong>por negocio o local independiente</strong> (con opción de aparecer en el mapa principal de Geobooker). Las <strong>cadenas grandes y franquicias</strong> acceden a paquetes corporativos por volumen y alianzas comerciales.
        </p>
        <table className="dl-table">
          <thead>
            <tr>
              <th>Tramo de registro en México</th>
              <th>Descuento anual</th>
              <th>Anualidad estimada</th>
              <th>Condición</th>
            </tr>
          </thead>
          <tbody>
            {LAUNCH_2027_TIERS.map((tier) => (
              <tr key={tier.code}>
                <td><strong>{tier.range}</strong></td>
                <td className="dl-pos">{tier.discountPct}%</td>
                <td className="dl-pos">{formatMXN(tier.annualCents)} + IVA / año · Total {formatMXN(tier.totalCents)}</td>
                <td>{tier.summary}</td>
              </tr>
            ))}
            <tr>
              <td><strong>Cadenas grandes y franquicias</strong></td>
              <td>A medida</td>
              <td><strong>Geobooker Empresas</strong></td>
              <td>Paquetes de volumen específico y alianzas comerciales. <Link to="/enterprise/contact">Contactar Empresas &rarr;</Link></td>
            </tr>
          </tbody>
        </table>
      </section>

      <DeliSharePanel />

      {/* Plan de lanzamiento en 3 oleadas */}
      <section className="dl-card">
        <h2><Sparkles size={20} /> Plan de lanzamiento hiperlocal en 3 oleadas</h2>
        <div className="dl-grid">
          {LAUNCH_WAVES.map((w) => (
            <div key={w.wave} className="dl-subbox">
              <span className="dl-overline">{w.wave}</span>
              <h3>{w.title}</h3>
              <p className="dl-note">{w.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <DeliScopeCard />

      {/* Biblioteca de posts y anuncios copiables a 1 clic */}
      <section className="dl-card">
        <div className="dl-actions" style={{ justifyContent: 'space-between', marginTop: 0 }}>
          <h2><Megaphone size={20} /> Posts y guiones · verificar antes de publicar</h2>
          <div className="dl-actions" style={{ marginTop: 0 }}>
            {['Todos', 'Repartidores', 'Restaurantes', 'Clientes', 'Mostrador'].map((tab) => (
              <button
                key={tab}
                type="button"
                className={filter === tab ? 'dl-btn-yellow' : 'dl-soft'}
                onClick={() => setFilter(tab)}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="dl-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))' }}>
          {visiblePosts.map((post) => (
            <article key={post.id} className="dl-order" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <span className="dl-overline">{post.audience} · {post.channel}</span>
                <h3>{post.title}</h3>
                <pre
                  style={{
                    whiteSpace: 'pre-wrap',
                    fontFamily: 'inherit',
                    fontSize: '0.88rem',
                    lineHeight: 1.45,
                    background: '#fbf9f1',
                    border: '1px solid #e5dfd2',
                    borderRadius: 10,
                    padding: 12,
                    margin: '10px 0'
                  }}
                >
                  {post.body}
                </pre>
              </div>
              <button
                type="button"
                className={copiedId === post.id ? 'dl-btn-yellow' : ''}
                onClick={() => handleCopy(post.id, post.body)}
              >
                {copiedId === post.id ? (
                  <>
                    <Check size={16} /> ¡Texto copiado!
                  </>
                ) : (
                  <>
                    <Copy size={16} /> Copiar texto para publicar
                  </>
                )}
              </button>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}
