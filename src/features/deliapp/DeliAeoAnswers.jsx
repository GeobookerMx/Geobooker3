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
        a: 'DeliApp by GeoBooker prepara un servicio para consultar menús y solicitar entrega o recolección con PIN. En esta fase web puedes explorar las herramientas y el registro; los pedidos reales todavía no están habilitados.'
      },
      {
        q: '¿Qué diferencia hay entre aparecer en GeoBooker y tener reparto en DeliApp?',
        a: 'Aparecer en el directorio de GeoBooker muestra la ficha informativa del negocio. La futura operación requiere además del comercio aprobado, cocina abierta, repartidor disponible cercano, ruta y pago verificados. La consulta no confirma disponibilidad.'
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
        a: 'La disponibilidad de pedidos depende de los comercios activos en tu zona; los documentos requeridos dependen del tipo de vehículo seleccionado; las obligaciones de seguridad social se validarán con las reglas vigentes. El simulador muestra una estimación ilustrativa, no un ingreso garantizado.'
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
            Consulta orientativa por código postal o municipio en México. No confirma cobertura de entrega en tiempo real. No introduzcas tu domicilio.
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
              <Search size={15} /> Consulta orientativa
            </button>
          </form>

          {coverageResult && (
            <div role="status" className="dl-note" style={{ marginTop: 10, padding: '10px 12px', background: '#fff', borderRadius: 12 }}>
              {coverageResult.matchedCity ? (
                <>
                  <strong>{coverageResult.matchedCity}</strong> forma parte de la cobertura nacional de registro de <strong>GeoBooker y DeliApp México</strong>. El registro no garantiza reparto. La disponibilidad se verificará por restaurante, repartidor cercano, ruta y pago.
                </>
              ) : (
                <>
                  Consulta para <strong>{coverageResult.query}</strong>: GeoBooker y DeliApp aceptan altas de comercios y repartidores en los <strong>32 estados de México</strong>. La aprobación de un comercio por sí sola no activa reparto. Se requiere operación verificada y disponibilidad de repartidores cercanos.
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
