import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bike,
  CheckCircle2,
  FileCheck2,
  Landmark,
  MapPin,
  Phone,
  ShieldCheck,
  Upload,
  UserCheck
} from 'lucide-react';
import { MEXICO_LOCATIONS } from './mexicoLocations';
import { getWhatsAppLink } from '../../config/contacts';

const DRAFT_KEY = 'deliapp.courier.draft.v1';
const MAX_DOC_BYTES = 8 * 1024 * 1024;
const ALLOWED_DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

const CITIES = MEXICO_LOCATIONS;

const ZONES_BY_CITY = {
  'Coacalco de Berriozábal': ['Sin preferencia', 'Coacalco Centro', 'Villa de las Flores', 'San Lorenzo Tetlixtac', 'Parque Residencial'],
  default: ['Sin preferencia', 'Zona Centro', 'Zona Norte', 'Zona Sur']
};

const DOC_REQUIREMENTS = {
  base: [
    { key: 'ine_front', label: 'INE o identificación (frente)', required: true },
    { key: 'ine_back', label: 'INE o identificación (reverso)', required: true },
    { key: 'selfie', label: 'Selfie de verificación (rostro descubierto)', required: false }
  ],
  motor: [
    { key: 'driver_license', label: 'Licencia de conducir vigente', required: true },
    { key: 'circulation_card', label: 'Tarjeta de circulación (uso particular)', required: true },
    { key: 'insurance_policy', label: 'Póliza de seguro vehicular (opcional)', required: false }
  ]
};

const INITIAL_DRAFT = {
  step: 1,
  city: 'Coacalco de Berriozábal',
  preferredZone: 'Sin preferencia',
  phone: '',
  fullLegalName: '',
  vehicle: 'Bicicleta',
  brandModel: '',
  plates: '',
  licenseExpiry: '2030-12-31',
  insurancePolicyNumber: '',
  identity: 'INE',
  hasThermalBag: false,
  emergencyContactName: '',
  emergencyContactPhone: '',
  payoutClabeLast4: '',
  bankName: '',
  clabeNumber: '',
  rfc: '',
  privacyAccepted: false,
  adultAccepted: false
};

export default function CourierRegistration({ act, busy, existingCourier = null, isAuthenticatedMode = false, onRealSubmit = null }) {
  const [draft, setDraft] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      return {
        ...INITIAL_DRAFT,
        ...(saved || {}),
        ...(existingCourier ? {
          city: existingCourier.city || INITIAL_DRAFT.city,
          preferredZone: existingCourier.preferred_zone || 'Sin preferencia',
          phone: existingCourier.phone || '',
          fullLegalName: existingCourier.full_legal_name || '',
          vehicle: existingCourier.vehicle_type || 'Bicicleta',
          brandModel: existingCourier.vehicle_brand_model || '',
          plates: existingCourier.plate_number || '',
          licenseExpiry: existingCourier.license_expiry || '2030-12-31',
          identity: existingCourier.identity_doc_type || 'INE',
          hasThermalBag: Boolean(existingCourier.has_thermal_bag),
          emergencyContactName: existingCourier.emergency_contact_name || '',
          emergencyContactPhone: existingCourier.emergency_contact_phone || '',
          payoutClabeLast4: existingCourier.payout_clabe_last4 || ''
        } : {})
      };
    } catch {
      return INITIAL_DRAFT;
    }
  });

  const [files, setFiles] = useState({});
  const [fileError, setFileError] = useState('');
  const [whatsappConfirmed, setWhatsappConfirmed] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [draft]);

  const motor = ['Automóvil', 'Motocicleta'].includes(draft.vehicle);
  const requirements = motor ? [...DOC_REQUIREMENTS.base, ...DOC_REQUIREMENTS.motor] : DOC_REQUIREMENTS.base;
  const zones = ZONES_BY_CITY[draft.city] || ZONES_BY_CITY.default;

  const update = (field, value) => setDraft((prev) => ({ ...prev, [field]: value }));

  const handleFileChange = (docKind, event) => {
    setFileError('');
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_DOC_TYPES.includes(file.type) || file.size > MAX_DOC_BYTES) {
      setFileError('Usa archivos PDF, JPG o PNG de máximo 8 MiB.');
      event.target.value = '';
      return;
    }
    setFiles((prev) => ({ ...prev, [docKind]: file }));
  };

  const renderStepper = () => (
    <div className="dl-stepper" aria-label="Progreso del registro">
      {[
        [1, 'Ciudad y contacto', MapPin],
        [2, 'Verificación', Phone],
        [3, 'Vehículo y documentos', ShieldCheck]
      ].map(([n, label, Icon]) => (
        <div key={n} className={`dl-step ${draft.step === n ? 'is-active' : draft.step > n ? 'is-done' : ''}`}>
          <span className="dl-step-badge">{draft.step > n ? <CheckCircle2 size={15} /> : <Icon size={15} />}</span>
          <span>{n}. {label}</span>
        </div>
      ))}
    </div>
  );

  if (draft.step === 1) {
    return (
      <form
        key="contact"
        className="dl-card"
        onSubmit={(e) => {
          e.preventDefault();
          update('step', 2);
        }}
      >
        {renderStepper()}
        <h2><Bike size={20} /> Reparte con Geobooker · DeliApp</h2>
        <p>Paso 1 de 3 · Elige tu ciudad de operación y un número celular activo para avisos y entregas.</p>
        <div className="dl-subbox">
          <strong>Por qué repartir con DeliApp:</strong> mínimo <strong>$36 MXN</strong> en viajes cortos, <strong>$1.50/min</strong> de espera en cocina, <strong>100% propinas</strong> y depósitos SPEI <strong>martes y viernes</strong>.{' '}
          <Link to="/deliapp/lanzamiento">Ver comparativa</Link> ·{' '}
          <Link to="/deliapp/app-repartidor"><strong>Descargar App Repartidor (QR) &rarr;</strong></Link>
        </div>

        <div className="dl-grid">
          <label>
            Ciudad o municipio base (escribe o elige cualquiera en México)
            <input
              list="deliapp-courier-cities"
              required
              maxLength={90}
              placeholder="Ej. Coacalco, Tecámac, CDMX, Puebla…"
              value={draft.city}
              onChange={(e) => update('city', e.target.value)}
            />
            <datalist id="deliapp-courier-cities">
              {CITIES.map((city) => <option key={city} value={city} />)}
            </datalist>
          </label>
          <label>
            Zona o colonia preferida (opcional · libre)
            <input
              list="deliapp-courier-zones"
              maxLength={90}
              placeholder="Sin preferencia (cualquier zona)"
              value={draft.preferredZone}
              onChange={(e) => update('preferredZone', e.target.value)}
            />
            <datalist id="deliapp-courier-zones">
              {zones.map((zone) => <option key={zone} value={zone} />)}
            </datalist>
          </label>
        </div>
        <p className="dl-note">
          Tu ciudad o municipio base es únicamente referencia inicial: <strong>no limita tu libertad de trabajo</strong>; podrás aceptar ofertas en cualquier municipio o ciudad donde haya comercios activos de DeliApp.
        </p>

        <label>
          Celular de 10 dígitos (+52)
          <input
            type="tel"
            autoComplete="tel"
            inputMode="numeric"
            pattern="[0-9]{10}"
            maxLength="10"
            required
            placeholder="5512345678"
            value={draft.phone}
            onChange={(e) => update('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
          />
        </label>

        {!isAuthenticatedMode && (
          <p className="dl-note">Ingresa tu número celular de México a 10 dígitos para validar tu registro.</p>
        )}
        <button type="submit">Continuar al paso 2</button>
      </form>
    );
  }

  if (draft.step === 2) {
    return (
      <form
        key="code"
        className="dl-card"
        onSubmit={(e) => {
          e.preventDefault();
          update('step', 3);
        }}
      >
        {renderStepper()}
        <h2><Phone size={20} /> Confirma tu WhatsApp operativo</h2>
        <p>Paso 2 de 3 · Número terminado en <strong>{draft.phone.slice(-4) || '0000'}</strong> ({draft.city}).</p>

        <div className="dl-subbox">
          <strong>Validación directa sin SMS:</strong> no enviamos mensajes SMS con costo. La verificación oficial se realiza con tu <strong>cuenta confirmada de GeoBooker</strong>, tu expediente documental del paso 3 y, si deseas agilizar tu alta, enviando un saludo por WhatsApp a nuestro equipo.
          <div className="dl-actions" style={{ marginTop: 10 }}>
            <a
              href={getWhatsAppLink('humanSupport', `Hola GeoBooker, confirmo mi WhatsApp operativo (${draft.phone || 'sin número'}) para registrarme como repartidor DeliApp en ${draft.city}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="dl-soft"
              style={{ background: '#dcfce7', color: '#14532d' }}
            >
              Confirmar mi WhatsApp con GeoBooker &rarr;
            </a>
          </div>
        </div>

        <label className="dl-check">
          <input
            type="checkbox"
            required
            checked={whatsappConfirmed}
            onChange={(e) => setWhatsappConfirmed(e.target.checked)}
          />
          <span>Confirmo que este número tiene WhatsApp activo y es mío para recibir avisos operativos de DeliApp.</span>
        </label>

        <div className="dl-actions">
          <button type="submit">Continuar al expediente</button>
          <button type="button" className="dl-soft" onClick={() => update('step', 1)}>Cambiar número</button>
        </div>
      </form>
    );
  }

  const handleFinalSubmit = async (e) => {
    e.preventDefault();
    setFileError('');

    if (isAuthenticatedMode) {
      const missingRequired = requirements.filter((req) => req.required && !files[req.key]);
      if (missingRequired.length > 0) {
        setFileError(`Adjunta los documentos requeridos: ${missingRequired.map((r) => r.label).join(', ')}.`);
        return;
      }
    }

    const payload = {
      ...draft,
      motor,
      files
    };

    if (onRealSubmit) {
      const ok = await onRealSubmit(payload);
      if (ok) localStorage.removeItem(DRAFT_KEY);
      return;
    }

    const ok = await act({
      action: 'apply',
      vehicle: draft.vehicle,
      identity: draft.identity,
      license: motor,
      details: {
        city: draft.city,
        preferredZone: draft.preferredZone,
        phone: draft.phone,
        fullLegalName: draft.fullLegalName,
        brandModel: draft.brandModel,
        plates: motor ? draft.plates : null,
        licenseExpiry: motor ? draft.licenseExpiry : null,
        hasThermalBag: draft.hasThermalBag,
        attachedDocs: Object.keys(files)
      }
    });
    if (ok) localStorage.removeItem(DRAFT_KEY);
  };

  return (
    <form key="docs" className="dl-card" autoComplete="off" onSubmit={handleFinalSubmit}>
      {renderStepper()}
      <h2><UserCheck size={20} /> Tu expediente de reparto 360°</h2>
      <p>
        Paso 3 de 3 · Tus datos y documentos pasan a revisión privada. No podrás activar disponibilidad ni recibir ofertas hasta que Geobooker apruebe tu expediente.
      </p>

      <div className="dl-grid">
        <label>
          Nombre completo (como aparece en tu INE)
          <input
            required
            maxLength={100}
            placeholder="Ej. Andrea López García"
            value={draft.fullLegalName}
            onChange={(e) => update('fullLegalName', e.target.value)}
          />
        </label>
        <label>
          Contacto de emergencia (nombre)
          <input
            required={isAuthenticatedMode}
            maxLength={80}
            placeholder="Nombre de familiar o contacto"
            value={draft.emergencyContactName}
            onChange={(e) => update('emergencyContactName', e.target.value)}
          />
        </label>
        <label>
          Teléfono de emergencia (10 dígitos)
          <input
            type="tel"
            inputMode="numeric"
            maxLength="10"
            required={isAuthenticatedMode}
            placeholder="5512345678"
            value={draft.emergencyContactPhone}
            onChange={(e) => update('emergencyContactPhone', e.target.value.replace(/\D/g, '').slice(0, 10))}
          />
        </label>
        <label>
          Últimos 4 dígitos CLABE (para liquidaciones)
          <input
            inputMode="numeric"
            maxLength="4"
            pattern="([0-9]{4})?"
            placeholder="Opcional (ej. 4821)"
            value={draft.payoutClabeLast4}
            onChange={(e) => update('payoutClabeLast4', e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        </label>
        <label>
          Banco receptor SPEI (opcional)
          <input
            maxLength={60}
            placeholder="Ej. BBVA, Santander, Nu, Spin"
            value={draft.bankName || ''}
            onChange={(e) => update('bankName', e.target.value)}
          />
        </label>
        <label>
          CLABE interbancaria 18 dígitos (para depósitos martes/viernes)
          <input
            inputMode="numeric"
            maxLength={18}
            pattern="([0-9]{18})?"
            placeholder="Opcional al iniciar · 18 dígitos a tu nombre"
            value={draft.clabeNumber || ''}
            onChange={(e) => {
              const clean = e.target.value.replace(/\D/g, '').slice(0, 18);
              update('clabeNumber', clean);
              if (clean.length >= 4) update('payoutClabeLast4', clean.slice(-4));
            }}
          />
        </label>
        <label>
          RFC con homoclave (recomendado para retención 2.1% ISR + 8% IVA)
          <input
            maxLength={13}
            placeholder="Ej. GODE900101AB1 (sin RFC: 20% ISR + 16% IVA)"
            value={draft.rfc || ''}
            onChange={(e) => update('rfc', e.target.value.toUpperCase().replace(/[^A-Z0-9Ñ&]/g, '').slice(0, 13))}
          />
        </label>
      </div>

      <div className="dl-subbox">
        <strong><Landmark size={15} /> Liquidaciones SPEI, SAT y reglas LFT</strong>
        <p className="dl-note">
          Depósitos a tu CLABE verificada los <strong>martes</strong> (viajes vie–lun) y <strong>viernes</strong> (viajes mar–jue), cumpliendo cortes menores a 1 semana (LFT Art. 291-K).
          Con RFC validado la retención es <strong>2.1% ISR + 8% IVA</strong> sobre pago de ruta (las propinas van <strong>100% íntegras</strong>); sin RFC el SAT exige <strong>20% ISR + 16% IVA</strong>.{' '}
          <Link to="/deliapp/tarifas">Ver tarifas, exclusiones STPS y simulador completo</Link>.
        </p>
      </div>

      <fieldset className="dl-fieldset">
        <legend>Vehículo y equipamiento</legend>
        <div className="dl-grid">
          <label>
            Tipo de vehículo
            <select value={draft.vehicle} onChange={(e) => update('vehicle', e.target.value)}>
              {['Bicicleta', 'Bicicleta eléctrica', 'Motocicleta', 'Automóvil'].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Marca y modelo
            <input
              required
              maxLength={80}
              placeholder={motor ? 'Ej. Italika FT150' : 'Ej. Mercurio R29'}
              value={draft.brandModel}
              onChange={(e) => update('brandModel', e.target.value)}
            />
          </label>
          <label>
            Identificación principal
            <select value={draft.identity} onChange={(e) => update('identity', e.target.value)}>
              <option value="INE">INE vigente</option>
              <option value="Licencia vigente">Licencia vigente</option>
            </select>
          </label>
        </div>

        <label className="dl-check">
          <input
            type="checkbox"
            checked={draft.hasThermalBag}
            onChange={(e) => update('hasThermalBag', e.target.checked)}
          />
          <span>Cuento con mochila o caja térmica limpia para alimentos</span>
        </label>

        {draft.vehicle === 'Bicicleta eléctrica' && (
          <p className="dl-note">
            El equipo de verificación revisará potencia y características de la unidad para asignar modalidad operativa.
          </p>
        )}

        {motor && (
          <div className="dl-subbox">
            <strong>Requisitos obligatorios para {draft.vehicle}</strong>
            <div className="dl-grid">
              <label>
                Placas del vehículo
                <input
                  required
                  maxLength={15}
                  placeholder="Ej. ABC-123-D"
                  value={draft.plates}
                  onChange={(e) => update('plates', e.target.value.toUpperCase())}
                />
              </label>
              <label>
                Vigencia de la licencia adecuada al vehículo
                <input
                  required
                  type="date"
                  min={new Date().toLocaleDateString('en-CA')}
                  value={draft.licenseExpiry}
                  onChange={(e) => update('licenseExpiry', e.target.value)}
                />
              </label>
              <label>
                No. de póliza de seguro (opcional)
                <input
                  maxLength={40}
                  placeholder="Opcional si cuentas con póliza"
                  value={draft.insurancePolicyNumber || ''}
                  onChange={(e) => update('insurancePolicyNumber', e.target.value)}
                />
              </label>
            </div>
          </div>
        )}
      </fieldset>

      <fieldset className="dl-fieldset">
        <legend><FileCheck2 size={16} /> Documentos del expediente (PDF, JPG o PNG · máx. 8 MiB)</legend>
        <p className="dl-note">
          {isAuthenticatedMode
            ? 'Los archivos se cifran y suben directamente al depósito privado de verificación mediante enlace temporal autorizado.'
            : 'Adjunta tus documentos vigentes en JPG, PNG o PDF (hasta 8 MiB por archivo).'}
        </p>
        <div className="dl-doc-list">
          {requirements.map((req) => (
            <label key={req.key} className="dl-doc-row">
              <span>
                <strong>{req.label}</strong>
                {req.required ? <em className="dl-req"> *</em> : <small> (opcional)</small>}
              </span>
              <div className="dl-file-pick">
                <Upload size={14} />
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png"
                  onChange={(e) => handleFileChange(req.key, e)}
                />
                {files[req.key] && (
                  <small className="dl-file-ok">
                    ✓ {files[req.key].name} ({Math.ceil(files[req.key].size / 1024)} KiB)
                  </small>
                )}
              </div>
            </label>
          ))}
        </div>
        {fileError && <p role="alert" className="dl-error">{fileError}</p>}
      </fieldset>

      <label className="dl-check">
        <input
          type="checkbox"
          required
          checked={draft.adultAccepted}
          onChange={(e) => update('adultAccepted', e.target.checked)}
        />
        <span>Soy mayor de 18 años y la información proporcionada coincide con mis documentos vigentes.</span>
      </label>

      <label className="dl-check">
        <input
          type="checkbox"
          required
          checked={draft.privacyAccepted}
          onChange={(e) => update('privacyAccepted', e.target.checked)}
        />
        <span>Acepto el Aviso de Privacidad (LFPDPPP) para resguardo y validación de mi expediente de reparto.</span>
      </label>

      <div className="dl-actions">
        <button type="submit" disabled={busy}>
          {busy ? 'Enviando expediente...' : 'Enviar expediente a revisión'}
        </button>
        <button type="button" className="dl-soft" onClick={() => update('step', 2)}>
          Volver
        </button>
      </div>
    </form>
  );
}
