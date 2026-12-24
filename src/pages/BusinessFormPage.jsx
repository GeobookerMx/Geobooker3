import React, { useState, useCallback, useRef, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { Capacitor } from '@capacitor/core';
import { Link } from 'react-router-dom';
import { createBusiness } from "../services/businessService";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { GoogleMap, MarkerF } from "@react-google-maps/api";
import { useSharedGoogleMaps } from "../hooks/useSharedGoogleMaps";

const MAPS_LIBRARIES = ['places'];
import {
  Utensils, Coffee, ShoppingBag, Briefcase, Wrench, HeartPulse, Film, GraduationCap,
  MapPin, Clock, Dog, CreditCard, Truck, Wifi, Accessibility, Star,
  Hotel, Home, Banknote, Smartphone, PartyPopper, ImagePlus, X, Store, Shield, Car, FileText, Search, UtensilsCrossed
} from 'lucide-react';
import PhoneInput from '../components/PhoneInput';
import { supabase } from '../lib/supabase';
import { GOOGLE_MAPS_API_KEY } from '../config/supabase';
import UpgradeRequiredModal from '../components/modals/UpgradeRequiredModal';
import { isPremiumPromoActive } from '../config/promotions';
import { buildAuthPath } from '../utils/authNavigation';
import { trackBusinessCreated, trackAuthFunnelEvent, getAuthErrorCode, createFunnelAttemptId } from '../services/analyticsService';

const mapContainerStyle = {
  width: "100%",
  height: "350px",
  borderRadius: "0.75rem",
};

const defaultCenter = {
  lat: 19.4326,
  lng: -99.1332,
};

// 13 Categorías con subcategorías expandidas
const CATEGORIES = {
  restaurantes: {
    name: 'Restaurantes & Comida',
    icon: Utensils,
    subcategories: ['Taquerías', 'Comida Corrida', 'Comida Rápida', 'Pizzerías', 'Mariscos', 'Comida Mexicana', 'Internacional', 'Postres/Heladerías', 'Vegano', 'Sushi', 'Bufet', 'Food Trucks']
  },
  bares: {
    name: 'Bares y Cafeterías',
    icon: Coffee,
    subcategories: ['Cafeterías', 'Bares/Cantinas', 'Cervecerías', 'Coctelerías', 'Antros/Clubs']
  },
  tiendas: {
    name: 'Tiendas & Comercios',
    icon: ShoppingBag,
    subcategories: ['Abarrotes', 'Minisúper', 'Ropa y Calzado', 'Papelerías', 'Electrónicos', 'Ferreterías', 'Tlapalerías', 'Tornillerías', 'Material Eléctrico', 'Plomería y Tubería', 'Materiales de Construcción', 'Suministros Industriales', 'Pinturas y Barnices', 'Mueblerías', 'Tiendas de Mascotas', 'Joyerías', 'Floristerías', 'Jugueterías', 'Ópticas']
  },
  servicios: {
    name: 'Servicios Profesionales',
    icon: Briefcase,
    subcategories: ['Abogados', 'Contadores', 'Consultoría', 'Diseñadores', 'Notarías', 'Arquitectos', 'Recursos Humanos', 'Seguros', 'Fotografía', 'Marketing Digital', 'Proveedores Industriales', 'Logística y Transporte', 'Distribuidores Mayoristas', 'Mantenimiento Industrial']
  },
  hogar_autos: {
    name: 'Hogar, Reparaciones & Autos',
    icon: Wrench,
    subcategories: [
      'Taller Mecánico', 'Vulcanizadora', 'Alineación y Balanceo', 'Taller Eléctrico',
      'Motos', 'Tracto/Camiones', 'Servicios a Tractocamiones', 'Diesel', 'Boutique Automotriz', 'Lavado de Autos',
      'Plomería', 'Electricista', 'Cerrajero', 'Carpintería', 'Herrería', 'Vidriería', 'Limpieza', 'Lavanderías', 'Tintorerías', 'Planchadurías', 'Aire Acondicionado y Refrigeración', 'Fumigación', 'Mudanzas y Fletes'
    ]
  },
  salud: {
    name: 'Salud y Belleza',
    icon: HeartPulse,
    subcategories: ['Hospitales', 'Clínicas', 'Consultorios', 'Dentistas', 'Psicología', 'Veterinarias', 'Hospitales Veterinarios', 'Urgencias Veterinarias', 'Estéticas Caninas', 'Nutriólogos', 'Fisioterapia', 'Laboratorios', 'Farmacias', 'Insumos Médicos', 'Spa/Masajes', 'Masajes', 'Gimnasios', 'Barberías', 'Salones de Belleza', 'Uñas', 'SkinCare']
  },
  entretenimiento: {
    name: 'Entretenimiento',
    icon: Film,
    subcategories: ['Cines', 'Teatros', 'Parques', 'Boliche/Billar', 'Karaoke', 'Canchas Deportivas', 'Eventos']
  },
  educacion: {
    name: 'Educación',
    icon: GraduationCap,
    subcategories: ['Escuelas', 'Guarderías', 'Cursos y Talleres', 'Idiomas', 'Capacitación', 'Música/Danza']
  },
  // NUEVAS CATEGORÍAS
  alojamiento: {
    name: 'Alojamiento & Turismo',
    icon: Hotel,
    subcategories: ['Hoteles', 'Moteles', 'Airbnbs/Hospedaje', 'Cabañas', 'Tours', 'Agencias de Viaje', 'Balnearios']
  },
  inmobiliarias: {
    name: 'Inmobiliarias',
    icon: Home,
    subcategories: ['Locales Comerciales', 'Oficinas', 'Bodegas', 'Consultorios', 'Coworking', 'Naves Industriales', 'Terrenos Comerciales', 'Salones para Eventos', 'Pensiones para Autos', 'Garages y Cocheras', 'Estacionamientos Nocturnos', 'Cajones de Estacionamiento', 'Renta de Casas', 'Departamentos', 'Venta de Casas']
  },
  finanzas: {
    name: 'Finanzas & Seguros',
    icon: Banknote,
    subcategories: ['Bancos', 'Casas de Cambio', 'Préstamos', 'Seguros', 'Créditos', 'Inversiones', 'Contabilidad Fiscal']
  },
  tecnologia: {
    name: 'Tecnología',
    icon: Smartphone,
    subcategories: ['Reparación de Celulares', 'Cibercafés', 'Impresión/Copias', 'Desarrollo Web', 'Soporte Técnico', 'Venta de Equipos', 'Accesorios']
  },
  eventos: {
    name: 'Eventos & Fiestas',
    icon: PartyPopper,
    subcategories: ['Salones de Fiestas', 'Quinceañeras', 'Bodas', 'Catering', 'Fotógrafos', 'DJ/Música', 'Decoración', 'Piñatas', 'Pastelerías para Eventos']
  }
};

// Tags/Características
const BUSINESS_FEATURE_TAGS = [
  { id: 'pet_friendly', label: 'Pet Friendly', icon: Dog, color: 'amber' },
  { id: '24_hours', label: 'Abierto 24 hrs', icon: Clock, color: 'green' },
  { id: 'accepts_card', label: 'Acepta tarjeta', icon: CreditCard, color: 'blue' },
  { id: 'delivery', label: 'Entrega a domicilio', icon: Truck, color: 'purple' },
  { id: 'wifi', label: 'WiFi gratis', icon: Wifi, color: 'cyan' },
  { id: 'accessible', label: 'Accesible', icon: Accessibility, color: 'indigo' },
  { id: 'parking', label: 'Estacionamiento', icon: MapPin, color: 'gray' },
  { id: 'factura', label: 'Facturación', icon: Star, color: 'orange' },
];

const SPACE_FEATURE_TAGS = [
  { id: 'space_cctv', label: 'CCTV / circuito cerrado', icon: Shield, color: 'slate' },
  { id: 'space_contract', label: 'Renta con contrato', icon: FileText, color: 'emerald' },
  { id: 'space_guard', label: 'Guardia / vigilancia', icon: Shield, color: 'blue' },
  { id: 'space_24_7_access', label: 'Acceso 24/7', icon: Clock, color: 'green' },
  { id: 'space_monthly_rent', label: 'Renta por mes', icon: Banknote, color: 'amber' },
  { id: 'space_night_parking', label: 'Pensión nocturna', icon: Car, color: 'indigo' },
  { id: 'space_car_garage', label: 'Garage para autos', icon: Car, color: 'gray' },
  { id: 'parking', label: 'Estacionamiento', icon: MapPin, color: 'gray' },
  { id: 'accessible', label: 'Accesible', icon: Accessibility, color: 'indigo' },
  { id: 'factura', label: 'Facturación', icon: Star, color: 'orange' },
];

const SPACE_TYPES = [
  'Local comercial',
  'Oficina',
  'Bodega',
  'Consultorio',
  'Coworking',
  'Nave industrial',
  'Terreno comercial',
  'Salón para eventos',
  'Pensión para autos',
  'Garage / cochera',
  'Estacionamiento nocturno',
  'Cajón de estacionamiento',
  'Otro espacio'
];

const SPACE_TYPE_SUBCATEGORY = {
  'Local comercial': 'Locales Comerciales',
  Oficina: 'Oficinas',
  Bodega: 'Bodegas',
  Consultorio: 'Consultorios',
  Coworking: 'Coworking',
  'Nave industrial': 'Naves Industriales',
  'Terreno comercial': 'Terrenos Comerciales',
  'Salón para eventos': 'Salones para Eventos',
  'Pensión para autos': 'Pensiones para Autos',
  'Garage / cochera': 'Garages y Cocheras',
  'Estacionamiento nocturno': 'Estacionamientos Nocturnos',
  'Cajón de estacionamiento': 'Cajones de Estacionamiento'
};

export default function BusinessFormPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const mapRef = useRef(null);
  const formStarted = useRef(false);

  const { isLoaded } = useSharedGoogleMaps();
  const [publicationType, setPublicationType] = useState(location.pathname.startsWith('/space/') ? 'space_rental' : 'business');
  const [imageFiles, setImageFiles] = useState([]);
  const [wantDeliApp, setWantDeliApp] = useState(false);
  const [isPrivateKitchen, setIsPrivateKitchen] = useState(false);
  const [hoursPreset, setHoursPreset] = useState('mon_sat');
  const [openTime, setOpenTime] = useState('09:00');
  const [closeTime, setCloseTime] = useState('21:00');
  const [geocoding, setGeocoding] = useState(false);

  // Estado para el modal de upgrade
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [businessCount, setBusinessCount] = useState(0);
  const [checkingLimit, setCheckingLimit] = useState(true);

  const [form, setForm] = useState({
    business_name: "",
    category: publicationType === 'space_rental' ? 'inmobiliarias' : '',
    subcategory: publicationType === 'space_rental' ? 'Locales Comerciales' : '',
    description: "",
    address: "",
    phone: "",
    website: "",
    latitude: null,
    longitude: null,
    images: [],
    listing_type: publicationType,
    space_type: publicationType === 'space_rental' ? 'Local comercial' : '',
    monthly_rent: '',
    rent_currency: 'MXN',
    area_sqm: '',
    available_from: '',
    // Redes sociales (Premium)
    instagram: "",
    facebook: "",
    tiktok: "",
    whatsapp: "",
    // Tags de características
    tags: []
  });

  const [submitting, setSubmitting] = useState(false);
  const trackBusinessStep = (eventName, errorCode = null, attemptId = null) => {
    void trackAuthFunnelEvent(eventName, {
      funnel: 'business', method: publicationType, userId: user?.id || null, errorCode,
      metadata: attemptId ? { attempt_id: attemptId } : {}
    });
  };
  useEffect(() => {
    void trackAuthFunnelEvent('business_form_view', {
      funnel: 'business', method: publicationType, userId: user?.id || null,
      dedupeKey: 'business_form_view_' + publicationType
    });
  }, [publicationType, user?.id]);
  const [mapCenter, setMapCenter] = useState(defaultCenter);
  const [mapLoaded, setMapLoaded] = useState(false);

  const checkBusinessLimit = useCallback(async () => {
    if (!user?.id) return;
    try {
      setCheckingLimit(true);

      // Contar negocios del usuario
      const { count } = await supabase
        .from('businesses')
        .select('*', { count: 'exact', head: true })
        .eq('owner_id', user.id);

      setBusinessCount(count || 0);
    } catch (error) {
      console.error('Error checking business limit:', error);
    } finally {
      setCheckingLimit(false);
    }
  }, [user]);

  // Verificar el limite sin bloquear la opcion de publicar espacios.
  useEffect(() => {
    if (user) checkBusinessLimit();
  }, [user, checkBusinessLimit]);

  const selectPublicationType = (type) => {
    setPublicationType(type);
    setImageFiles([]);
    setForm((previous) => ({
      ...previous,
      listing_type: type,
      ...(type === 'space_rental'
        ? {
            category: 'inmobiliarias',
            subcategory: 'Locales Comerciales',
            space_type: 'Local comercial',
            tags: previous.tags.filter((tag) => SPACE_FEATURE_TAGS.some((spaceTag) => spaceTag.id === tag))
          }
        : {
            category: '',
            subcategory: '',
            space_type: '',
            monthly_rent: '',
            area_sqm: '',
            available_from: '',
            tags: previous.tags.filter((tag) => BUSINESS_FEATURE_TAGS.some((businessTag) => businessTag.id === tag))
          })
    }));
  };

  const handleImageSelection = (event) => {
    const selected = Array.from(event.target.files || []);
    const maxAllowed = publicationType === 'space_rental' ? 5 : 1; if (selected.length > maxAllowed) {
      toast.error(publicationType === 'space_rental' ? 'Puedes subir hasta 5 fotos por espacio.' : 'Puedes subir 1 foto de portada o fachada al registrar.');
      event.target.value = '';
      return;
    }
    const invalid = selected.find((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024);
    if (invalid) {
      toast.error('Usa fotos JPG, PNG o WebP de hasta 5 MB cada una.');
      event.target.value = '';
      return;
    }
    setImageFiles(selected);
  };

  const handleChange = (e) => {
    if (!formStarted.current) {
      formStarted.current = true;
      trackBusinessStep('business_form_start');
    }
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
      // Reset subcategory cuando cambia la categoría
      ...(name === 'category' ? { subcategory: '' } : {}),
      ...(name === 'space_type' && SPACE_TYPE_SUBCATEGORY[value] ? { subcategory: SPACE_TYPE_SUBCATEGORY[value] } : {})
    }));
  };

  const toggleTag = (tagId) => {
    setForm(prev => ({
      ...prev,
      tags: prev.tags.includes(tagId)
        ? prev.tags.filter(t => t !== tagId)
        : [...prev.tags, tagId]
    }));
  };

  const onMapLoad = useCallback((map) => {
    mapRef.current = map;
    setMapLoaded(true);
    window.google?.maps?.event?.addListenerOnce(map, 'idle', () => {
      const mapDiv = map.getDiv();
      if (mapDiv) {
        mapDiv.querySelectorAll('[tabindex]').forEach(el => {
          el.setAttribute('tabindex', '-1');
        });
      }
    });
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const pos = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setMapCenter(pos);
          setForm(prev => ({ ...prev, latitude: pos.lat, longitude: pos.lng }));
        },
        () => console.log("Error obteniendo ubicación")
      );
    }
  }, []);

  const onMarkerDragEnd = (e) => {
    setForm(prev => ({
      ...prev,
      latitude: e.latLng.lat(),
      longitude: e.latLng.lng()
    }));
  };

  const onMapClick = (e) => {
    setForm(prev => ({
      ...prev,
      latitude: e.latLng.lat(),
      longitude: e.latLng.lng()
    }));
  };

  const buildOpeningHoursPayload = () => {
    if (publicationType === 'space_rental' || hoursPreset === 'none') return null;
    const range = hoursPreset === 'always' ? { open: '00:00', close: '23:59' } : { open: openTime, close: closeTime };
    const weekdays = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes'];
    const days = hoursPreset === 'weekdays'
      ? weekdays
      : hoursPreset === 'mon_sat'
        ? [...weekdays, 'sábado']
        : [...weekdays, 'sábado', 'domingo'];
    return Object.fromEntries(days.map((day) => [day, range]));
  };

  const geocodeTypedAddress = () => {
    const query = form.address.trim();
    if (!query) {
      toast.error('Escribe primero la calle, número y colonia o municipio.');
      return;
    }
    if (!window.google?.maps?.Geocoder) {
      toast.error('El mapa aún está cargando. Arrastra el pin rojo manualmente.');
      return;
    }
    setGeocoding(true);
    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ address: query, region: 'MX' }, (results, status) => {
      setGeocoding(false);
      if (status === 'OK' && results?.[0]?.geometry?.location) {
        const loc = results[0].geometry.location;
        const pos = { lat: loc.lat(), lng: loc.lng() };
        setMapCenter(pos);
        setForm((prev) => ({ ...prev, latitude: pos.lat, longitude: pos.lng }));
        if (mapRef.current?.panTo) mapRef.current.panTo(pos);
        toast.success('Ubicación encontrada. Ajusta el pin si es necesario.');
      } else {
        toast.error('No encontramos esa dirección exacta; arrastra el pin rojo en el mapa.');
      }
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const attemptId = createFunnelAttemptId();
    trackBusinessStep('business_submit', null, attemptId);
    if (!user?.id || user.is_anonymous) {
      trackBusinessStep('business_validation_error', 'missing_authentication', attemptId);
      toast.error("Debes iniciar sesión para registrar tu negocio");
      navigate(buildAuthPath('/login', location.pathname + location.search + location.hash));
      return;
    }

    if (publicationType === 'business' && businessCount >= 1 && !isPremiumPromoActive()) {
      const { data: isPremium, error: premiumError } = await supabase.rpc('get_user_premium_status', { user_id: user.id });
      if (premiumError || !isPremium) {
        trackBusinessStep('business_validation_error', premiumError ? getAuthErrorCode(premiumError) : 'business_limit', attemptId);
        setShowUpgradeModal(true);
        return;
      }
    }

    // Validación de campos requeridos
    if (!form.business_name.trim()) {
      trackBusinessStep('business_validation_error', 'missing_name', attemptId);
      toast.error("El nombre del negocio es obligatorio");
      return;
    }
    if (!form.category) {
      trackBusinessStep('business_validation_error', 'missing_category', attemptId);
      toast.error("Selecciona una categoría");
      return;
    }
    if (form.latitude == null || form.longitude == null || !Number.isFinite(Number(form.latitude)) || !Number.isFinite(Number(form.longitude))) {
      trackBusinessStep('business_validation_error', 'missing_location', attemptId);
      toast.error("Por favor selecciona la ubicación en el mapa");
      return;
    }
    if (!form.address.trim()) {
      trackBusinessStep('business_validation_error', 'missing_address', attemptId);
      toast.error("Escribe la direccion de tu negocio");
      return;
    }
    if (!form.subcategory) {
      trackBusinessStep('business_validation_error', 'missing_subcategory', attemptId);
      toast.error("Selecciona una subcategoria");
      return;
    }
    if (publicationType === 'space_rental' && (!form.space_type || !form.monthly_rent || Number(form.monthly_rent) < 0)) {
      trackBusinessStep('business_validation_error', 'missing_space_details', attemptId);
      toast.error('Indica el tipo de espacio y su renta mensual.');
      return;
    }

    try {
      setSubmitting(true);
      const createdBusiness = await createBusiness({ ...form, opening_hours: buildOpeningHoursPayload(), listing_type: publicationType }, user, { imageFiles });
      if (createdBusiness?.id) {
        trackBusinessStep('business_created', null, attemptId);
        trackBusinessCreated(createdBusiness.id, createdBusiness.name || form.business_name, {
          category: createdBusiness.category || form.category,
          subcategory: createdBusiness.subcategory || form.subcategory,
          city: localStorage.getItem('userCity') || null
        });
      }
      if (createdBusiness?.image_upload_warning) {
        trackBusinessStep('business_image_error', 'image_upload_failed', attemptId);
        toast.success('El espacio fue registrado. Podras agregar las fotos desde tu panel.');
      } else {
        toast.success(publicationType === 'space_rental' ? '¡Espacio enviado a revision!' : '¡Negocio registrado exitosamente!');
      }
      if (import.meta.env.VITE_DELIAPP_PREVIEW === 'true' && !Capacitor.isNativePlatform() && publicationType === 'business' && wantDeliApp && createdBusiness?.id) {
        const params = new URLSearchParams({
          businessId: createdBusiness.id,
          privateKitchen: isPrivateKitchen ? '1' : '0'
        });
        navigate(`/deliapp/negocios?${params.toString()}`);
      } else {
        navigate("/dashboard");
      }
    } catch (error) {
      trackBusinessStep('business_create_error', getAuthErrorCode(error), attemptId);
      console.error("Error al registrar negocio:", getAuthErrorCode(error));
      toast.error("No se pudo guardar el negocio. Revisa tus datos e inténtalo nuevamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCategoryData = form.category ? CATEGORIES[form.category] : null;
  const activeFeatureTags = publicationType === 'space_rental' ? SPACE_FEATURE_TAGS : BUSINESS_FEATURE_TAGS;

  // Componente para label con asterisco rojo
  const RequiredLabel = ({ children }) => (
    <label className="block text-sm font-medium text-gray-700 mb-1">
      {children} <span className="text-red-500">*</span>
    </label>
  );

  const OptionalLabel = ({ children }) => (
    <label className="block text-sm font-medium text-gray-700 mb-1">
      {children} <span className="text-gray-400 text-xs">(opcional)</span>
    </label>
  );

  // Loading state mientras verifica límites
  if (checkingLimit) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Verificando tu cuenta...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Modal de Upgrade */}
      <UpgradeRequiredModal
        isOpen={showUpgradeModal}
        onClose={() => {
          setShowUpgradeModal(false);
          navigate('/dashboard');
        }}
        currentBusinessCount={businessCount}
      />

      <div className="max-w-4xl mx-auto px-4 py-10">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-8 py-6">
            <h1 className="text-3xl font-bold text-white">
              {publicationType === 'space_rental' ? 'Publica un local o espacio en renta' : 'Registra tu Negocio'}
            </h1>
            <p className="text-blue-100 mt-2">
              {publicationType === 'space_rental'
                ? 'Cualquier usuario registrado puede enviar un espacio. Geobooker lo revisara antes de publicarlo.'
                : 'Únete a Geobooker y haz que miles de clientes te encuentren.'}
            </p>
          </div>

          {/* Barra de progreso de campos */}
          {import.meta.env.VITE_DELIAPP_PREVIEW === 'true' && !Capacitor.isNativePlatform() && publicationType !== 'space_rental' &&
            <div className="flex flex-col gap-2 bg-amber-50 px-8 py-4 border-b border-amber-200 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-bold text-indigo-950 flex items-center gap-2"><UtensilsCrossed className="h-4 w-4 text-amber-700" /> ¿Vendes comida o bebidas?</p><p className="text-xs text-amber-900">Guarda primero tu ficha aquí (puedes activar DeliApp abajo) para no perder tus datos.</p></div><button type="button" onClick={() => setWantDeliApp(true)} className="shrink-0 rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-800">{wantDeliApp ? '✓ DeliApp activado abajo' : 'Activar DeliApp al guardar'}</button></div>}
          <div className="bg-blue-50 px-8 py-3 border-b">
            <div className="flex items-center text-sm text-blue-700">
              <span className="mr-2">📌</span>
              <span>Los campos marcados con <span className="text-red-500 font-bold">*</span> son obligatorios</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-8">
            <section>
              <h2 className="text-lg font-semibold text-gray-900 mb-3">¿Que quieres publicar?</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => selectPublicationType('business')}
                  className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition ${publicationType === 'business' ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-gray-200 hover:border-blue-300'}`}
                >
                  <Store className="h-6 w-6" />
                  <span><strong className="block">Negocio o servicio</strong><span className="text-sm">Perfil comercial en el directorio</span></span>
                </button>
                <button
                  type="button"
                  onClick={() => selectPublicationType('space_rental')}
                  className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition ${publicationType === 'space_rental' ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-gray-200 hover:border-emerald-300'}`}
                >
                  <Home className="h-6 w-6" />
                  <span><strong className="block">Local o espacio en renta</strong><span className="text-sm">Local, oficina, bodega, consultorio y mas</span></span>
                </button>
              </div>
            </section>
            {/* Sección 1: Información Básica */}
            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
                <span className="bg-blue-100 text-blue-600 w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm">1</span>
                Información Básica
              </h2>
              <div className="grid md:grid-cols-2 gap-6">
                {/* Nombre */}
                <div>
                  <RequiredLabel>{publicationType === 'space_rental' ? 'Titulo del espacio' : 'Nombre del Negocio'}</RequiredLabel>
                  <input
                    type="text"
                    name="business_name"
                    value={form.business_name}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder={publicationType === 'space_rental' ? 'Ej. Local comercial en el centro' : 'Ej. Tacos El Paisa'}
                  />
                </div>

                {/* Categoría */}
                <div>
                  <RequiredLabel>Categoría</RequiredLabel>
                  <select
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    disabled={publicationType === 'space_rental'}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Selecciona una categoría</option>
                    {Object.entries(CATEGORIES).map(([key, cat]) => (
                      <option key={key} value={key}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                {/* Subcategoría (dinámica) */}
                {selectedCategoryData && (
                  <div>
                    <RequiredLabel>Subcategoría</RequiredLabel>
                    <select
                      name="subcategory"
                      value={form.subcategory}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="">Selecciona una subcategoría</option>
                      {selectedCategoryData.subcategories.map(sub => (
                        <option key={sub} value={sub}>{sub}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Descripción */}
                {publicationType === 'space_rental' && (
                  <>
                    <div>
                      <RequiredLabel>Tipo de espacio</RequiredLabel>
                      <select name="space_type" value={form.space_type} onChange={handleChange} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500">
                        <option value="">Selecciona el tipo</option>
                        {SPACE_TYPES.map((type) => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <RequiredLabel>Renta mensual</RequiredLabel>
                      <div className="flex gap-2">
                        <input type="number" min="0" step="0.01" name="monthly_rent" value={form.monthly_rent} onChange={handleChange} className="min-w-0 flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500" placeholder="15000" />
                        <select name="rent_currency" value={form.rent_currency} onChange={handleChange} className="w-28 px-3 py-3 border border-gray-300 rounded-lg">
                          {['MXN', 'USD', 'CAD', 'EUR'].map((currency) => <option key={currency}>{currency}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <OptionalLabel>Superficie en m²</OptionalLabel>
                      <input type="number" min="0" step="0.01" name="area_sqm" value={form.area_sqm} onChange={handleChange} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500" placeholder="85" />
                    </div>
                    <div>
                      <OptionalLabel>Disponible desde</OptionalLabel>
                      <input type="date" name="available_from" value={form.available_from} onChange={handleChange} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500" />
                    </div>
                  </>
                )}

                <div className="md:col-span-2">
                  <OptionalLabel>Descripción</OptionalLabel>
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder={publicationType === 'space_rental' ? 'Describe dimensiones, servicios, acceso, estacionamiento y condiciones generales...' : 'Describe tu negocio, productos o servicios...'}
                  />
                </div>
              </div>
            </section>

            {/* Sección 2: Ubicación */}
            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
                <span className="bg-blue-100 text-blue-600 w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm">2</span>
                Ubicación <span className="text-red-500 ml-1">*</span>
              </h2>
              <p className="text-sm text-gray-500 mb-4">
                📍 Arrastra el pin rojo hasta la ubicación exacta de tu negocio.
              </p>

              <div className="rounded-xl overflow-hidden border border-gray-300 shadow-sm mb-4">
                {isLoaded ? (
                  <GoogleMap
                    mapContainerStyle={mapContainerStyle}
                    center={mapCenter}
                    zoom={15}
                    onLoad={onMapLoad}
                    onClick={onMapClick}
                    options={{ streetViewControl: false, mapTypeControl: false }}
                  >
                    {mapLoaded && form.latitude && form.longitude && (
                      <MarkerF
                        position={{
                          lat: parseFloat(form.latitude),
                          lng: parseFloat(form.longitude)
                        }}
                        draggable={true}
                        onDragEnd={onMarkerDragEnd}
                      />
                    )}
                  </GoogleMap>
                ) : (
                  <div className="flex items-center justify-center h-64 bg-gray-50">
                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600"></div>
                  </div>
                )}
              </div>

              <div>
                <RequiredLabel>Dirección escrita</RequiredLabel>
                <input
                  type="text"
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Calle, número, colonia, municipio..."
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <button type="button" onClick={geocodeTypedAddress} disabled={geocoding} className="inline-flex items-center gap-2 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"><Search className="h-3.5 w-3.5" /> {geocoding ? 'Buscando en mapa...' : 'Ubicar dirección en el mapa'}</button>
                  {form.latitude && form.longitude && <span className="text-xs text-emerald-700 font-medium">✓ Pin fijado ({Number(form.latitude).toFixed(5)}, {Number(form.longitude).toFixed(5)})</span>}
                </div>
              </div>
            </section>

            {/* Sección 3: Contacto */}
            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
                <span className="bg-blue-100 text-blue-600 w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm">3</span>
                Contacto
              </h2>
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <OptionalLabel>Teléfono</OptionalLabel>
                  <PhoneInput
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="55 1234 5678"
                  />
                </div>
                <div>
                  <OptionalLabel>Sitio Web</OptionalLabel>
                  <input
                    type="url"
                    name="website"
                    value={form.website}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="https://..."
                  />
                </div>
              </div>
            </section>

            {publicationType === 'business' && (
              <section className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-6 space-y-5">
                <h2 className="text-xl font-semibold text-gray-800 flex items-center">
                  <Clock className="w-5 h-5 mr-2 text-indigo-600" />
                  Horarios y Venta de Comida (Opcional)
                </h2>
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <OptionalLabel>Días de atención</OptionalLabel>
                    <select value={hoursPreset} onChange={(e) => setHoursPreset(e.target.value)} className="w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-white">
                      <option value="mon_sat">Lunes a Sábado</option>
                      <option value="daily">Todos los días</option>
                      <option value="weekdays">Lunes a Viernes</option>
                      <option value="always">Abierto 24 horas</option>
                      <option value="none">Configurar después</option>
                    </select>
                  </div>
                  {!['none', 'always'].includes(hoursPreset) && (
                    <>
                      <div>
                        <OptionalLabel>Hora de apertura</OptionalLabel>
                        <input type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} className="w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-white" />
                      </div>
                      <div>
                        <OptionalLabel>Hora de cierre</OptionalLabel>
                        <input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} className="w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-white" />
                      </div>
                    </>
                  )}
                </div>

                {import.meta.env.VITE_DELIAPP_PREVIEW === 'true' && !Capacitor.isNativePlatform() && (
                  <div className="rounded-xl border border-amber-300 bg-white p-4 space-y-3">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input type="checkbox" checked={wantDeliApp} onChange={(e) => setWantDeliApp(e.target.checked)} className="mt-1 h-5 w-5 rounded border-amber-400 text-indigo-600" />
                      <span>
                        <strong className="block text-sm text-indigo-950">También quiero vender comida con DeliApp (al guardar)</strong>
                        <span className="block text-xs text-gray-600">Al guardar tu negocio pasarás directo a completar tu menú, cocina digital y verificación sin perder datos.</span>
                      </span>
                    </label>
                    {wantDeliApp && (
                      <label className="flex items-start gap-3 pl-8 cursor-pointer text-xs text-gray-700">
                        <input type="checkbox" checked={isPrivateKitchen} onChange={(e) => setIsPrivateKitchen(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600" />
                        <span>Es cocina por encargo / privada: ocultar pin público en DeliApp y recibir pedidos solo por enlace directo o entrega.</span>
                      </label>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Sección 4: Características (Tags) */}
            <section className="bg-gradient-to-r from-green-50 to-emerald-50 p-6 rounded-xl border border-green-100">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
                <span className="bg-green-500 text-white w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm">4</span>
                {publicationType === 'space_rental' ? 'Características del espacio en renta' : 'Características de tu Negocio'}
              </h2>
              <p className="text-sm text-gray-500 mb-4">
                {publicationType === 'space_rental'
                  ? 'Selecciona las condiciones, seguridad y modalidad de renta que apliquen al espacio:'
                  : 'Selecciona las características que apliquen a tu negocio:'}
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {activeFeatureTags.map(tag => {
                  const Icon = tag.icon;
                  const isSelected = form.tags.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className={`flex items-center gap-2 p-3 rounded-xl border-2 transition-all ${isSelected
                        ? 'border-green-500 bg-green-100 text-green-700'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                        }`}
                    >
                      <Icon className={`w-5 h-5 ${isSelected ? 'text-green-600' : 'text-gray-400'}`} />
                      <span className="text-sm font-medium">{tag.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Sección 5: Redes Sociales (Premium) */}
            <section className="bg-gradient-to-r from-purple-50 to-pink-50 p-6 rounded-xl border border-purple-100">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
                <span className="bg-gradient-to-r from-purple-500 to-pink-500 text-white w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm">5</span>
                Redes Sociales
                <span className="ml-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs px-2 py-0.5 rounded-full">PREMIUM</span>
              </h2>
              <p className="text-sm text-gray-500 mb-4">
                Conecta tus redes para que tus clientes te sigan.
              </p>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
                    <span className="text-pink-500 mr-2">📸</span> Instagram
                  </label>
                  <input
                    type="text"
                    name="instagram"
                    value={form.instagram}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pink-500"
                    placeholder="@tunegocio"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
                    <span className="text-blue-600 mr-2">👥</span> Facebook
                  </label>
                  <input
                    type="text"
                    name="facebook"
                    value={form.facebook}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="facebook.com/tunegocio"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
                    <span className="mr-2">🎵</span> TikTok
                  </label>
                  <input
                    type="text"
                    name="tiktok"
                    value={form.tiktok}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500"
                    placeholder="@tunegocio"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
                    <span className="text-green-500 mr-2">💬</span> WhatsApp
                  </label>
                  <PhoneInput
                    name="whatsapp"
                    value={form.whatsapp}
                    onChange={handleChange}
                    placeholder="55 1234 5678"
                  />
                </div>
              </div>
            </section>

            {publicationType === 'space_rental' ? (
              <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                <h2 className="mb-2 flex items-center text-lg font-semibold text-emerald-900">
                  <ImagePlus className="mr-2 h-5 w-5" /> Fotos del espacio
                </h2>
                <p className="mb-4 text-sm text-emerald-800">Sube hasta 5 fotos JPG, PNG o WebP. Maximo 5 MB por imagen.</p>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white hover:bg-emerald-800">
                  <ImagePlus className="h-4 w-4" /> Seleccionar fotos
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleImageSelection} className="hidden" />
                </label>
                {imageFiles.length > 0 && (
                  <div className="mt-4 flex items-center justify-between rounded-lg bg-white px-4 py-3 text-sm text-emerald-900">
                    <span>{imageFiles.length} foto(s) listas para subir</span>
                    <button type="button" onClick={() => setImageFiles([])} className="rounded p-1 hover:bg-emerald-100" aria-label="Quitar fotos"><X className="h-4 w-4" /></button>
                  </div>
                )}
              </section>
            ) : (
              <section className="bg-blue-50 border border-blue-200 rounded-xl p-5">
                <h2 className="text-lg font-semibold text-blue-800 mb-2 flex items-center">
                  <ImagePlus className="mr-2 h-5 w-5" /> Foto de fachada o logo (opcional)
                </h2>
                <p className="text-sm text-blue-800 mb-3">
                  Sube 1 foto principal JPG, PNG o WebP (máx. 5 MB) para que tu negocio o restaurante destaque desde el primer día. Después podrás ampliar tu galería (hasta 10 fotos con Premium) desde tu panel.
                </p>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">
                  <ImagePlus className="h-4 w-4" /> Seleccionar foto inicial
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageSelection} className="hidden" />
                </label>
                {imageFiles.length > 0 && (
                  <div className="mt-4 flex items-center justify-between rounded-lg bg-white px-4 py-3 text-sm text-blue-900">
                    <span>{imageFiles[0].name} lista para subir</span>
                    <button type="button" onClick={() => setImageFiles([])} className="rounded p-1 hover:bg-blue-100" aria-label="Quitar foto"><X className="h-4 w-4" /></button>
                  </div>
                )}
              </section>
            )}

            {/* Botones */}
            <div className="pt-6 border-t border-gray-200 flex justify-between items-center">
              <p className="text-sm text-gray-500">
                <span className="text-red-500">*</span> Campos obligatorios
              </p>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  className="px-6 py-3 text-gray-700 font-medium hover:bg-gray-100 rounded-lg transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-bold rounded-lg shadow-lg hover:shadow-xl transition transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? "Registrando..." : publicationType === 'space_rental' ? 'Enviar espacio a revision' : "Registrar Negocio 🚀"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
