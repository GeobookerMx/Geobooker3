-- Phase 3: DeliApp Pilot Real Operations (No Stripe required)
-- Server-side order pricing, state-machine RPCs, delivery PIN verification,
-- cash custody reconciliation, masked private-kitchen catalog, and Admin overview KPIs.

-- 1. Operational columns on deliapp_orders
ALTER TABLE public.deliapp_orders
    ADD COLUMN IF NOT EXISTS fulfillment_mode text NOT NULL DEFAULT 'delivery'
        CHECK (fulfillment_mode IN ('delivery', 'pickup')),
    ADD COLUMN IF NOT EXISTS items_json jsonb NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS delivery_address text,
    ADD COLUMN IF NOT EXISTS delivery_notes text,
    ADD COLUMN IF NOT EXISTS cash_change_for_cents integer
        CHECK (cash_change_for_cents IS NULL OR cash_change_for_cents >= 0),
    ADD COLUMN IF NOT EXISTS pickup_qr_code text,
    ADD COLUMN IF NOT EXISTS delivery_pin_code text,
    ADD COLUMN IF NOT EXISTS courier_cash_remittance_note text,
    ADD COLUMN IF NOT EXISTS courier_cash_remitted_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_deliapp_orders_open_offers
    ON public.deliapp_orders (status, fulfillment_mode, created_at DESC)
    WHERE courier_id IS NULL;

-- 2. Public-safe catalog view (approved merchants only; masks private kitchen address and hides fiscal/bank fields)
CREATE OR REPLACE VIEW public.deliapp_public_merchants AS
SELECT
    m.id,
    m.business_id,
    m.branch_name,
    m.cuisine_type,
    m.city,
    m.prep_time_minutes,
    m.delivery_radius_km,
    m.is_private_kitchen,
    m.show_public_pin,
    m.kitchen_open,
    CASE
        WHEN m.is_private_kitchen THEN m.city || ' · Cocina privada (entrega por pedido)'
        ELSE m.operational_address
    END AS public_area_label
FROM public.deliapp_merchants m
WHERE m.status = 'approved';

GRANT SELECT ON public.deliapp_public_merchants TO anon, authenticated;

-- Allow reading active menu items of approved merchants
DROP POLICY IF EXISTS deliapp_menu_items_public_approved_select ON public.deliapp_menu_items;
CREATE POLICY deliapp_menu_items_public_approved_select ON public.deliapp_menu_items
    FOR SELECT USING (
        is_available = true
        AND EXISTS (
            SELECT 1 FROM public.deliapp_merchants m
            WHERE m.id = merchant_id AND m.status = 'approved'
        )
    );

-- 3. Server-side order creation (prevents client price/fee spoofing)
CREATE OR REPLACE FUNCTION public.deliapp_create_pilot_order(
    p_merchant_id uuid,
    p_items jsonb,
    p_fulfillment_mode text DEFAULT 'delivery',
    p_payment_method text DEFAULT 'cash',
    p_tip_cents integer DEFAULT 0,
    p_delivery_address text DEFAULT NULL,
    p_delivery_notes text DEFAULT NULL,
    p_distance_km numeric DEFAULT 2.0,
    p_cash_change_for_cents integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_merchant record;
    v_item jsonb;
    v_db_item record;
    v_qty integer;
    v_food_cents integer := 0;
    v_snapshot jsonb := '[]'::jsonb;
    v_km numeric := GREATEST(0.5, COALESCE(p_distance_km, 2.0));
    v_extra_km numeric;
    v_route_pay integer := 0;
    v_reserve integer := 0;
    v_service_fee integer := 0;
    v_min_charges integer := 0;
    v_delivery_fee integer := 0;
    v_tip integer := GREATEST(0, LEAST(COALESCE(p_tip_cents, 0), 50000));
    v_total integer := 0;
    v_comm_fee integer := 0;
    v_order_code text;
    v_pin text;
    v_qr text;
    v_order_id uuid;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Inicia sesión para realizar un pedido.';
    END IF;

    IF p_fulfillment_mode NOT IN ('delivery', 'pickup') THEN
        RAISE EXCEPTION 'Modalidad de entrega inválida.';
    END IF;

    IF p_payment_method NOT IN ('cash', 'transfer_pilot') THEN
        RAISE EXCEPTION 'En piloto sólo se admite efectivo o transferencia SPEI verificada.';
    END IF;

    IF p_fulfillment_mode = 'delivery' AND COALESCE(trim(p_delivery_address), '') = '' THEN
        RAISE EXCEPTION 'Ingresa la dirección de entrega.';
    END IF;

    SELECT id, branch_name, status, kitchen_open
    INTO v_merchant
    FROM public.deliapp_merchants
    WHERE id = p_merchant_id;

    IF NOT FOUND OR v_merchant.status <> 'approved' THEN
        RAISE EXCEPTION 'Este restaurante aún no está autorizado en DeliApp.';
    END IF;

    IF NOT v_merchant.kitchen_open THEN
        RAISE EXCEPTION 'La cocina digital de este restaurante está cerrada en este momento.';
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Agrega al menos un platillo a tu pedido.';
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_qty := COALESCE((v_item->>'qty')::integer, 0);
        IF v_qty <= 0 OR v_qty > 30 THEN
            RAISE EXCEPTION 'Cantidad de platillo inválida.';
        END IF;

        SELECT id, name, price_cents, is_available
        INTO v_db_item
        FROM public.deliapp_menu_items
        WHERE id = (v_item->>'item_id')::uuid
          AND merchant_id = p_merchant_id
          AND is_available = true;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Uno de los platillos seleccionados ya no está disponible.';
        END IF;

        v_food_cents := v_food_cents + (v_db_item.price_cents * v_qty);
        v_snapshot := v_snapshot || jsonb_build_object(
            'item_id', v_db_item.id,
            'name', v_db_item.name,
            'unit_price_cents', v_db_item.price_cents,
            'qty', v_qty,
            'line_total_cents', v_db_item.price_cents * v_qty
        );
    END LOOP;

    IF v_food_cents <= 0 THEN
        RAISE EXCEPTION 'El subtotal del pedido debe ser mayor a cero.';
    END IF;

    IF p_fulfillment_mode = 'delivery' THEN
        v_extra_km := GREATEST(0, v_km - 2.0);
        v_route_pay := 3600 + ROUND(v_extra_km * 600)::integer;
        v_reserve := ROUND(v_route_pay * 0.15)::integer;
        v_service_fee := ROUND(v_food_cents * 0.06)::integer;
        v_min_charges := (CEIL(((v_route_pay + v_reserve + 700 + 400 + 180) / ((1.0 / 1.16) - 0.036)) / 100.0) * 100)::integer;
        v_delivery_fee := GREATEST(5500 + ROUND(v_extra_km * 1000)::integer, v_min_charges - v_service_fee);
    ELSE
        v_tip := 0;
        v_route_pay := 0;
        v_service_fee := 0;
        v_delivery_fee := 0;
    END IF;

    -- Plan C commercial fee (5% of food)
    v_comm_fee := ROUND(v_food_cents * 0.05)::integer;
    v_total := v_food_cents + v_delivery_fee + v_service_fee + v_tip;

    v_order_code := 'DA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    v_pin := lpad((floor(random() * 9000) + 1000)::integer::text, 4, '0');
    v_qr := 'QR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

    INSERT INTO public.deliapp_orders (
        order_code,
        customer_user_id,
        merchant_id,
        fulfillment_mode,
        payment_method,
        cash_custody_status,
        distance_km,
        food_subtotal_cents,
        delivery_fee_cents,
        service_fee_cents,
        tip_cents,
        customer_total_cents,
        courier_route_pay_cents,
        merchant_commercial_fee_cents,
        merchant_net_payout_cents,
        items_json,
        delivery_address,
        delivery_notes,
        cash_change_for_cents,
        pickup_qr_code,
        delivery_pin_code,
        status
    )
    VALUES (
        v_order_code,
        v_uid,
        p_merchant_id,
        p_fulfillment_mode,
        p_payment_method,
        'not_applicable',
        v_km,
        v_food_cents,
        v_delivery_fee,
        v_service_fee,
        v_tip,
        v_total,
        v_route_pay,
        v_comm_fee,
        GREATEST(0, v_food_cents - v_comm_fee),
        v_snapshot,
        NULLIF(trim(COALESCE(p_delivery_address, '')), ''),
        NULLIF(trim(COALESCE(p_delivery_notes, '')), ''),
        p_cash_change_for_cents,
        v_qr,
        v_pin,
        'created'
    )
    RETURNING id INTO v_order_id;

    INSERT INTO public.deliapp_order_events (order_id, actor_user_id, event_type, payload)
    VALUES (
        v_order_id,
        v_uid,
        'order_created',
        jsonb_build_object(
            'order_code', v_order_code,
            'fulfillment_mode', p_fulfillment_mode,
            'payment_method', p_payment_method,
            'customer_total_cents', v_total
        )
    );

    RETURN jsonb_build_object(
        'id', v_order_id,
        'order_code', v_order_code,
        'delivery_pin_code', v_pin,
        'customer_total_cents', v_total,
        'status', 'created'
    );
END;
$$;

-- 4. Merchant order state-machine RPC
CREATE OR REPLACE FUNCTION public.deliapp_merchant_advance_order(
    p_order_id uuid,
    p_action text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_order record;
    v_next text;
BEGIN
    SELECT o.*, m.owner_id, m.status AS merchant_status
    INTO v_order
    FROM public.deliapp_orders o
    JOIN public.deliapp_merchants m ON m.id = o.merchant_id
    WHERE o.id = p_order_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pedido no encontrado.';
    END IF;

    IF NOT (public.deliapp_is_admin() OR (v_order.owner_id = v_uid AND v_order.merchant_status = 'approved')) THEN
        RAISE EXCEPTION 'No autorizado para operar pedidos de este comercio.';
    END IF;

    IF p_action = 'accept' AND v_order.status = 'created' THEN
        v_next := 'accepted';
    ELSIF p_action = 'prepare' AND v_order.status IN ('created', 'accepted') THEN
        v_next := 'preparing';
    ELSIF p_action = 'ready' AND v_order.status IN ('accepted', 'preparing') THEN
        v_next := 'ready_for_pickup';
    ELSIF p_action = 'confirm_counter_pickup' AND v_order.fulfillment_mode = 'pickup' AND v_order.status = 'ready_for_pickup' THEN
        v_next := 'delivered';
    ELSIF p_action = 'cancel' AND v_order.status IN ('created', 'accepted') THEN
        v_next := 'cancelled';
    ELSE
        RAISE EXCEPTION 'Transición de estado no permitida (% desde %).', p_action, v_order.status;
    END IF;

    UPDATE public.deliapp_orders
    SET
        status = v_next,
        delivered_at = CASE WHEN v_next = 'delivered' THEN now() ELSE delivered_at END
    WHERE id = p_order_id;

    INSERT INTO public.deliapp_order_events (order_id, actor_user_id, event_type, payload)
    VALUES (p_order_id, v_uid, 'merchant_' || p_action, jsonb_build_object('from', v_order.status, 'to', v_next));

    RETURN jsonb_build_object('id', p_order_id, 'status', v_next);
END;
$$;

-- 5. Approved courier available offers (NEVER leaks delivery_pin_code)
CREATE OR REPLACE FUNCTION public.deliapp_courier_available_offers()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_courier record;
    v_offers jsonb;
BEGIN
    IF NOT public.deliapp_is_admin() THEN
        SELECT id, status, is_available
        INTO v_courier
        FROM public.deliapp_couriers
        WHERE user_id = v_uid;

        IF NOT FOUND OR v_courier.status <> 'approved' THEN
            RAISE EXCEPTION 'Tu expediente de repartidor debe estar aprobado para ver ofertas.';
        END IF;
    END IF;

    SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    INTO v_offers
    FROM (
        SELECT
            o.id,
            o.order_code,
            m.branch_name,
            m.city,
            o.distance_km,
            o.payment_method,
            o.customer_total_cents,
            o.courier_route_pay_cents,
            o.tip_cents,
            o.created_at
        FROM public.deliapp_orders o
        JOIN public.deliapp_merchants m ON m.id = o.merchant_id
        WHERE o.fulfillment_mode = 'delivery'
          AND o.status = 'ready_for_pickup'
          AND o.courier_id IS NULL
        ORDER BY o.created_at ASC
        LIMIT 25
    ) t;

    RETURN v_offers;
END;
$$;

-- 6. Courier accept offer atomically
CREATE OR REPLACE FUNCTION public.deliapp_courier_accept_order(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_courier record;
    v_updated_id uuid;
BEGIN
    SELECT id, status, is_available
    INTO v_courier
    FROM public.deliapp_couriers
    WHERE user_id = v_uid;

    IF NOT FOUND OR v_courier.status <> 'approved' THEN
        RAISE EXCEPTION 'Necesitas un expediente de repartidor aprobado.';
    END IF;

    IF NOT v_courier.is_available THEN
        RAISE EXCEPTION 'Activa tu disponibilidad antes de aceptar ofertas.';
    END IF;

    UPDATE public.deliapp_orders
    SET courier_id = v_courier.id
    WHERE id = p_order_id
      AND fulfillment_mode = 'delivery'
      AND status = 'ready_for_pickup'
      AND courier_id IS NULL
    RETURNING id INTO v_updated_id;

    IF v_updated_id IS NULL THEN
        RAISE EXCEPTION 'Esta oferta ya fue tomada por otro repartidor o ya no está disponible.';
    END IF;

    INSERT INTO public.deliapp_order_events (order_id, actor_user_id, event_type, payload)
    VALUES (p_order_id, v_uid, 'courier_accepted', jsonb_build_object('courier_id', v_courier.id));

    RETURN jsonb_build_object('id', p_order_id, 'courier_id', v_courier.id, 'status', 'ready_for_pickup');
END;
$$;

-- 7. Courier confirm pickup at restaurant
CREATE OR REPLACE FUNCTION public.deliapp_courier_confirm_pickup(
    p_order_id uuid,
    p_pickup_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_order record;
BEGIN
    SELECT o.*, c.user_id AS courier_user_id
    INTO v_order
    FROM public.deliapp_orders o
    JOIN public.deliapp_couriers c ON c.id = o.courier_id
    WHERE o.id = p_order_id;

    IF NOT FOUND OR v_order.courier_user_id <> v_uid THEN
        RAISE EXCEPTION 'No estás asignado a este pedido.';
    END IF;

    IF v_order.status <> 'ready_for_pickup' THEN
        RAISE EXCEPTION 'El pedido aún no está listo para retiro.';
    END IF;

    IF p_pickup_code IS NOT NULL AND trim(p_pickup_code) <> '' AND upper(trim(p_pickup_code)) <> upper(v_order.pickup_qr_code) THEN
        RAISE EXCEPTION 'El código QR de retiro no coincide con el mostrador.';
    END IF;

    UPDATE public.deliapp_orders
    SET status = 'picked_up'
    WHERE id = p_order_id;

    INSERT INTO public.deliapp_order_events (order_id, actor_user_id, event_type, payload)
    VALUES (p_order_id, v_uid, 'courier_picked_up', jsonb_build_object('pickup_qr_verified', p_pickup_code IS NOT NULL));

    RETURN jsonb_build_object('id', p_order_id, 'status', 'picked_up');
END;
$$;

-- 8. Courier complete delivery with mandatory 4-digit customer PIN
CREATE OR REPLACE FUNCTION public.deliapp_courier_complete_delivery(
    p_order_id uuid,
    p_pin text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_order record;
    v_cash_status text;
BEGIN
    SELECT o.*, c.user_id AS courier_user_id
    INTO v_order
    FROM public.deliapp_orders o
    JOIN public.deliapp_couriers c ON c.id = o.courier_id
    WHERE o.id = p_order_id;

    IF NOT FOUND OR v_order.courier_user_id <> v_uid THEN
        RAISE EXCEPTION 'No estás asignado a este pedido.';
    END IF;

    IF v_order.status <> 'picked_up' THEN
        RAISE EXCEPTION 'Primero debes confirmar el retiro en el restaurante.';
    END IF;

    IF trim(COALESCE(p_pin, '')) <> trim(COALESCE(v_order.delivery_pin_code, '')) THEN
        RAISE EXCEPTION 'PIN de entrega incorrecto. Solicita el código de 4 dígitos al cliente.';
    END IF;

    v_cash_status := CASE WHEN v_order.payment_method = 'cash' THEN 'held_by_courier' ELSE 'not_applicable' END;

    UPDATE public.deliapp_orders
    SET
        status = 'delivered',
        delivered_at = now(),
        cash_custody_status = v_cash_status
    WHERE id = p_order_id;

    INSERT INTO public.deliapp_order_events (order_id, actor_user_id, event_type, payload)
    VALUES (
        p_order_id,
        v_uid,
        'courier_delivered',
        jsonb_build_object('pin_verified', true, 'cash_custody_status', v_cash_status)
    );

    RETURN jsonb_build_object('id', p_order_id, 'status', 'delivered', 'cash_custody_status', v_cash_status);
END;
$$;

-- 9. Courier declares cash remittance (Finance/Admin confirms receipt)
CREATE OR REPLACE FUNCTION public.deliapp_courier_declare_cash_remittance(
    p_order_id uuid,
    p_reference text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_order record;
BEGIN
    SELECT o.*, c.user_id AS courier_user_id
    INTO v_order
    FROM public.deliapp_orders o
    JOIN public.deliapp_couriers c ON c.id = o.courier_id
    WHERE o.id = p_order_id;

    IF NOT FOUND OR v_order.courier_user_id <> v_uid THEN
        RAISE EXCEPTION 'Pedido no asignado a tu cuenta.';
    END IF;

    IF v_order.cash_custody_status <> 'held_by_courier' THEN
        RAISE EXCEPTION 'Este folio no tiene efectivo pendiente bajo custodia.';
    END IF;

    UPDATE public.deliapp_orders
    SET
        courier_cash_remittance_note = left(trim(COALESCE(p_reference, '')), 180),
        courier_cash_remitted_at = now()
    WHERE id = p_order_id;

    INSERT INTO public.deliapp_order_events (order_id, actor_user_id, event_type, payload)
    VALUES (p_order_id, v_uid, 'courier_cash_declared', jsonb_build_object('reference', left(trim(COALESCE(p_reference, '')), 180)));

    RETURN jsonb_build_object('id', p_order_id, 'declared', true);
END;
$$;

-- 10. Admin settles cash custody (Finance confirmation)
CREATE OR REPLACE FUNCTION public.admin_settle_cash_custody(
    p_order_id uuid,
    p_new_status text,
    p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.deliapp_is_admin() THEN
        RAISE EXCEPTION 'Admin access required';
    END IF;

    IF p_new_status NOT IN ('settled_to_geobooker', 'offset_in_weekly_cut') THEN
        RAISE EXCEPTION 'Estado de liquidación de efectivo inválido.';
    END IF;

    UPDATE public.deliapp_orders
    SET cash_custody_status = p_new_status
    WHERE id = p_order_id;

    INSERT INTO public.deliapp_order_events (order_id, actor_user_id, event_type, payload)
    VALUES (p_order_id, auth.uid(), 'admin_cash_settled', jsonb_build_object('status', p_new_status, 'notes', p_notes));

    RETURN jsonb_build_object('id', p_order_id, 'cash_custody_status', p_new_status);
END;
$$;

-- 11. Admin Dashboard real-time KPI overview
CREATE OR REPLACE FUNCTION public.admin_get_deliapp_overview()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_pending_merchants integer;
    v_approved_merchants integer;
    v_pending_couriers integer;
    v_approved_couriers integer;
    v_active_orders integer;
    v_delivered_orders integer;
    v_cash_held_cents bigint;
    v_month_own_rev_cents bigint;
    v_month_start timestamptz;
BEGIN
    IF NOT public.deliapp_is_admin() THEN
        RAISE EXCEPTION 'Admin access required';
    END IF;

    v_month_start := date_trunc('month', now() AT TIME ZONE 'America/Mexico_City') AT TIME ZONE 'America/Mexico_City';

    SELECT
        COUNT(*) FILTER (WHERE status = 'pending_review'),
        COUNT(*) FILTER (WHERE status = 'approved')
    INTO v_pending_merchants, v_approved_merchants
    FROM public.deliapp_merchants;

    SELECT
        COUNT(*) FILTER (WHERE status = 'pending_review'),
        COUNT(*) FILTER (WHERE status = 'approved')
    INTO v_pending_couriers, v_approved_couriers
    FROM public.deliapp_couriers;

    SELECT
        COUNT(*) FILTER (WHERE status IN ('created', 'accepted', 'preparing', 'ready_for_pickup', 'picked_up')),
        COUNT(*) FILTER (WHERE status = 'delivered'),
        COALESCE(SUM(customer_total_cents) FILTER (WHERE status = 'delivered' AND cash_custody_status = 'held_by_courier'), 0),
        COALESCE(SUM(geobooker_own_revenue_cents) FILTER (WHERE status = 'delivered' AND COALESCE(delivered_at, created_at) >= v_month_start), 0)
    INTO v_active_orders, v_delivered_orders, v_cash_held_cents, v_month_own_rev_cents
    FROM public.deliapp_orders;

    RETURN jsonb_build_object(
        'pending_merchants', COALESCE(v_pending_merchants, 0),
        'approved_merchants', COALESCE(v_approved_merchants, 0),
        'pending_couriers', COALESCE(v_pending_couriers, 0),
        'approved_couriers', COALESCE(v_approved_couriers, 0),
        'active_orders', COALESCE(v_active_orders, 0),
        'delivered_orders', COALESCE(v_delivered_orders, 0),
        'cash_held_by_couriers_cents', COALESCE(v_cash_held_cents, 0),
        'month_geobooker_revenue_cents', COALESCE(v_month_own_rev_cents, 0)
    );
END;
$$;
