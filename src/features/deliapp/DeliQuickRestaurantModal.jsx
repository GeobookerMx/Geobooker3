import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, Rocket, Sparkles, Store, UtensilsCrossed, X } from 'lucide-react';
import { MEXICO_LOCATIONS } from './mexicoLocations';
import { DeliBowlMark } from './DeliBrand';

const CATEGORIES = [
  { id: 'Tacos y Antojitos', emoji: '🌮', label: 'Tacos y Antojitos' },
  { id: 'Pizzas y Hamburguesas', emoji: '🍕', label: 'Pizzas y Burgers' },
  { id: 'Sushi y Oriental', emoji: '🍣', label: 'Sushi y Oriental' },
  { id: 'Café y Postres', emoji: '☕', label: 'Café y Postres' },
  { id: 'Comida Corrida', emoji: '🍲', label: 'Comida Corrida' },
  { id: 'Farmacia o Tienda', emoji: '🛍️', label: 'Tienda / Farmacia' }
];

const QUICK_DRAFT_KEY = 'deliapp.quick.merchant.v1';

export default function DeliQuickRestaurantModal({ open, onClose, user, busy, onQuickSubmit }) {
  const [step, setStep] = useState(1);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({
    cuisineType: 'Tacos y Antojitos',
    branchName: '',
    city: 'Ciudad de México',
    operationalAddress: '',
    contactName: user?.user_metadata?.full_name || '',
    contactPhone: '',
    contactEmail: user?.email || '',
    dishName: '',
    dishPrice: '95',
    syncToGeobookerMap: true,
    privacyAccepted: true
  });

  if (!open) return null;

  const update = (k, v) => {
    setErr('');
    setForm((prev) => ({ ...prev, [k]: v }));
  };

  const nextFromStep1 = () => {
    if (!form.branchName.trim()) {
      setErr('Escribe el nombre de tu restaurante o negocio para continuar.');
      return;
    }
    setErr('');
    setStep(2);
  };

  const nextFromStep2 = () => {
    if (!form.dishName.trim() || Number(form.dishPrice) <= 0) {
      setErr('Agrega tu platillo o producto estrella y su precio en MXN.');
      return;
    }
    if (!form.contactPhone.trim()) {
      setErr('Agrega un teléfono o WhatsApp para recibir avisos de pedidos.');
      return;
    }
    setErr('');
    setStep(3);
  };

  const handleFinish = async (e) => {
    e.preventDefault();
    if (!form.privacyAccepted) {
      setErr('Marca la casilla de Aviso de Privacidad para enviar tu registro.');
      return;
    }
    if (!user?.id) {
      try {
        localStorage.setItem(QUICK_DRAFT_KEY, JSON.stringify(form));
      } catch {
        // Ignore storage quota errors
      }
      return;
    }
    setErr('');
    try {
      await onQuickSubmit({
        form: {
          branchName: form.branchName.trim(),
          cuisineType: form.cuisineType,
          city: form.city.trim() || 'México',
          operationalAddress: form.operationalAddress.trim() || form.city.trim(),
          contactName: form.contactName.trim() || user.user_metadata?.full_name || form.branchName.trim(),
          contactEmail: form.contactEmail.trim() || user.email || '',
          contactPhone: form.contactPhone.trim(),
          syncToGeobookerMap: form.syncToGeobookerMap,
          isPrivateKitchen: false,
          prepTimeMinutes: 25,
          deliveryRadiusKm: 5,
          privacyAccepted: true
        },
        menuItems: [
          {
            name: form.dishName.trim(),
            priceMxn: String(form.dishPrice),
            category: form.cuisineType,
            description: 'Platillo estrella registrado en alta rápida DeliApp'
          }
        ],
        files: {}
      });
      setDone(true);
    } catch (submitErr) {
      setErr(submitErr?.message || 'No pudimos guardar tu negocio. Intenta de nuevo.');
    }
  };

  const resetAndClose = () => {
    setDone(false);
    setStep(1);
    setErr('');
    onClose();
  };

  return (
    <div className="dl-modal-backdrop" role="dialog" aria-modal="true" aria-label="Registro rápido de restaurante en DeliApp">
      <div className="dl-quick-modal">
        <div className="dl-quick-hero">
          <div className="dl-quick-hero-top">
            <span className="dl-quick-pill">
              <Sparkles size={14} /> ALTA EXPRESS · 2 MINUTOS
            </span>
            <button type="button" className="dl-quick-close" onClick={resetAndClose} aria-label="Cerrar ventana">
              <X size={18} />
            </button>
          </div>
          <div className="dl-quick-hero-body">
            <div className="dl-quick-bowl">
              <DeliBowlMark size={38} />
            </div>
            <div>
              <h2>¡Sube tu restaurante a DeliApp!</h2>
              <p>Registro gratis. Oferta prevista para los primeros <strong>1,000 negocios MX verificados en 2027:</strong> Anual Fundador <strong>$1,440 + IVA ($1,670.40 total)</strong>. No se cobra al registrarte.</p>
            </div>
          </div>
          {!done && (
            <div className="dl-quick-steps" aria-label="Progreso de registro">
              {[
                { n: 1, label: '1. Tu negocio' },
                { n: 2, label: '2. Platillo estrella' },
                { n: 3, label: '3. ¡Despegar!' }
              ].map((s) => (
                <span key={s.n} className={`dl-quick-step ${step === s.n ? 'is-active' : step > s.n ? 'is-done' : ''}`}>
                  {step > s.n ? '✓ ' : ''}{s.label}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="dl-quick-body">
          {done ? (
            <div className="dl-quick-success">
              <div className="dl-quick-success-icon">🎉</div>
              <h3>¡Listo, {form.branchName} ya está en revisión!</h3>
              <p>
                Tu negocio y tu platillo estrella (<strong>{form.dishName} · ${form.dishPrice} MXN</strong>) quedaron guardados en DeliApp by GeoBooker.
                {form.syncToGeobookerMap && ' Además enviamos tu pin al mapa principal de Geobooker.'}
              </p>
              <div className="dl-actions" style={{ justifyContent: 'center' }}>
                <Link to="/deliapp/negocios" className="dl-quick-cta" onClick={resetAndClose}>
                  <Store size={17} /> Ir a Mi Restaurante y subir fotos
                </Link>
                <button type="button" className="dl-soft" onClick={resetAndClose}>
                  Seguir explorando
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleFinish}>
              {step === 1 && (
                <div className="dl-quick-panel">
                  <p className="dl-quick-prompt">¿Qué delicias o productos ofreces?</p>
                  <div className="dl-quick-cats">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`dl-quick-cat ${form.cuisineType === c.id ? 'is-selected' : ''}`}
                        onClick={() => update('cuisineType', c.id)}
                      >
                        <span className="dl-quick-emoji" aria-hidden="true">{c.emoji}</span>
                        <span>{c.label}</span>
                      </button>
                    ))}
                  </div>

                  <label className="dl-quick-field">
                    <span>Nombre de tu restaurante o comercio *</span>
                    <input
                      autoFocus
                      placeholder="Ej. Taquería Don Pepe, Café Luna..."
                      value={form.branchName}
                      onChange={(e) => update('branchName', e.target.value)}
                    />
                  </label>

                  <label className="dl-quick-field">
                    <span>Ciudad o municipio (todo México) *</span>
                    <input
                      list="deliapp-quick-cities"
                      placeholder="Escribe tu ciudad o estado..."
                      value={form.city}
                      onChange={(e) => update('city', e.target.value)}
                    />
                    <datalist id="deliapp-quick-cities">
                      {MEXICO_LOCATIONS.map((loc) => <option key={loc} value={loc} />)}
                    </datalist>
                  </label>

                  {err && <p role="alert" className="dl-error">{err}</p>}

                  <div className="dl-quick-footer">
                    <Link to="/deliapp/negocios" className="dl-quick-link" onClick={resetAndClose}>
                      Formulario completo con documentos →
                    </Link>
                    <button type="button" className="dl-quick-cta" onClick={nextFromStep1}>
                      Siguiente paso →
                    </button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="dl-quick-panel">
                  <p className="dl-quick-prompt"><UtensilsCrossed size={17} /> Agrega tu primer platillo o producto estrella</p>
                  <div className="dl-quick-row">
                    <label className="dl-quick-field" style={{ flex: 2 }}>
                      <span>Platillo / producto estrella *</span>
                      <input
                        autoFocus
                        placeholder="Ej. Orden de 4 tacos al pastor"
                        value={form.dishName}
                        onChange={(e) => update('dishName', e.target.value)}
                      />
                    </label>
                    <label className="dl-quick-field" style={{ flex: 1 }}>
                      <span>Precio MXN *</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        placeholder="95"
                        value={form.dishPrice}
                        onChange={(e) => update('dishPrice', e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="dl-quick-row">
                    <label className="dl-quick-field">
                      <span>WhatsApp / Teléfono de pedidos *</span>
                      <input
                        inputMode="tel"
                        placeholder="55 1234 5678"
                        value={form.contactPhone}
                        onChange={(e) => update('contactPhone', e.target.value)}
                      />
                    </label>
                    <label className="dl-quick-field">
                      <span>Dirección o colonia (opcional)</span>
                      <input
                        placeholder="Av. Central 120, Col. Centro"
                        value={form.operationalAddress}
                        onChange={(e) => update('operationalAddress', e.target.value)}
                      />
                    </label>
                  </div>

                  <label className="dl-quick-toggle">
                    <input
                      type="checkbox"
                      checked={form.syncToGeobookerMap}
                      onChange={(e) => update('syncToGeobookerMap', e.target.checked)}
                    />
                    <span>
                      <MapPin size={15} style={{ display: 'inline', verticalAlign: '-2px' }} />{' '}
                      <strong>¡Sí! Publicar también mi pin gratis en el mapa de GeoBooker</strong>
                    </span>
                  </label>

                  {err && <p role="alert" className="dl-error">{err}</p>}

                  <div className="dl-quick-footer">
                    <button type="button" className="dl-soft" onClick={() => setStep(1)}>← Atrás</button>
                    <button type="button" className="dl-quick-cta" onClick={nextFromStep2}>
                      Ver resumen y activar →
                    </button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="dl-quick-panel">
                  <div className="dl-quick-summary">
                    <span className="dl-quick-badge-ok"><CheckCircle2 size={15} /> ¡Apartando lugar en México 2027!</span>
                    <h3>{form.branchName}</h3>
                    <p>
                      {form.cuisineType} · {form.city}<br />
                      Platillo estrella: <strong>{form.dishName} (${form.dishPrice} MXN)</strong> · Tel: {form.contactPhone}
                    </p>
                    <small>Después podrás subir fotos de menú, horarios y tu cuenta SPEI en tu consola de cocina.</small>
                  </div>

                  <label className="dl-check">
                    <input
                      type="checkbox"
                      checked={form.privacyAccepted}
                      onChange={(e) => update('privacyAccepted', e.target.checked)}
                    />
                    <span>Acepto el Aviso de Privacidad y revisión operativa de DeliApp by GeoBooker.</span>
                  </label>

                  {err && <p role="alert" className="dl-error">{err}</p>}

                  {!user?.id ? (
                    <div className="dl-subbox">
                      <strong>Último toque:</strong> inicia sesión en 1 clic con Google, Apple o correo para guardar <strong>{form.branchName}</strong> en tu cuenta única de GeoBooker.
                      <div className="dl-actions" style={{ marginTop: 10 }}>
                        <Link
                          to="/login?next=%2Fdeliapp%2Fnegocios"
                          className="dl-quick-cta"
                          onClick={() => {
                            try { localStorage.setItem(QUICK_DRAFT_KEY, JSON.stringify(form)); } catch {}
                            resetAndClose();
                          }}
                        >
                          <Rocket size={16} /> Iniciar sesión y publicar mi negocio
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="dl-quick-footer">
                      <button type="button" className="dl-soft" onClick={() => setStep(2)}>← Atrás</button>
                      <button type="submit" className="dl-quick-cta" disabled={busy}>
                        <Rocket size={16} /> {busy ? 'Guardando negocio...' : '¡Registrar mi restaurante GRATIS!'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
