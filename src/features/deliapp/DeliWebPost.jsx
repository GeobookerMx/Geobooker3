import React from 'react';
import { Link } from 'react-router-dom';
import { Bike, Calculator, LogIn, Store, UserPlus } from 'lucide-react';

const POST_CONFIG = {
  negocios: {
    overline: 'RESTAURANTES Y COMERCIOS LOCALES · DELIAPP',
    title: '¿Qué se cocina hoy en tu barrio?',
    body: 'Haz que tus vecinos descubran tu especialidad. Sube fotos de tus platillos, fija tus precios y actualiza el menú cuando algo se agote. Crea tu cuenta y completa la ficha de tu restaurante para solicitar la activación.',
    image: '/images/deliapp/deliapp-post-restaurante.webp',
    imageAlt: 'Más clientes para tu negocio con DeliApp by GeoBooker',
    primaryLabel: 'Registrar mi restaurante',
    primaryTo: '/signup?next=%2Fdeliapp%2Fnegocios',
    PrimaryIcon: Store,
    secondaryLabel: 'Consultar tarifas',
    secondaryTo: '/deliapp/tarifas',
    loginTo: '/login?next=%2Fdeliapp%2Fnegocios',
    note: 'Condiciones comerciales vigentes y elegibilidad del programa México 2027 sujetas a disponibilidad.'
  },
  repartidor: {
    overline: 'REPARTIDORES INDEPENDIENTES · DELIAPP',
    title: '¿Cuánto te deja cada entrega?',
    body: 'Compara el pago y la distancia antes de aceptar. Usa el simulador y descuenta tus gastos de gasolina y mantenimiento para estimar cuánto te quedaría. El resultado varía según la ruta y la demanda.',
    image: '/images/deliapp/deliapp-post-repartidor.webp',
    imageAlt: 'Entregas rápidas y sin complicaciones con DeliApp by GeoBooker',
    primaryLabel: 'Quiero repartir',
    primaryTo: '/signup?next=%2Fdeliapp%2Frepartidor',
    PrimaryIcon: Bike,
    secondaryLabel: 'Simular ganancias',
    secondaryTo: '/deliapp/tarifas',
    loginTo: '/login?next=%2Fdeliapp%2Frepartidor',
    note: 'El simulador descuenta únicamente los gastos que captures y retenciones estimadas; considera por separado datos móviles y equipo.'
  }
};

/**
 * Displays a single role-specific campaign post strictly for unauthenticated web visitors
 * once auth session resolution finishes. Hidden on native apps, invites, panels, and active sessions.
 */
export default function DeliWebPost({ role, isNative = false, isInvitePreview = false, authLoading = false, userId = null }) {
  if (isNative || isInvitePreview || authLoading || userId) return null;
  const post = POST_CONFIG[role];
  if (!post) return null;
  const { PrimaryIcon } = post;

  return (
    <article className="dl-web-post" aria-label={post.title}>
      <div className="dl-web-post-media">
        <img src={post.image} alt={post.imageAlt} loading="eager" width="512" height="512" />
      </div>
      <div className="dl-web-post-copy">
        <span className="dl-overline">{post.overline}</span>
        <h2>{post.title}</h2>
        <p>{post.body}</p>
        <div className="dl-actions">
          <Link to={post.primaryTo} className="dl-quick-cta">
            <UserPlus size={16} /> <PrimaryIcon size={16} /> {post.primaryLabel}
          </Link>
          <Link to={post.secondaryTo} className="dl-soft">
            <Calculator size={16} /> {post.secondaryLabel}
          </Link>
          <Link to={post.loginTo} className="dl-soft">
            <LogIn size={16} /> Ya tengo cuenta
          </Link>
        </div>
        <small className="dl-note">{post.note}</small>
      </div>
    </article>
  );
}
