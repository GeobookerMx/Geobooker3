import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, MapPin, Search } from 'lucide-react';
import { MEXICO_LOCATIONS } from './mexicoLocations';

const AEO_BY_ROLE = {
  cliente: {
    heading: 'Preguntas frecuentes de DeliApp by GeoBooker',
    faqs: [
      {
        q: '¿Qué es DeliApp by GeoBooker y cómo funciona?',
        a: 'DeliApp by GeoBooker conecta a personas en México con restaurantes y comercios locales verificados en GeoBooker para consultar menús a precio real de mostrador, pedir para entrega o recolección en tienda y confirmar la entrega con PIN de 4 dígitos.'
      },
      {
        q: '¿Qué diferencia hay entre aparecer en GeoBooker y tener reparto en DeliApp?',
        a: 'Aparecer en el directorio de GeoBooker muestra la ficha informativa del negocio. Tener reparto habilitado en DeliApp requiere que el comercio haya completado su alta web, tenga su menú aprobado y mantenga su cocina abierta dentro del radio de cobertura.'
      }
    ]
  },
  negocios: {
    heading: '¿Cómo registro mi restaurante en DeliApp?',
    faqs: [
      {
        q: '¿Cómo registro mi restaurante en DeliApp?',
        a: '1) Inicia sesión o crea tu cuenta en GeoBooker; 2) Llena el alta web con datos de tu sucursal, al menos un platillo y precio real de mostrador; 3) Adjunta portada, menú y documentos vigentes; 4) Nuestro equipo revisa tu expediente y activa tu panel de sucursal.'
      },
      {
        q: '¿Qué documentos y datos necesito para solicitar la activación?',
        a: 'Portada o fachada del local, menú en PDF o imagen, fotografía de platillo y, opcionalmente al inicio, constancia fiscal y últimos 4 dígitos de CLABE para liquidaciones SPEI.'
      }
    ]
  },
  repartidor: {
    heading: '¿Cómo puedo repartir con DeliApp?',
    faqs: [
      {
        q: '¿Cómo puedo repartir con DeliApp?',
        a: 'Crea tu cuenta en GeoBooker, registra tu ciudad, vehículo (bicicleta, bici eléctrica, motocicleta o automóvil), confirma tu WhatsApp operativo y sube tu INE (más licencia y tarjeta de circulación si usas vehículo motorizado). Una vez aprobado, puedes aceptar o rechazar ofertas viendo distancia y pago estimado.'
      },
      {
        q: '¿Qué depende de la zona o del vehículo?',
        a: 'La disponibilidad de pedidos depende de los comercios activos en tu zona; los documentos requeridos y la exclusión STPS estimada dependen del tipo de vehículo seleccionado. El simulador muestra una estimación ilustrativa, no un ingreso garantizado.'
      }
    ]
  }
};

export default function DeliAeoAnswers({ role = 'cliente' }) {
  const [query, setQuery] = useState('');
  const [checkedZone, setCheckedZone] = useState(null);
  const block = AEO_BY_ROLE[role];

  const coverageResult = useMemo(() => {
    if (!checkedZone) return null;
    const clean = checkedZone.trim();
    const isCp = /^\d{5}$/.test(clean);
    const matchedCity = MEXICO_LOCATIONS.find((loc) =>
      loc.toLowerCase().includes(clean.toLowerCase())
    );
    return {
      query: clean,
      isCp,
      matchedCity: matchedCity || null
    };
  }, [checkedZone]);

  if (!block) return null;

  return (
    <section className="dl-card" aria-label={block.heading} style={{ marginTop: 18 }}>
      <h2><HelpCircle size={19} /> {block.heading}</h2>

      {role === 'cliente' && (
        <div className="dl-subbox" style={{ marginBottom: 14 }}>
          <strong><MapPin size={15} style={{ display: 'inline', verticalAlign: '-2px' }} /> ¿DeliApp entrega en mi colonia?</strong>
          <p className="dl-note" style={{ margin: '4px 0 10px' }}>
            Consulta cobertura por código postal (5 dígitos) o colonia/municipio en México. Las direcciones consultadas no se guardan ni se indexan.
          </p>
          <form
            className="dl-actions"
            style={{ marginTop: 0 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) setCheckedZone(query.trim());
            }}
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ej. 55700 o Coacalco, Roma Norte, Guadalajara..."
              aria-label="Código postal o colonia para consultar cobertura"
              style={{ flex: '1 1 220px', minHeight: 42, padding: '8px 12px', borderRadius: 12, border: '1.5px solid #d5cfe0' }}
            />
            <button type="submit" className="dl-soft">
              <Search size={15} /> Consultar cobertura
            </button>
          </form>

          {coverageResult && (
            <div role="status" className="dl-note" style={{ marginTop: 10, padding: '10px 12px', background: '#fff', borderRadius: 12 }}>
              {coverageResult.matchedCity ? (
                <>
                  <strong>{coverageResult.matchedCity}</strong> forma parte de la cobertura nacional de registro de <strong>GeoBooker y DeliApp México</strong>. La entrega a domicilio aparece habilitada únicamente en negocios verificados con cocina abierta dentro de tu radio local.
                </>
              ) : (
                <>
                  Consulta para <strong>{coverageResult.query}</strong>: GeoBooker y DeliApp aceptan altas de comercios y repartidores en los <strong>32 estados de México</strong>. Si aún no ves reparto activo en tu colonia, aparecerá automáticamente en cuanto se apruebe el primer comercio local.
                </>
              )}
              <div className="dl-actions" style={{ marginTop: 8 }}>
                <Link to="/deliapp/negocios" className="dl-soft">Registrar mi restaurante</Link>
                <Link to="/deliapp/repartidor" className="dl-soft">Quiero repartir</Link>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="dl-grid">
        {block.faqs.map((item) => (
          <article key={item.q} className="dl-subbox" style={{ margin: 0 }}>
            <h3 style={{ margin: '0 0 6px', fontSize: '1rem', color: '#1b1741' }}>{item.q}</h3>
            <p className="dl-note" style={{ margin: 0 }}>{item.a}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
