-- Security Audit Hardening for DeliApp (Phases 1-3)
-- 1. Force all customer order creation through server-side RPC deliapp_create_pilot_order (prevents direct REST price spoofing).
-- 2. Isolate customer 4-digit delivery PIN into deliapp_order_secrets readable ONLY by customer or admin (couriers can never read it via REST).

CREATE TABLE IF NOT EXISTS public.deliapp_order_secrets (
    order_id uuid PRIMARY KEY REFERENCES public.deliapp_orders(id) ON DELETE CASCADE,
    customer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    delivery_pin_code text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.deliapp_order_secrets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS deliapp_order_secrets_customer_or_admin ON public.deliapp_order_secrets;
CREATE POLICY deliapp_order_secrets_customer_or_admin ON public.deliapp_order_secrets
    FOR SELECT USING (customer_user_id = auth.uid() OR public.deliapp_is_admin());

-- Backfill existing orders if any and clear plaintext PIN from deliapp_orders so couriers cannot SELECT it
INSERT INTO public.deliapp_order_secrets (order_id, customer_user_id, delivery_pin_code)
SELECT id, customer_user_id, delivery_pin_code
FROM public.deliapp_orders
WHERE customer_user_id IS NOT NULL
  AND delivery_pin_code IS NOT NULL
ON CONFLICT (order_id) DO NOTHING;

UPDATE public.deliapp_orders
SET delivery_pin_code = NULL
WHERE delivery_pin_code IS NOT NULL;

-- Block direct customer INSERT into deliapp_orders (must use SECURITY DEFINER RPC deliapp_create_pilot_order)
DROP POLICY IF EXISTS deliapp_orders_insert_customer_or_admin ON public.deliapp_orders;
CREATE POLICY deliapp_orders_insert_admin_only ON public.deliapp_orders
    FOR INSERT WITH CHECK (public.deliapp_is_admin());

-- Update deliapp_create_pilot_order to store PIN exclusively in deliapp_order_secrets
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
        NULL,
        'created'
    )
    RETURNING id INTO v_order_id;

    INSERT INTO public.deliapp_order_secrets (order_id, customer_user_id, delivery_pin_code)
    VALUES (v_order_id, v_uid, v_pin);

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

-- Update deliapp_courier_complete_delivery to validate PIN against deliapp_order_secrets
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
    v_expected_pin text;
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

    SELECT s.delivery_pin_code
    INTO v_expected_pin
    FROM public.deliapp_order_secrets s
    WHERE s.order_id = p_order_id;

    v_expected_pin := COALESCE(v_expected_pin, v_order.delivery_pin_code);

    IF trim(COALESCE(p_pin, '')) = '' OR trim(COALESCE(p_pin, '')) <> trim(COALESCE(v_expected_pin, '')) THEN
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
