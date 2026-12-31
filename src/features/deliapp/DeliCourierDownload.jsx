import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Bike,
  CheckCircle2,
  Download,
  LocateFixed,
  Share,
  Smartphone,
  Wallet
} from 'lucide-react';

/**
 * Dedicated download & install page for DeliApp Repartidor (/deliapp/app-repartidor).
 * Supports immediate 1-tap PWA installation on Android/Chrome, clear 2-step Safari install on iOS,
 * live scannable QR code for desktop visitors, and store-ready links for native iOS/Android builds.
 */
export default function DeliCourierDownload() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installStatus, setInstallStatus] = useState('');

  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://geobooker.com.mx';
  const courierAppUrl = `${origin}/deliapp/repartidor`;

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      setInstallStatus(
        'En Android (Chrome): toca el menú ⋮ arriba a la derecha y elige «Instalar app» o «Agregar a pantalla principal». En iPhone (Safari): toca Compartir y «Agregar a inicio».'
      );
      return;
    }
    try {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setInstallStatus('¡Listo! DeliApp Repartidor se está instalando en tu pantalla principal.');
      } else {
        setInstallStatus('Puedes instalarla cuando gustes desde este botón o el menú de tu navegador.');
      }
      setDeferredPrompt(null);
    } catch {
      setInstallStatus('Abre el menú de tu navegador y elige «Instalar app».');
    }
  };

  return (
    <section aria-label="Descargar App DeliApp Repartidor">
      <div className="dl-heading">
        <span className="dl-overline">
          <Smartphone size={15} /> APP GEOBOOKER REPARTIDOR · ANDROID E IOS
        </span>
        <h1>Lleva DeliApp Repartidor en tu teléfono</h1>
        <p>
          Instala la app en tu pantalla principal en segundos para recibir ofertas con pago claro, navegar con GPS y cobrar <strong>martes y viernes</strong> directo a tu CLABE.
        </p>
      </div>

      <div className="dl-econ-grid">
        <section className="dl-card" style={{ borderTop: '5px solid #5052b3' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
            <img
              src="/images/deliapp-icon-192.png"
              alt="Ícono oficial DeliApp by GeoBooker"
              width="76"
              height="76"
              style={{ borderRadius: 18, border: '1px solid #e5dfd2', background: '#fff' }}
            />
            <div>
              <span className="dl-overline">VERSIÓN MÓVIL OFICIAL</span>
              <h2 style={{ margin: '2px 0' }}>Geobooker Repartidor</h2>
              <small className="dl-note">Acceso rápido · Pantalla completa · Sin ocupar memoria extra</small>
            </div>
          </div>

          <div className="dl-actions">
            <button type="button" className="dl-btn-yellow" onClick={handleInstallClick} style={{ width: '100%' }}>
              <Download size={18} /> Instalar App en mi teléfono ahora
            </button>
            <Link to="/deliapp/repartidor" className="dl-soft" style={{ width: '100%', justifyContent: 'center' }}>
              <Bike size={17} /> Ir a mi registro / consola de repartidor
            </Link>
          </div>

          {installStatus && <p role="status" className="dl-msg" style={{ marginTop: 12 }}>{installStatus}</p>}

          <div className="dl-grid" style={{ marginTop: 16 }}>
            <div className="dl-subbox">
              <strong>En Android (Chrome)</strong>
              <ol className="dl-note" style={{ paddingLeft: 18, margin: '6px 0 0' }}>
                <li>Toca <strong>«Instalar App»</strong> arriba (o el menú <strong>⋮</strong> de Chrome).</li>
                <li>Confirma <strong>«Instalar»</strong> para tener el ícono en tu pantalla.</li>
              </ol>
            </div>
            <div className="dl-subbox">
              <strong><Share size={14} /> En iPhone (Safari)</strong>
              <ol className="dl-note" style={{ paddingLeft: 18, margin: '6px 0 0' }}>
                <li>Abre esta página en <strong>Safari</strong> y toca el botón <strong>Compartir</strong>.</li>
                <li>Elige <strong>«Agregar a inicio»</strong> y confirma <strong>Agregar</strong>.</li>
              </ol>
            </div>
          </div>

          <div className="dl-subbox" style={{ marginTop: 12 }}>
            <strong>Tiendas nativas (Google Play y App Store):</strong>
            <p className="dl-note" style={{ marginBottom: 0 }}>
              El empaquetado nativo dedicado (<code>com.geobooker.deliapp.repartidor</code>) se encuentra en preparación para tiendas. Mientras tanto, la versión instalable te da acceso completo inmediato a ofertas, GPS, QR y PIN.
            </p>
          </div>
        </section>

        <section className="dl-card" style={{ textAlign: 'center', borderTop: '5px solid #f8df2d' }}>
          <span className="dl-overline" style={{ justifyContent: 'center' }}>ESCANEA DESDE TU CELULAR</span>
          <h2>Abre el registro y la app en tu móvil</h2>
          <p className="dl-note">
            Apunta la cámara de tu teléfono a este código QR para abrir directo <strong>DeliApp Repartidor</strong>:
          </p>
          <div
            style={{
              display: 'inline-block',
              padding: 18,
              background: '#fff',
              borderRadius: 18,
              border: '2px solid #f8df2d',
              margin: '10px auto 14px'
            }}
          >
            <QRCodeSVG value={courierAppUrl} size={196} bgColor="#ffffff" fgColor="#1b1741" level="M" />
          </div>
          <p className="dl-note">
            Enlace directo: <code>{courierAppUrl}</code>
          </p>

          <div className="dl-subbox" style={{ textAlign: 'left', marginTop: 16 }}>
            <strong>Qué incluye tu app de repartidor:</strong>
            <ul className="dl-note" style={{ paddingLeft: 18, margin: '8px 0 0' }}>
              <li><CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> <strong>$36 MXN base prevista</strong> en viajes cortos (≤ 2 km) + $9/km adicional + $1.50/min espera.</li>
              <li><LocateFixed size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> <strong>GPS bajo demanda</strong> y apertura directa en Google Maps (sin gastar tu batería 24/7).</li>
              <li><Wallet size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> <strong>100% de tus propinas íntegras</strong> y depósitos SPEI cada <strong>martes y viernes</strong>.</li>
            </ul>
          </div>
        </section>
      </div>
    </section>
  );
}
