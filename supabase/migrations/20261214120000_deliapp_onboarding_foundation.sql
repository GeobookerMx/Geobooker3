-- Fase 1: Base unificada Geobooker <-> DeliApp (buckets, expedientes, documentos, menú y guardia anti-autoaprobación).

-- 1. Asegurar los 3 buckets de DeliApp en storage.buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'deliapp-verification',
    'deliapp-verification',
    FALSE,
    8388608,
    ARRAY['application/pdf', 'image/jpeg', 'image/png']
  ),
  (
    'deliapp-media-drafts',
    'deliapp-media-drafts',
    FALSE,
    8388608,
    ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'deliapp-catalog',
    'deliapp-catalog',
    TRUE,
    2097152,
    ARRAY['image/jpeg', 'image/webp', 'image/png']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Perfil operativo de comercio/restaurante ligado 1:1 a businesses.id (opcional) y owner_id
CREATE TABLE IF NOT EXISTS public.deliapp_merchants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID UNIQUE REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  legal_entity_type TEXT NOT NULL DEFAULT 'persona_fisica'
    CHECK (legal_entity_type IN ('persona_fisica', 'persona_moral')),
  legal_name TEXT,
  tax_id_rfc TEXT,
  payout_clabe_last4 TEXT CHECK (payout_clabe_last4 IS NULL OR payout_clabe_last4 ~ '^[0-9]{4}$'),
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  branch_name TEXT NOT NULL,
  cuisine_type TEXT NOT NULL DEFAULT 'Restaurante',
  city TEXT NOT NULL DEFAULT 'Coacalco de Berriozábal',
  operational_address TEXT,
  is_private_kitchen BOOLEAN NOT NULL DEFAULT FALSE,
  show_public_pin BOOLEAN NOT NULL DEFAULT FALSE,
  kitchen_open BOOLEAN NOT NULL DEFAULT FALSE,
  prep_time_minutes INTEGER NOT NULL DEFAULT 25 CHECK (prep_time_minutes BETWEEN 5 AND 180),
  delivery_radius_km NUMERIC(4,1) NOT NULL DEFAULT 5.0 CHECK (delivery_radius_km BETWEEN 0.5 AND 30.0),
  kitchen_hours JSONB,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'suspended')),
  review_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  privacy_accepted_at TIMESTAMPTZ,
  terms_version TEXT NOT NULL DEFAULT '2026-12',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deliapp_merchants_owner ON public.deliapp_merchants(owner_id);
CREATE INDEX IF NOT EXISTS idx_deliapp_merchants_status ON public.deliapp_merchants(status);

-- 3. Expediente operativo de repartidor ligado a auth.users
CREATE TABLE IF NOT EXISTS public.deliapp_couriers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  city TEXT NOT NULL DEFAULT 'Coacalco de Berriozábal',
  preferred_zone TEXT,
  phone TEXT NOT NULL,
  phone_verified_at TIMESTAMPTZ,
  full_legal_name TEXT NOT NULL,
  vehicle_type TEXT NOT NULL
    CHECK (vehicle_type IN ('Bicicleta', 'Bicicleta eléctrica', 'Motocicleta', 'Automóvil')),
  vehicle_brand_model TEXT,
  plate_number TEXT,
  license_expiry DATE,
  identity_doc_type TEXT NOT NULL DEFAULT 'INE'
    CHECK (identity_doc_type IN ('INE', 'Licencia vigente')),
  has_thermal_bag BOOLEAN NOT NULL DEFAULT FALSE,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  payout_clabe_last4 TEXT CHECK (payout_clabe_last4 IS NULL OR payout_clabe_last4 ~ '^[0-9]{4}$'),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'suspended')),
  is_available BOOLEAN NOT NULL DEFAULT FALSE,
  review_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  privacy_accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  privacy_version TEXT NOT NULL DEFAULT '2026-12',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deliapp_couriers_status ON public.deliapp_couriers(status);

-- 4. Metadatos de documentos y material de catálogo gestionados por servidor
CREATE TABLE IF NOT EXISTS public.deliapp_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_type TEXT NOT NULL CHECK (subject_type IN ('merchant', 'courier')),
  subject_id UUID NOT NULL,
  doc_kind TEXT NOT NULL CHECK (
    doc_kind IN (
      'ine_front',
      'ine_back',
      'driver_license',
      'circulation_card',
      'insurance_policy',
      'selfie',
      'constancia_fiscal',
      'menu_pdf',
      'dish_photo',
      'promo_banner',
      'store_cover'
    )
  ),
  bucket_id TEXT NOT NULL CHECK (bucket_id IN ('deliapp-verification', 'deliapp-media-drafts', 'deliapp-catalog')),
  storage_path TEXT NOT NULL UNIQUE,
  original_filename TEXT,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 8388608),
  status TEXT NOT NULL DEFAULT 'uploaded'
    CHECK (status IN ('uploaded', 'in_review', 'approved', 'rejected', 'expired')),
  review_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deliapp_documents_subject ON public.deliapp_documents(subject_type, subject_id);
CREATE INDEX IF NOT EXISTS idx_deliapp_documents_owner ON public.deliapp_documents(owner_id);

-- 5. Menú inicial estructurado por sucursal
CREATE TABLE IF NOT EXISTS public.deliapp_menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES public.deliapp_merchants(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price_cents INTEGER NOT NULL CHECK (price_cents > 0 AND price_cents <= 10000000),
  category TEXT NOT NULL DEFAULT 'Platillos',
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  image_path TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deliapp_menu_items_merchant ON public.deliapp_menu_items(merchant_id);

-- 6. Funciones y triggers de seguridad: ningún usuario puede auto-aprobarse ni activarse sin revisión admin
CREATE OR REPLACE FUNCTION public.deliapp_is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(auth.role(), '') = 'service_role'
    OR EXISTS (SELECT 1 FROM public.admin_users WHERE id = auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.guard_deliapp_merchant_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := NOW();

  IF public.deliapp_is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.owner_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'owner_id_mismatch';
    END IF;
    IF NEW.status NOT IN ('draft', 'pending_review') THEN
      NEW.status := 'pending_review';
    END IF;
    NEW.kitchen_open := FALSE;
    NEW.show_public_pin := FALSE;
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.review_notes := NULL;
    RETURN NEW;
  END IF;

  -- En UPDATE por dueño: impedir escalación de estado o campos de auditoría
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'owner_immutable';
  END IF;

  IF OLD.status <> 'approved' THEN
    IF NEW.status NOT IN ('draft', 'pending_review') THEN
      NEW.status := OLD.status;
    END IF;
    NEW.kitchen_open := FALSE;
    NEW.show_public_pin := FALSE;
  ELSE
    -- Si ya está aprobado, puede pausar/abrir cocina o pin, pero no cambiar su propio status ni metadata de revisión
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      NEW.status := OLD.status;
    END IF;
  END IF;

  IF NEW.is_private_kitchen THEN
    NEW.show_public_pin := FALSE;
  END IF;

  NEW.reviewed_by := OLD.reviewed_by;
  NEW.reviewed_at := OLD.reviewed_at;
  NEW.review_notes := OLD.review_notes;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_deliapp_merchant_write ON public.deliapp_merchants;
CREATE TRIGGER trg_guard_deliapp_merchant_write
  BEFORE INSERT OR UPDATE ON public.deliapp_merchants
  FOR EACH ROW EXECUTE FUNCTION public.guard_deliapp_merchant_write();

CREATE OR REPLACE FUNCTION public.guard_deliapp_courier_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := NOW();

  IF public.deliapp_is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'user_id_mismatch';
    END IF;
    IF NEW.status NOT IN ('draft', 'pending_review') THEN
      NEW.status := 'pending_review';
    END IF;
    NEW.is_available := FALSE;
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.review_notes := NULL;
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'user_immutable';
  END IF;

  IF OLD.status <> 'approved' THEN
    IF NEW.status NOT IN ('draft', 'pending_review') THEN
      NEW.status := OLD.status;
    END IF;
    NEW.is_available := FALSE;
  ELSE
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      NEW.status := OLD.status;
    END IF;
  END IF;

  NEW.reviewed_by := OLD.reviewed_by;
  NEW.reviewed_at := OLD.reviewed_at;
  NEW.review_notes := OLD.review_notes;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_deliapp_courier_write ON public.deliapp_couriers;
CREATE TRIGGER trg_guard_deliapp_courier_write
  BEFORE INSERT OR UPDATE ON public.deliapp_couriers
  FOR EACH ROW EXECUTE FUNCTION public.guard_deliapp_courier_write();

-- 7. Row Level Security
ALTER TABLE public.deliapp_merchants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliapp_couriers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliapp_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliapp_menu_items ENABLE ROW LEVEL SECURITY;

-- Merchants
DROP POLICY IF EXISTS deliapp_merchants_owner_select ON public.deliapp_merchants;
CREATE POLICY deliapp_merchants_owner_select ON public.deliapp_merchants
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.deliapp_is_admin());

DROP POLICY IF EXISTS deliapp_merchants_public_approved_select ON public.deliapp_merchants;
CREATE POLICY deliapp_merchants_public_approved_select ON public.deliapp_merchants
  FOR SELECT TO anon, authenticated
  USING (status = 'approved' AND is_private_kitchen = FALSE AND show_public_pin = TRUE);

DROP POLICY IF EXISTS deliapp_merchants_owner_insert ON public.deliapp_merchants;
CREATE POLICY deliapp_merchants_owner_insert ON public.deliapp_merchants
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS deliapp_merchants_owner_update ON public.deliapp_merchants;
CREATE POLICY deliapp_merchants_owner_update ON public.deliapp_merchants
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.deliapp_is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.deliapp_is_admin());

-- Couriers
DROP POLICY IF EXISTS deliapp_couriers_owner_select ON public.deliapp_couriers;
CREATE POLICY deliapp_couriers_owner_select ON public.deliapp_couriers
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.deliapp_is_admin());

DROP POLICY IF EXISTS deliapp_couriers_owner_insert ON public.deliapp_couriers;
CREATE POLICY deliapp_couriers_owner_insert ON public.deliapp_couriers
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS deliapp_couriers_owner_update ON public.deliapp_couriers;
CREATE POLICY deliapp_couriers_owner_update ON public.deliapp_couriers
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.deliapp_is_admin())
  WITH CHECK (user_id = auth.uid() OR public.deliapp_is_admin());

-- Documents (lectura dueño o admin; inserción/gestión vía servidor autorizado)
DROP POLICY IF EXISTS deliapp_documents_owner_select ON public.deliapp_documents;
CREATE POLICY deliapp_documents_owner_select ON public.deliapp_documents
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.deliapp_is_admin());

-- Menu items
DROP POLICY IF EXISTS deliapp_menu_items_public_select ON public.deliapp_menu_items;
CREATE POLICY deliapp_menu_items_public_select ON public.deliapp_menu_items
  FOR SELECT TO anon, authenticated
  USING (
    owner_id = auth.uid()
    OR public.deliapp_is_admin()
    OR EXISTS (
      SELECT 1 FROM public.deliapp_merchants m
      WHERE m.id = merchant_id AND m.status = 'approved'
    )
  );

DROP POLICY IF EXISTS deliapp_menu_items_owner_write ON public.deliapp_menu_items;
CREATE POLICY deliapp_menu_items_owner_write ON public.deliapp_menu_items
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() OR public.deliapp_is_admin())
  WITH CHECK (
    (owner_id = auth.uid() AND EXISTS (
      SELECT 1 FROM public.deliapp_merchants m
      WHERE m.id = merchant_id AND m.owner_id = auth.uid()
    ))
    OR public.deliapp_is_admin()
  );

-- 8. RPC de revisión para administradores
CREATE OR REPLACE FUNCTION public.admin_review_deliapp_subject(
  p_subject_type TEXT,
  p_subject_id UUID,
  p_status TEXT,
  p_review_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin UUID := auth.uid();
BEGIN
  IF NOT public.deliapp_is_admin() THEN
    RAISE EXCEPTION 'admin_required';
  END IF;

  IF p_status NOT IN ('approved', 'changes_requested', 'suspended', 'pending_review') THEN
    RAISE EXCEPTION 'invalid_status';
  END IF;

  IF p_subject_type = 'merchant' THEN
    UPDATE public.deliapp_merchants
    SET
      status = p_status,
      review_notes = p_review_notes,
      reviewed_by = v_admin,
      reviewed_at = NOW(),
      kitchen_open = CASE WHEN p_status IN ('changes_requested', 'suspended') THEN FALSE ELSE kitchen_open END,
      show_public_pin = CASE WHEN p_status IN ('changes_requested', 'suspended') OR is_private_kitchen THEN FALSE ELSE show_public_pin END,
      updated_at = NOW()
    WHERE id = p_subject_id;
  ELSIF p_subject_type = 'courier' THEN
    UPDATE public.deliapp_couriers
    SET
      status = p_status,
      review_notes = p_review_notes,
      reviewed_by = v_admin,
      reviewed_at = NOW(),
      is_available = CASE WHEN p_status <> 'approved' THEN FALSE ELSE is_available END,
      updated_at = NOW()
    WHERE id = p_subject_id;
  ELSE
    RAISE EXCEPTION 'invalid_subject_type';
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'subject_not_found';
  END IF;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'subject_type', p_subject_type,
    'subject_id', p_subject_id,
    'status', p_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_deliapp_subject(TEXT, UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_deliapp_subject(TEXT, UUID, TEXT, TEXT) TO authenticated, service_role;
