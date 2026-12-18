import React, { useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Check, Copy, Download, ExternalLink, QrCode, Share2, Store } from 'lucide-react';

export default function DeliMerchantShareKit({ merchant }) {
  const qrWrapRef = useRef(null);
  const [copiedMode, setCopiedMode] = useState('');
  const [customNote, setCustomNote] = useState(
    `¡Ya puedes consultar ${merchant?.branch_name || 'nuestro menú'} en GeoBooker y DeliApp!`
  );

  if (!merchant) return null;

  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://geobooker.com.mx';

  const businessCanonical = merchant.business_id
    ? `${origin}/business/${merchant.business_id}?utm_source=comercio&utm_medium=share&utm_campaign=ficha_negocio`
    : `${origin}/deliapp?utm_source=comercio&utm_medium=share&utm_campaign=ficha_negocio`;

  const menuActive = Boolean(merchant.kitchen_open && merchant.status === 'approved');
  const menuCanonical = `${origin}/deliapp?merchant=${encodeURIComponent(merchant.id)}&utm_source=comercio&utm_medium=qr_mesa&utm_campaign=menu_deliapp`;

  const activeUrl = menuActive ? menuCanonical : businessCanonical;

  const copyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(key);
      setTimeout(() => setCopiedMode(''), 2000);
    } catch {
      setCopiedMode('');
    }
  };

  const handleSystemShare = async (title, url) => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, text: customNote, url });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await copyText('system', `${customNote} ${url}`);
  };

  const downloadQr = () => {
    const canvas = qrWrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `qr-deliapp-${(merchant.branch_name || 'sucursal').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
  };

  const badgeHtml = `<a href="${activeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;background:#f8df2d;color:#1b1741;font-family:sans-serif;font-weight:800;text-decoration:none;">Ver menú en DeliApp by GeoBooker →</a>`;

  return (
    <section className="dl-card" aria-label="Compartir mi negocio y mi menú" style={{ marginTop: 14 }}>
      <h2><Store size={19} /> Compartir mi negocio y mi menú</h2>
      <p className="dl-note">
        Difunde tu ficha verificada de GeoBooker y tu menú en mesas, empaques, WhatsApp y redes. Revisa el texto antes de enviarlo.
      </p>

      <label style={{ marginTop: 8 }}>
        Mensaje editable antes de compartir
        <input
          type="text"
          value={customNote}
          maxLength={180}
          onChange={(e) => setCustomNote(e.target.value)}
        />
      </label>

      <div className="dl-actions" style={{ marginTop: 12 }}>
        <button type="button" className="dl-soft" onClick={() => copyText('biz', businessCanonical)}>
          {copiedMode === 'biz' ? <><Check size={15} /> Enlace copiado</> : <><Copy size={15} /> Compartir mi negocio</>}
        </button>

        {menuActive ? (
          <button type="button" className="dl-btn-yellow" onClick={() => handleSystemShare(merchant.branch_name, menuCanonical)}>
            <Share2 size={15} /> Compartir mi menú
          </button>
        ) : (
          <span className="dl-note" style={{ alignSelf: 'center' }}>
            «Compartir mi menú» directo para pedidos se activa cuando tu cocina esté abierta y aprobada.
          </span>
        )}
      </div>

      <div className="dl-subbox" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', marginTop: 14 }}>
        <div ref={qrWrapRef} style={{ background: '#fff', padding: 10, borderRadius: 12, border: '1px solid #e5dfd2' }}>
          <QRCodeCanvas value={activeUrl} size={116} bgColor="#ffffff" fgColor="#1b1741" includeMargin />
        </div>
        <div style={{ flex: '1 1 240px' }}>
          <strong><QrCode size={15} style={{ display: 'inline', verticalAlign: '-2px' }} /> QR para mesas, empaques y mostrador</strong>
          <p className="dl-note" style={{ margin: '4px 0 10px' }}>
            Lleva al cliente a tu ficha o menú canónico aunque no tenga la app instalada.
          </p>
          <div className="dl-actions" style={{ marginTop: 0 }}>
            <button type="button" className="dl-soft" onClick={downloadQr}>
              <Download size={15} /> Descargar QR PNG
            </button>
            <button type="button" className="dl-soft" onClick={() => copyText('badge', badgeHtml)}>
              {copiedMode === 'badge' ? <><Check size={15} /> Distintivo copiado</> : <><ExternalLink size={15} /> Copiar distintivo web</>}
            </button>
          </div>
        </div>
      </div>

      <p className="dl-note" style={{ marginTop: 10 }}>
        <strong>Perfiles oficiales externos:</strong> puedes enlazar esta misma URL canónica en Google Business Profile, Bing Places y Apple Business Connect sin crear ubicaciones virtuales.
      </p>
    </section>
  );
}
