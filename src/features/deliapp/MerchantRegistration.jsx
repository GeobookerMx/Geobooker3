import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { Building2, Clock, FileText, Plus, ShieldCheck, Sparkles, Store, Trash2, Upload } from 'lucide-react';
import { MEXICO_LOCATIONS } from './mexicoLocations';
import { getWhatsAppLink } from '../../config/contacts';

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const DOC_OPTIONS = [
  { key: 'store_cover', label: 'Portada / fachada del local', accept: 'image/jpeg,image/png,image/webp' },
  { key: 'menu_pdf', label: 'Menú oficial en PDF o imagen', accept: 'application/pdf,image/jpeg,image/png,image/webp' },
  { key: 'dish_photo', label: 'Fotografía de platillo estrella', accept: 'image/jpeg,image/png,image/webp' },
  { key: 'promo_banner', label: 'Promoción o banner (opcional)', accept: 'image/jpeg,image/png,image/webp' },
  { key: 'constancia_fiscal', label: 'Constancia de situación fiscal (opcional)', accept: 'application/pdf,image/jpeg,image/png' }
];

const CITIES = MEXICO_LOCATIONS;

export default function MerchantRegistration({
  act,
  busy,
  userBusinesses = [],
  existingMerchant = null,
  initialBusinessId = '',
  initialPrivateKitchen = false,
  isAuthenticatedMode = false,
  onRealSubmit = null,
  onOpenQuickRegister = null,
  defaultBranchName = 'Comal de la casa'
}) {
  const navigate = useNavigate();
  const isWeb = !Capacitor.isNativePlatform();

  const [publicationMode, setPublicationMode] = useState('food');
  const [form, setForm] = useState({
    id: existingMerchant?.id || null,
    businessId: existingMerchant?.business_id || initialBusinessId || '',
    contactName: existingMerchant?.contact_name || '',
    contactEmail: existingMerchant?.contact_email || '',
    contactPhone: existingMerchant?.contact_phone || '',
    branchName: existingMerchant?.branch_name || '',
    operationalAddress: existingMerchant?.operational_address || '',
    city: existingMerchant?.city || 'Coacalco de Berriozábal',
    cuisineType: existingMerchant?.cuisine_type || 'Restaurante',
    legalEntityType: existingMerchant?.legal_entity_type || 'persona_fisica',
    legalName: existingMerchant?.legal_name || '',
    taxIdRfc: existingMerchant?.tax_id_rfc || '',
    payoutClabeLast4: existingMerchant?.payout_clabe_last4 || '',
    prepTimeMinutes: existingMerchant?.prep_time_minutes || 25,
    deliveryRadiusKm: existingMerchant?.delivery_radius_km || 5,
    isPrivateKitchen: existingMerchant ? Boolean(existingMerchant.is_private_kitchen) : initialPrivateKitchen,
    syncToGeobookerMap: existingMerchant ? !existingMerchant.is_private_kitchen : !initialPrivateKitchen,
    latitude: '',
    longitude: '',
    onMap: Boolean(existingMerchant?.show_public_pin),
    open: Boolean(existingMerchant?.kitchen_open),
    privacyAccepted: false
  });
  const [geoMsg, setGeoMsg] = useState('');

  const [menuItems, setMenuItems] = useState([
    { name: 'Platillo principal', category: 'Platillos', priceMxn: '85', description: '' }
  ]);
  const [files, setFiles] = useState({});
  const [fileError, setFileError] = useState('');

  useEffect(() => {
    if (!form.businessId || !userBusinesses.length) return;
    const match = userBusinesses.find((b) => b.id === form.businessId);
    if (!match) return;
    setForm((prev) => ({
      ...prev,
      branchName: prev.branchName === defaultBranchName || !prev.branchName ? match.name : prev.branchName,
      operationalAddress: prev.operationalAddress || match.address || '',
      contactPhone: prev.contactPhone || match.phone || match.whatsapp || ''
    }));
  }, [form.businessId, userBusinesses, defaultBranchName]);

  const update = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleFilePick = (docKey, event) => {
    setFileError('');
    const file = event.target.files?.[0];
    if (!file) return;
    const allowed = docKey === 'constancia_fiscal'
      ? ['application/pdf', 'image/jpeg', 'image/png']
      : ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type) || file.size > MAX_FILE_BYTES) {
      setFileError('Archivo inválido o mayor a 8 MiB.');
      event.target.value = '';
      return;
    }
    setFiles((prev) => ({ ...prev, [docKey]: file }));
  };

  const addMenuItem = () => {
    if (menuItems.length >= 10) return;
    setMenuItems((prev) => [...prev, { name: '', category: 'Platillos', priceMxn: '', description: '' }]);
  };

  const updateMenuItem = (index, field, value) => {
    setMenuItems((prev) => prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)));
  };

  const removeMenuItem = (index) => {
    if (menuItems.length <= 1) return;
    setMenuItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (publicationMode === 'directory') {
      navigate('/business/register');
      return;
    }

    if (onRealSubmit) {
      await onRealSubmit({ form, menuItems, files });
      return;
    }

    await act({
      action: 'apply',
      onMap: form.isPrivateKitchen ? false : form.onMap,
      open: form.open,
      details: {
        branchName: form.branchName,
        cuisineType: form.cuisineType,
        isPrivateKitchen: form.isPrivateKitchen,
        menuCount: menuItems.filter((m) => m.name.trim()).length,
        attachedDocs: Object.keys(files)
      }
    });
  };

  return (
    <form className="dl-card" autoComplete="off" onSubmit={handleSubmit}>
      <h2><Store size={20} /> Registro de restaurante o negocio en DeliApp</h2>
      <p>
        Sube tu restaurante, cocina o comercio en minutos y empieza a recibir pedidos locales sin comisiones abusivas.
      </p>

      {isWeb && (
        <div className="dl-web-guide" aria-label="Guía fácil de registro en 3 pasos">
          <div className="dl-web-guide-head">
            <div>
              <span className="dl-quick-pill"><Sparkles size={13} /> GUÍA FÁCIL · SIN COMPLICACIONES</span>
              <h3>¡Registrar tu negocio es así de sencillo!</h3>
            </div>
            {onOpenQuickRegister && (
              <button type="button" className="dl-quick-trigger" onClick={onOpenQuickRegister}>
                <Sparkles size={15} /> Usar asistente rápido (2 min)
              </button>
            )}
          </div>
          <div className="dl-web-guide-steps">
            <div className="dl-web-guide-step">
              <span className="dl-web-guide-num">1</span>
              <div>
                <strong>Cuéntanos de tu local</strong>
                <p>Tu nombre, WhatsApp, nombre del negocio y ciudad. Si no tienes RFC o CLABE a la mano, déjalos vacíos por ahora.</p>
              </div>
            </div>
            <div className="dl-web-guide-step">
              <span className="dl-web-guide-num">2</span>
              <div>
                <strong>Pon al menos 1 platillo</strong>
                <p>Solo escribe el nombre y precio real de mostrador de tu platillo estrella. Después agregas todo tu menú.</p>
              </div>
            </div>
            <div className="dl-web-guide-step">
              <span className="dl-web-guide-num">3</span>
              <div>
                <strong>Envía y nosotros te activamos</strong>
                <p>Adjunta tus fotos (si ya las tienes), activa el pin gratis en el mapa de GeoBooker y listo.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="dl-subbox">
        <strong>Programa México 2027 (negocios independientes por local):</strong> primeros <strong>1,000 negocios</strong> = anualidad <strong>GRATIS</strong> desde el 1 de enero de 2027 · siguientes <strong>1,000</strong> = <strong>50% desc.</strong> · siguientes <strong>3,000</strong> = <strong>25% desc.</strong>{' '}
        (Cadenas grandes: <Link to="/enterprise/contact">Geobooker Empresas</Link>).{' '}
        <Link to="/deliapp/lanzamiento">Ver comparativa y kit comercial</Link>.
      </div>

      <label>
        Modalidad de publicación
        <select value={publicationMode} onChange={(e) => setPublicationMode(e.target.value)}>
          <option value="food">Vender comida con DeliApp (pedidos y menú)</option>
          <option value="directory">Sólo ficha en el directorio Geobooker</option>
        </select>
      </label>

      {publicationMode === 'directory' ? (
        <div className="dl-subbox">
          <p>
            Si solo quieres aparecer en el mapa y directorio de Geobooker sin recibir pedidos en DeliApp, usa el formulario principal de negocio.
          </p>
          <button type="button" onClick={() => navigate('/business/register')}>
            Ir a Registrar Negocio en Geobooker
          </button>
        </div>
      ) : (
        <>
          {userBusinesses.length > 0 && (
            <label>
              <Building2 size={15} /> Vincular con un negocio ya registrado en tu cuenta (recomendado)
              <select value={form.businessId} onChange={(e) => update('businessId', e.target.value)}>
                <option value="">Crear solicitud independiente / vincular después</option>
                {userBusinesses.map((biz) => (
                  <option key={biz.id} value={biz.id}>
                    {biz.name} ({biz.status || 'pending'})
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="dl-grid">
            <label>
              Nombre del titular o responsable
              <input required maxLength={90} value={form.contactName} onChange={(e) => update('contactName', e.target.value)} />
            </label>
            <label>
              Correo de contacto
              <input type="email" required maxLength={90} value={form.contactEmail} onChange={(e) => update('contactEmail', e.target.value)} />
            </label>
            <label>
              Celular / WhatsApp operativo
              <input type="tel" required maxLength={15} value={form.contactPhone} onChange={(e) => update('contactPhone', e.target.value)} />
              <small className="dl-note" style={{ marginTop: 4 }}>
                <a
                  href={getWhatsAppLink('humanSupport', `Hola GeoBooker, confirmo el WhatsApp de mi negocio "${form.branchName || 'Mi Restaurante'}" (${form.contactPhone || 'por confirmar'}) para alta en DeliApp.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: '#176249', fontWeight: 700 }}
                >
                  Validar WhatsApp de mi negocio con GeoBooker &rarr;
                </a>
              </small>
            </label>
          </div>

          <div className="dl-grid">
            <label>
              Nombre de la sucursal o cocina
              <input required maxLength={90} value={form.branchName} onChange={(e) => update('branchName', e.target.value)} />
            </label>
            <label>
              Tipo de cocina
              <select value={form.cuisineType} onChange={(e) => update('cuisineType', e.target.value)}>
                <option>Restaurante</option>
                <option>Cocina por encargo</option>
                <option>Cafetería</option>
                <option>Taquería / Antojitos</option>
                <option>Panadería / Repostería</option>
                <option>Food truck</option>
              </select>
            </label>
            <label>
              Ciudad / Municipio (escribe o selecciona)
              <input
                list="deliapp-merchant-cities"
                required
                maxLength={90}
                placeholder="Ej. Coacalco, Tecámac, CDMX…"
                value={form.city}
                onChange={(e) => update('city', e.target.value)}
              />
              <datalist id="deliapp-merchant-cities">
                {CITIES.map((city) => <option key={city} value={city} />)}
              </datalist>
            </label>
          </div>

          <label>
            Dirección operativa (privada si eliges cocina oculta)
            <input required maxLength={160} value={form.operationalAddress} onChange={(e) => update('operationalAddress', e.target.value)} />
          </label>

          <fieldset className="dl-fieldset">
            <legend>Visibilidad en el mapa principal de Geobooker (2ª entrada nativa)</legend>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(form.syncToGeobookerMap && !form.isPrivateKitchen)}
              disabled={form.isPrivateKitchen}
              className="dl-switch"
              onClick={() => update('syncToGeobookerMap', !form.syncToGeobookerMap)}
            >
              <span>
                <strong>Aparecer también con pin en el mapa de Geobooker</strong>
                <br />
                <small className="dl-note">
                  Crea automáticamente tu ficha en el directorio y mapa de Geobooker (sujeta a aprobación) sin llenar dos formularios.
                </small>
              </span>
              <b>{form.syncToGeobookerMap && !form.isPrivateKitchen ? 'Sí' : 'No'}</b>
            </button>

            {form.syncToGeobookerMap && !form.isPrivateKitchen && !form.businessId && (
              <div className="dl-subbox">
                <div className="dl-grid">
                  <label>
                    Latitud del local (opcional)
                    <input
                      placeholder="Ej. 19.6331"
                      value={form.latitude}
                      onChange={(e) => update('latitude', e.target.value)}
                    />
                  </label>
                  <label>
                    Longitud del local (opcional)
                    <input
                      placeholder="Ej. -99.1003"
                      value={form.longitude}
                      onChange={(e) => update('longitude', e.target.value)}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className="dl-soft"
                  onClick={() => {
                    if (!navigator?.geolocation) {
                      setGeoMsg('Tu navegador no soporta geolocalización; puedes escribir lat/lng o ajustar el pin luego.');
                      return;
                    }
                    setGeoMsg('Obteniendo ubicación del local…');
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        update('latitude', pos.coords.latitude.toFixed(6));
                        update('longitude', pos.coords.longitude.toFixed(6));
                        setGeoMsg('Coordenadas del pin capturadas correctamente.');
                      },
                      () => setGeoMsg('No se pudo obtener GPS; puedes continuar con tu dirección escrita.'),
                      { enableHighAccuracy: true, timeout: 8000 }
                    );
                  }}
                >
                  Capturar ubicación GPS actual para el pin del mapa
                </button>
                {geoMsg && <p className="dl-note">{geoMsg}</p>}
              </div>
            )}
          </fieldset>

          <div className="dl-grid">
            <label>
              <Clock size={14} /> Tiempo promedio de preparación (min)
              <input type="number" min="5" max="180" value={form.prepTimeMinutes} onChange={(e) => update('prepTimeMinutes', e.target.value)} />
            </label>
            <label>
              Radio máximo de entrega (km)
              <input type="number" min="1" max="30" step="0.5" value={form.deliveryRadiusKm} onChange={(e) => update('deliveryRadiusKm', e.target.value)} />
            </label>
            <label>
              Figura fiscal
              <select value={form.legalEntityType} onChange={(e) => update('legalEntityType', e.target.value)}>
                <option value="persona_fisica">Persona Física</option>
                <option value="persona_moral">Persona Moral</option>
              </select>
            </label>
          </div>

          <div className="dl-grid">
            <label>
              Razón social o nombre fiscal (opcional)
              <input maxLength={120} value={form.legalName} onChange={(e) => update('legalName', e.target.value)} />
            </label>
            <label>
              RFC (opcional al inicio · evita retención 20% ISR)
              <input maxLength={13} placeholder="Ej. XAXX010101000" value={form.taxIdRfc} onChange={(e) => update('taxIdRfc', e.target.value.toUpperCase())} />
            </label>
            <label>
              Últimos 4 dígitos CLABE depósito (opcional)
              <input inputMode="numeric" maxLength="4" placeholder="Ej. 9012" value={form.payoutClabeLast4} onChange={(e) => update('payoutClabeLast4', e.target.value.replace(/\D/g, '').slice(0, 4))} />
            </label>
          </div>

          <div className="dl-subbox">
            <strong>Plan C Híbrido y liquidación semanal</strong>
            <p className="dl-note">
              Registro web gratuito. Cuota comercial del <strong>5% sobre venta de alimentos entregados</strong> topada a <strong>$3,600 MXN/año</strong> (IVA incl.) por sucursal (luego 0%).
              Primeras <strong>30 sucursales fundadoras</strong> reciben hasta <strong>$600 MXN o 60 días</strong> bonificados. Corte dominical, estado de cuenta el lunes y depósito SPEI el <strong>miércoles</strong>.{' '}
              <Link to="/deliapp/tarifas">Consultar detalle de tarifas y reglas SAT</Link>.
            </p>
          </div>

          <fieldset className="dl-fieldset">
            <legend>Menú inicial (agrega al menos 1 producto)</legend>
            {menuItems.map((item, idx) => (
              <div key={idx} className="dl-menu-row">
                <input
                  required
                  placeholder="Nombre del platillo"
                  value={item.name}
                  onChange={(e) => updateMenuItem(idx, 'name', e.target.value)}
                />
                <input
                  required
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Precio MXN"
                  value={item.priceMxn}
                  onChange={(e) => updateMenuItem(idx, 'priceMxn', e.target.value)}
                />
                <input
                  placeholder="Categoría"
                  value={item.category}
                  onChange={(e) => updateMenuItem(idx, 'category', e.target.value)}
                />
                {menuItems.length > 1 && (
                  <button type="button" className="dl-soft" onClick={() => removeMenuItem(idx)} aria-label="Eliminar platillo">
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
            <button type="button" className="dl-soft" onClick={addMenuItem}>
              <Plus size={15} /> Agregar otro platillo
            </button>
          </fieldset>

          <fieldset className="dl-fieldset">
            <legend><FileText size={16} /> Material de catálogo y verificación (hasta 8 MiB por archivo)</legend>
            <div className="dl-doc-list">
              {DOC_OPTIONS.map((doc) => (
                <label key={doc.key} className="dl-doc-row">
                  <span><strong>{doc.label}</strong></span>
                  <div className="dl-file-pick">
                    <Upload size={14} />
                    <input type="file" accept={doc.accept} onChange={(e) => handleFilePick(doc.key, e)} />
                    {files[doc.key] && (
                      <small className="dl-file-ok">
                        ✓ {files[doc.key].name} ({Math.ceil(files[doc.key].size / 1024)} KiB)
                      </small>
                    )}
                  </div>
                </label>
              ))}
            </div>
            {fileError && <p role="alert" className="dl-error">{fileError}</p>}
          </fieldset>

          <fieldset className="dl-fieldset">
            <legend><ShieldCheck size={16} /> Visibilidad y preferencias al aprobar</legend>
            <label className="dl-check">
              <input
                type="checkbox"
                checked={form.isPrivateKitchen}
                onChange={(e) => {
                  const nextPrivate = e.target.checked;
                  setForm((prev) => ({
                    ...prev,
                    isPrivateKitchen: nextPrivate,
                    onMap: nextPrivate ? false : prev.onMap
                  }));
                }}
              />
              <span>Cocina privada / por encargo (ocultar dirección y pin público; solo pedidos por enlace y entrega)</span>
            </label>
            {!form.isPrivateKitchen && (
              <label className="dl-check">
                <input type="checkbox" checked={form.onMap} onChange={(e) => update('onMap', e.target.checked)} />
                <span>Aparecer en el mapa público de DeliApp al aprobarse</span>
              </label>
            )}
            <label className="dl-check">
              <input type="checkbox" checked={form.open} onChange={(e) => update('open', e.target.checked)} />
              <span>Abrir cocina digital automáticamente al aprobar</span>
            </label>
            <label className="dl-check">
              <input type="checkbox" required checked={form.privacyAccepted} onChange={(e) => update('privacyAccepted', e.target.checked)} />
              <span>Acepto el Aviso de Privacidad y condiciones de revisión operativa antes de vender.</span>
            </label>
          </fieldset>

          <button type="submit" disabled={busy}>
            {busy ? 'Enviando expediente...' : 'Enviar expediente de comercio a revisión'}
          </button>
        </>
      )}
    </form>
  );
}
