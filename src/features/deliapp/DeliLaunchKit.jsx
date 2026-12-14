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
    body: `🛵 ¿Repartes en moto o bici y te cansaste de ofertas de $25 pesos y comisiones ocultas?\n\nLlega DeliApp by GeoBooker a tu zona:\n✅ $36 MXN garantizados en viajes cortos (hasta 2 km)\n✅ $6/km adicional + $4/km de acercamiento\n✅ $1.50/min si te hacen esperar en cocina después de 5 min\n✅ 100% de tus propinas íntegras\n✅ Depósitos SPEI directo a tu CLABE cada MARTES y VIERNES\n✅ Sin castigos por rechazar ofertas\n\nRegistra tu perfil hoy mismo en:\n👉 https://geobooker.com.mx/deliapp/repartidor`
  },
  {
    id: 'courier-reel',
    audience: 'Repartidores',
    channel: 'TikTok / Reels (20 seg)',
    title: 'Guion corto de alto impacto',
    body: `[Escena 1 - 0:00 a 0:05] "¿Te ha tocado esperar 20 minutos en un restaurante para ganar $28 pesos?"\n[Escena 2 - 0:05 a 0:12] "En DeliApp by GeoBooker ganas desde $36 pesos en rutas cortas, te pagamos $1.50 por cada minuto extra de espera y el 100% de tu propina es tuya."\n[Escena 3 - 0:12 a 0:20] "Además te depositamos dos veces por semana —martes y viernes— directo a tu CLABE. Entra al enlace en nuestro perfil y regístrate como repartidor fundador."`
  },
  {
    id: 'merchant-wa',
    audience: 'Restaurantes',
    channel: 'WhatsApp Business (prospección)',
    title: 'Mensaje directo para dueños de restaurante',
    body: `Hola 👋 Te saluda el equipo de GeoBooker.\n\nEstamos abriendo el grupo de los *primeros 30 restaurantes fundadores* de *DeliApp by GeoBooker* en tu zona.\n\nA diferencia de las apps que cobran 25% a 35% por pedido (y te obligan a subir tus precios), en DeliApp:\n• Alta web gratuita y sin plazo forzoso\n• Plan C Híbrido: solo 5% sobre alimentos entregados, TOPADO a $3,600 MXN al año (IVA incluido). Al llegar al tope, pagas 0% el resto del año\n• Bono Fundadores: hasta $600 MXN o 60 días bonificados\n• Liquidación semanal SPEI cada miércoles\n• Tus clientes pagan precios de mostrador\n\n¿Te comparto el enlace de 3 minutos para apartar tu lugar entre los 30 fundadores? 👉 https://geobooker.com.mx/deliapp/negocios`
  },
  {
    id: 'merchant-fb',
    audience: 'Restaurantes',
    channel: 'Facebook / Instagram',
    title: 'Comparativa 5% topado vs. 30% tradicional',
    body: `🍽️ Dueño de restaurante, cocina económica o cafetería: haz cuentas.\n\nSi vendes $20,000 al mes en apps tradicionales al 30%, regalas $72,000 MXN al año en comisiones.\n\nCon DeliApp by GeoBooker (Plan C Híbrido):\n💛 Pagas 5% sobre venta entregada, con un TOPE ANUAL de $3,600 MXN (IVA incluido)\n💛 Después del tope, tu comisión es 0% el resto del año\n💛 Ahorras más de $68,000 MXN al año y vendes a precio real de mostrador\n💛 Primeros 30 fundadores reciben hasta $600 MXN o 60 días bonificados\n\nRegistra tu sucursal hoy:\n👉 https://geobooker.com.mx/deliapp/negocios`
  },
  {
    id: 'client-ads',
    audience: 'Clientes',
    channel: 'Google Ads / Meta Ads (radio 3 km)',
    title: 'Anuncio local — Precios de mostrador',
    body: `Título 1: Pide comida local a precio de mostrador\nTítulo 2: DeliApp by GeoBooker · Efectivo o SPEI\nDescripción: Apoya a los restaurantes de tu colonia sin sobreprecios inflados. Paga en efectivo o transferencia, recibe con PIN de seguridad y propina 100% íntegra al repartidor.\nURL: https://geobooker.com.mx/deliapp`
  },
  {
    id: 'qr-counter',
    audience: 'Mostrador',
    channel: 'Volante / Calcomanía QR en restaurante',
    title: 'Texto para exhibidor de caja',
    body: `¿Te gustó nuestra comida? 😋\nPídela directo a domicilio al MISMO PRECIO de mostrador en DeliApp by GeoBooker.\nEscanea este QR · Paga en efectivo o SPEI · Entrega segura con PIN.`
  }
];

const LAUNCH_WAVES = [
  {
    wave: 'Oleada 1 · Semanas 1–2',
    title: 'Concentrar 15 a 30 restaurantes fundadores en un solo cuadrante',
    detail:
      'Enfoca la captación en una zona densa (ej. Coacalco Centro / Villa de las Flores) ofreciendo el bono Fundadores ($600 o 60 días) y el ahorro del Plan C frente al 30% de otras apps.'
  },
  {
    wave: 'Oleada 2 · Semanas 2–3',
    title: 'Activar 20 a 40 repartidores locales verificados',
    detail:
      'Publica los posts de pago garantizado ($36 base + $1.50/min espera + depósitos martes y viernes) en grupos locales de motos/bicis y aprueba sus expedientes en /admin/deliapp.'
  },
  {
    wave: 'Oleada 3 · Semana 4 en adelante',
    title: 'Encender demanda local con QR en mostrador y anuncios a 3 km',
    detail:
      'Coloca exhibidores QR en los restaurantes fundadores y corre campañas geolocalizadas destacando precios reales de mostrador + pago en efectivo o SPEI.'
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
        <h1>Argumentos ganadores y posts listos para crecer</h1>
        <p>
          Material comercial oficial para atraer <strong>repartidores</strong> y{' '}
          <strong>restaurantes fundadores</strong> destacando tus ventajas reales frente a Uber Eats, DiDi Food y Rappi.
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
          <h2>Gana más por cada entrega y cobra martes y viernes</h2>
          <table className="dl-table">
            <thead>
              <tr>
                <th>Concepto</th>
                <th>Apps tradicionales</th>
                <th>DeliApp</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Viaje corto (≤ 2 km)</td>
                <td>$25 – $35</td>
                <td className="dl-pos">$36 fijos</td>
              </tr>
              <tr>
                <td>Km adicional</td>
                <td>$3.50 – $7 opaco</td>
                <td className="dl-pos">$6.00/km</td>
              </tr>
              <tr>
                <td>Espera en cocina (&gt;5 min)</td>
                <td>Casi nunca pagada</td>
                <td className="dl-pos">$1.50/min</td>
              </tr>
              <tr>
                <td>Propinas</td>
                <td>Variable</td>
                <td className="dl-pos">100% íntegras</td>
              </tr>
              <tr>
                <td>Depósitos SPEI</td>
                <td>1 vez / semana</td>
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
          <h2>Deja de regalar el 30% de tus ventas en comisiones</h2>
          <p className="dl-note">
            Ejemplo real con <strong>$20,000 MXN/mes</strong> en ventas a domicilio:
          </p>
          <dl className="dl-dl">
            <div><dt>Apps tradicionales (30% mensual)</dt><dd className="dl-neg">$72,000 MXN / año</dd></div>
            <div><dt>DeliApp Plan C (5% con tope anual IVA incl.)</dt><dd className="dl-pos">Máximo $3,600 MXN / año</dd></div>
            <div><dt><strong>Ahorro anual para tu restaurante</strong></dt><dd className="dl-pos"><strong>$68,400 MXN / año</strong></dd></div>
            <div><dt>Promo primeros 30 fundadores</dt><dd>Hasta $600 MXN o 60 días gratis</dd></div>
            <div><dt>Liquidación semanal SPEI</dt><dd>Corte domingo · Depósito miércoles</dd></div>
          </dl>
          <div className="dl-actions">
            <Link to="/deliapp/negocios" className="dl-soft">Apartar lugar de fundador &rarr;</Link>
          </div>
        </article>
      </div>

      {/* Escalonamiento Comercial México 2027 (1,000 gratis · 50% · 25% · Empresas) */}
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
                <td className="dl-pos">{tier.annualCents === 0 ? 'GRATIS (desde 1 ene 2027)' : `${formatMXN(tier.annualCents)} / año`}</td>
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
          <h2><Megaphone size={20} /> Posts, guiones y anuncios listos para publicar</h2>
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
