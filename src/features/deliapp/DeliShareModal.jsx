import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Check, Copy, Facebook, MessageCircle, Share2, X } from 'lucide-react';
import { DeliBowlMark } from './DeliBrand';

const SHARE_PRESETS = {
  explorar: {
    label: 'Explorar DeliApp (General)',
    title: 'Explora DeliApp by GeoBooker',
    text: 'Descubre DeliApp by GeoBooker: comida y envíos locales a precio real de mostrador, pago en efectivo o SPEI, entrega segura con PIN y mejores condiciones para repartidores y negocios de tu zona. Explóralo aquí:'
  },
  repartidores: {
    label: 'Invitar Repartidores ($36+ / Mar y Vie)',
    title: 'Reparte con DeliApp by GeoBooker',
    text: '¿Repartes en moto o bici? En DeliApp by GeoBooker ganas desde $36 MXN en viajes cortos, $6/km adicional, $1.50/min de espera en cocina, 100% de tus propinas íntegras y pagos SPEI martes y viernes. Explora y regístrate aquí:'
  },
  negocios: {
    label: 'Invitar Negocios (1,000 gratis 2027)',
    title: 'Registra tu negocio en DeliApp by GeoBooker',
    text: 'Los primeros 1,000 negocios registrados en México tienen anualidad GRATIS desde el 1 de enero de 2027 + opción de aparecer en el mapa de GeoBooker (después 50% y 25% de descuento). Deja de pagar 30% de comisión. Explora aquí:'
  }
};

export function DeliSharePanel({ onClose = null }) {
  const [presetKey, setPresetKey] = useState('explorar');
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://geobooker.com.mx';
  const shareUrl = `${origin}/deliapp/lanzamiento`;
  const preset = SHARE_PRESETS[presetKey];
  const fullMessage = `${preset.text} ${shareUrl}`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(fullMessage)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(preset.text)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleNativeShare = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({
          title: preset.title,
          text: preset.text,
          url: shareUrl,
          dialogTitle: 'Compartir DeliApp by GeoBooker'
        });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: preset.title,
          text: preset.text,
          url: shareUrl
        });
        return;
      }
      await handleCopy();
    } catch {
      // User cancelled share sheet
    }
  };

  return (
    <section className="dl-card" aria-label="Compartir DeliApp by GeoBooker">
      <div className="dl-actions" style={{ justifyContent: 'space-between', marginTop: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <DeliBowlMark size={30} />
          <div>
            <span className="dl-overline"><Share2 size={14} /> COMPARTIR DELIAPP</span>
            <h2 style={{ margin: '2px 0 0' }}>Comparte el enlace para explorar DeliApp</h2>
          </div>
        </div>
        {onClose && (
          <button type="button" className="dl-soft" onClick={onClose} aria-label="Cerrar ventana de compartir">
            <X size={18} />
          </button>
        )}
      </div>

      <p className="dl-note">
        Ideal para clientes, repartidores y dueños de negocio: envía un enlace directo a las ventajas comerciales y estratégicas de <strong>DeliApp by GeoBooker</strong>.
      </p>

      <div className="dl-actions">
        {Object.entries(SHARE_PRESETS).map(([k, item]) => (
          <button
            key={k}
            type="button"
            className={presetKey === k ? 'dl-btn-yellow' : 'dl-soft'}
            onClick={() => setPresetKey(k)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="dl-subbox" style={{ marginTop: 12 }}>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>{fullMessage}</p>
      </div>

      <div className="dl-actions">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="dl-soft"
          style={{ background: '#dcfce7', color: '#14532d' }}
        >
          <MessageCircle size={16} /> Compartir por WhatsApp
        </a>
        <a
          href={facebookHref}
          target="_blank"
          rel="noopener noreferrer"
          className="dl-soft"
          style={{ background: '#dbeafe', color: '#1e3a8a' }}
        >
          <Facebook size={16} /> Compartir en Facebook
        </a>
        <button type="button" className="dl-btn-yellow" onClick={handleNativeShare}>
          <Share2 size={16} /> Compartir enlace
        </button>
        <button type="button" className="dl-soft" onClick={handleCopy}>
          {copied ? <><Check size={16} /> ¡Enlace copiado!</> : <><Copy size={16} /> Copiar mensaje y link</>}
        </button>
      </div>
    </section>
  );
}

export default function DeliShareModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compartir DeliApp by GeoBooker"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(27, 23, 65, 0.6)',
        display: 'grid',
        placeItems: 'center',
        padding: 16
      }}
      onClick={onClose}
    >
      <div style={{ width: '100%', maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
        <DeliSharePanel onClose={onClose} />
      </div>
    </div>
  );
}
