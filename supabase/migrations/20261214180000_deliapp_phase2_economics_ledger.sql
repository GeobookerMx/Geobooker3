-- Phase 2: DeliApp Economics, Pilot Ledger (No Stripe required), Weekly Settlements,
-- SAT Digital Platform Withholdings & LFT Chapter IX Bis Compliance, and Day-10 Monthly Accountant Cut.

-- 1. Payout bank & tax accounts for couriers and restaurants
CREATE TABLE IF NOT EXISTS public.deliapp_payout_accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    subject_type text NOT NULL CHECK (subject_type IN ('merchant', 'courier')),
    subject_id uuid NOT NULL,
    owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    holder_full_name text NOT NULL,
    bank_name text NOT NULL,
    clabe_number text NOT NULL CHECK (char_length(regexp_replace(clabe_number, '\D', '', 'g')) = 18),
    clabe_last4 text GENERATED ALWAYS AS (right(regexp_replace(clabe_number, '\D', '', 'g'), 4)) STORED,
    rfc text,
    has_valid_rfc boolean GENERATED ALWAYS AS (
        rfc IS NOT NULL
        AND char_length(trim(rfc)) BETWEEN 12 AND 13
        AND trim(rfc) ~ '^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$'
    ) STORED,
    tax_regime text NOT NULL DEFAULT 'plataformas_tecnologicas' CHECK (
        tax_regime IN (
            'plataformas_tecnologicas',
            'resico',
            'actividad_empresarial',
            'persona_moral',
            'sin_rfc_registrado'
        )
    ),
    curp text,
    verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
    verification_notes text,
    verified_at timestamptz,
    verified_by uuid REFERENCES auth.users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (subject_type, subject_id)
);

CREATE INDEX IF NOT EXISTS idx_deliapp_payout_accounts_owner
    ON public.deliapp_payout_accounts (owner_user_id, subject_type);

-- 2. Merchant Plan C (5% up to $3,600 MXN/yr IVA incl.) + Founders Bonus ($600 / 60 days, first 30)
CREATE TABLE IF NOT EXISTS public.deliapp_merchant_plans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    merchant_id uuid NOT NULL UNIQUE REFERENCES public.deliapp_merchants(id) ON DELETE CASCADE,
    plan_code text NOT NULL DEFAULT 'plan_c_hybrid_5pct' CHECK (plan_code IN ('plan_c_hybrid_5pct')),
    commercial_fee_rate numeric(5,4) NOT NULL DEFAULT 0.0500 CHECK (commercial_fee_rate >= 0 AND commercial_fee_rate <= 0.3000),
    annual_fee_cap_cents integer NOT NULL DEFAULT 360000 CHECK (annual_fee_cap_cents >= 0),
    annual_fee_accrued_cents integer NOT NULL DEFAULT 0 CHECK (annual_fee_accrued_cents >= 0),
    iva_included boolean NOT NULL DEFAULT true,
    is_founder boolean NOT NULL DEFAULT false,
    founder_slot integer CHECK (founder_slot IS NULL OR (founder_slot BETWEEN 1 AND 30)),
    founder_credit_limit_cents integer NOT NULL DEFAULT 60000 CHECK (founder_credit_limit_cents >= 0),
    founder_credit_used_cents integer NOT NULL DEFAULT 0 CHECK (founder_credit_used_cents >= 0),
    founder_expires_at timestamptz,
    cycle_start_date date NOT NULL DEFAULT (now() AT TIME ZONE 'America/Mexico_City')::date,
    cycle_end_date date NOT NULL DEFAULT (((now() AT TIME ZONE 'America/Mexico_City')::date) + INTERVAL '1 year')::date,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Pilot & production orders (cash / transfer_pilot / card_future; no Stripe required for pilot)
CREATE TABLE IF NOT EXISTS public.deliapp_orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code text NOT NULL UNIQUE,
    customer_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    merchant_id uuid NOT NULL REFERENCES public.deliapp_merchants(id) ON DELETE RESTRICT,
    courier_id uuid REFERENCES public.deliapp_couriers(id) ON DELETE SET NULL,
    payment_method text NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'transfer_pilot', 'card_future')),
    cash_custody_status text NOT NULL DEFAULT 'not_applicable' CHECK (
        cash_custody_status IN ('not_applicable', 'held_by_courier', 'settled_to_geobooker', 'offset_in_weekly_cut')
    ),
    distance_km numeric(6,2) NOT NULL DEFAULT 1.50 CHECK (distance_km >= 0),
    approach_km numeric(6,2) NOT NULL DEFAULT 0.00 CHECK (approach_km >= 0),
    wait_minutes integer NOT NULL DEFAULT 0 CHECK (wait_minutes >= 0),
    active_trip_minutes integer NOT NULL DEFAULT 0 CHECK (active_trip_minutes >= 0),
    food_subtotal_cents integer NOT NULL CHECK (food_subtotal_cents >= 0),
    delivery_fee_cents integer NOT NULL CHECK (delivery_fee_cents >= 0),
    service_fee_cents integer NOT NULL CHECK (service_fee_cents >= 0),
    tip_cents integer NOT NULL DEFAULT 0 CHECK (tip_cents >= 0),
    customer_total_cents integer NOT NULL CHECK (customer_total_cents >= 0),
    courier_route_pay_cents integer NOT NULL DEFAULT 0 CHECK (courier_route_pay_cents >= 0),
    courier_wait_pay_cents integer NOT NULL DEFAULT 0 CHECK (courier_wait_pay_cents >= 0),
    courier_total_earnings_cents integer GENERATED ALWAYS AS (
        courier_route_pay_cents + courier_wait_pay_cents + tip_cents
    ) STORED,
    merchant_commercial_fee_cents integer NOT NULL DEFAULT 0 CHECK (merchant_commercial_fee_cents >= 0),
    merchant_founder_credit_applied_cents integer NOT NULL DEFAULT 0 CHECK (merchant_founder_credit_applied_cents >= 0),
    merchant_net_payout_cents integer NOT NULL DEFAULT 0,
    geobooker_own_revenue_cents integer GENERATED ALWAYS AS (
        delivery_fee_cents + service_fee_cents + merchant_commercial_fee_cents
    ) STORED,
    isr_withheld_courier_cents integer NOT NULL DEFAULT 0 CHECK (isr_withheld_courier_cents >= 0),
    iva_withheld_courier_cents integer NOT NULL DEFAULT 0 CHECK (iva_withheld_courier_cents >= 0),
    isr_withheld_merchant_cents integer NOT NULL DEFAULT 0 CHECK (isr_withheld_merchant_cents >= 0),
    iva_withheld_merchant_cents integer NOT NULL DEFAULT 0 CHECK (iva_withheld_merchant_cents >= 0),
    status text NOT NULL DEFAULT 'created' CHECK (
        status IN ('created', 'accepted', 'preparing', 'ready_for_pickup', 'picked_up', 'delivered', 'cancelled')
    ),
    delivered_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deliapp_orders_merchant_delivered
    ON public.deliapp_orders (merchant_id, status, delivered_at DESC);
CREATE INDEX IF NOT EXISTS idx_deliapp_orders_courier_delivered
    ON public.deliapp_orders (courier_id, status, delivered_at DESC);

-- 4. Order audit events
CREATE TABLE IF NOT EXISTS public.deliapp_order_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES public.deliapp_orders(id) ON DELETE CASCADE,
    actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    event_type text NOT NULL,
    payload jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Settlement batches (Weekly payouts: courier_tuesday, courier_friday, merchant_wednesday; Monthly cut: day 10)
CREATE TABLE IF NOT EXISTS public.deliapp_settlement_batches (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_code text NOT NULL UNIQUE,
    batch_kind text NOT NULL CHECK (
        batch_kind IN ('courier_tuesday', 'courier_friday', 'merchant_wednesday', 'geobooker_monthly_day10')
    ),
    period_start timestamptz NOT NULL,
    period_end timestamptz NOT NULL,
    scheduled_payout_date date,
    accountant_deadline_date date,
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'closed', 'paid', 'reported')),
    orders_count integer NOT NULL DEFAULT 0,
    total_gross_cents bigint NOT NULL DEFAULT 0,
    total_geobooker_revenue_cents bigint NOT NULL DEFAULT 0,
    total_withholdings_cents bigint NOT NULL DEFAULT 0,
    total_net_payout_cents bigint NOT NULL DEFAULT 0,
    notes text,
    created_by uuid REFERENCES auth.users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Ledger entries per subject & settlement batch
CREATE TABLE IF NOT EXISTS public.deliapp_ledger_entries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id uuid REFERENCES public.deliapp_settlement_batches(id) ON DELETE SET NULL,
    order_id uuid REFERENCES public.deliapp_orders(id) ON DELETE SET NULL,
    subject_type text NOT NULL CHECK (subject_type IN ('merchant', 'courier', 'geobooker')),
    subject_id uuid NOT NULL,
    entry_type text NOT NULL CHECK (
        entry_type IN (
            'merchant_sale_credit',
            'merchant_plan_c_fee',
            'merchant_founder_bonus',
            'courier_route_credit',
            'courier_wait_credit',
            'courier_tip_passthrough',
            'courier_cash_collected_offset',
            'sat_isr_withholding',
            'sat_iva_withholding',
            'spei_payout'
        )
    ),
    gross_cents integer NOT NULL DEFAULT 0,
    fee_cents integer NOT NULL DEFAULT 0,
    isr_withheld_cents integer NOT NULL DEFAULT 0,
    iva_withheld_cents integer NOT NULL DEFAULT 0,
    cash_offset_cents integer NOT NULL DEFAULT 0,
    net_payout_cents integer NOT NULL DEFAULT 0,
    clabe_last4 text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deliapp_ledger_subject
    ON public.deliapp_ledger_entries (subject_type, subject_id, created_at DESC);

-- Updated_at helper reuse or safe creation
CREATE OR REPLACE FUNCTION public.deliapp_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_deliapp_payout_accounts_touch ON public.deliapp_payout_accounts;
CREATE TRIGGER trg_deliapp_payout_accounts_touch
    BEFORE UPDATE ON public.deliapp_payout_accounts
    FOR EACH ROW EXECUTE FUNCTION public.deliapp_touch_updated_at();

DROP TRIGGER IF EXISTS trg_deliapp_merchant_plans_touch ON public.deliapp_merchant_plans;
CREATE TRIGGER trg_deliapp_merchant_plans_touch
    BEFORE UPDATE ON public.deliapp_merchant_plans
    FOR EACH ROW EXECUTE FUNCTION public.deliapp_touch_updated_at();

DROP TRIGGER IF EXISTS trg_deliapp_orders_touch ON public.deliapp_orders;
CREATE TRIGGER trg_deliapp_orders_touch
    BEFORE UPDATE ON public.deliapp_orders
    FOR EACH ROW EXECUTE FUNCTION public.deliapp_touch_updated_at();

DROP TRIGGER IF EXISTS trg_deliapp_settlement_batches_touch ON public.deliapp_settlement_batches;
CREATE TRIGGER trg_deliapp_settlement_batches_touch
    BEFORE UPDATE ON public.deliapp_settlement_batches
    FOR EACH ROW EXECUTE FUNCTION public.deliapp_touch_updated_at();

-- Prevent self-verification of CLABE / bank accounts by non-admins
CREATE OR REPLACE FUNCTION public.deliapp_guard_payout_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.deliapp_is_admin() THEN
        IF TG_OP = 'INSERT' THEN
            NEW.verification_status := 'pending';
            NEW.verified_at := NULL;
            NEW.verified_by := NULL;
        ELSIF TG_OP = 'UPDATE' THEN
            IF NEW.clabe_number IS DISTINCT FROM OLD.clabe_number
               OR NEW.holder_full_name IS DISTINCT FROM OLD.holder_full_name
               OR NEW.rfc IS DISTINCT FROM OLD.rfc THEN
                NEW.verification_status := 'pending';
                NEW.verified_at := NULL;
                NEW.verified_by := NULL;
            ELSE
                NEW.verification_status := OLD.verification_status;
                NEW.verified_at := OLD.verified_at;
                NEW.verified_by := OLD.verified_by;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_deliapp_guard_payout_account ON public.deliapp_payout_accounts;
CREATE TRIGGER trg_deliapp_guard_payout_account
    BEFORE INSERT OR UPDATE ON public.deliapp_payout_accounts
    FOR EACH ROW EXECUTE FUNCTION public.deliapp_guard_payout_account();

-- RLS Policies
ALTER TABLE public.deliapp_payout_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliapp_merchant_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliapp_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliapp_order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliapp_settlement_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliapp_ledger_entries ENABLE ROW LEVEL SECURITY;

-- Payout accounts: strictly owner or admin (NEVER anon/public)
DROP POLICY IF EXISTS deliapp_payout_accounts_owner_select ON public.deliapp_payout_accounts;
CREATE POLICY deliapp_payout_accounts_owner_select ON public.deliapp_payout_accounts
    FOR SELECT USING (owner_user_id = auth.uid() OR public.deliapp_is_admin());

DROP POLICY IF EXISTS deliapp_payout_accounts_owner_insert ON public.deliapp_payout_accounts;
CREATE POLICY deliapp_payout_accounts_owner_insert ON public.deliapp_payout_accounts
    FOR INSERT WITH CHECK (owner_user_id = auth.uid() OR public.deliapp_is_admin());

DROP POLICY IF EXISTS deliapp_payout_accounts_owner_update ON public.deliapp_payout_accounts;
CREATE POLICY deliapp_payout_accounts_owner_update ON public.deliapp_payout_accounts
    FOR UPDATE USING (owner_user_id = auth.uid() OR public.deliapp_is_admin())
    WITH CHECK (owner_user_id = auth.uid() OR public.deliapp_is_admin());

-- Merchant plans: owner merchant or admin
DROP POLICY IF EXISTS deliapp_merchant_plans_select ON public.deliapp_merchant_plans;
CREATE POLICY deliapp_merchant_plans_select ON public.deliapp_merchant_plans
    FOR SELECT USING (
        public.deliapp_is_admin()
        OR EXISTS (
            SELECT 1 FROM public.deliapp_merchants m
            WHERE m.id = merchant_id AND m.owner_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS deliapp_merchant_plans_admin_write ON public.deliapp_merchant_plans;
CREATE POLICY deliapp_merchant_plans_admin_write ON public.deliapp_merchant_plans
    FOR ALL USING (public.deliapp_is_admin())
    WITH CHECK (public.deliapp_is_admin());

-- Orders: visible to customer, owning merchant, assigned courier, or admin
DROP POLICY IF EXISTS deliapp_orders_select ON public.deliapp_orders;
CREATE POLICY deliapp_orders_select ON public.deliapp_orders
    FOR SELECT USING (
        public.deliapp_is_admin()
        OR customer_user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.deliapp_merchants m
            WHERE m.id = merchant_id AND m.owner_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.deliapp_couriers c
            WHERE c.id = courier_id AND c.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS deliapp_orders_insert_customer_or_admin ON public.deliapp_orders;
CREATE POLICY deliapp_orders_insert_customer_or_admin ON public.deliapp_orders
    FOR INSERT WITH CHECK (
        public.deliapp_is_admin()
        OR customer_user_id = auth.uid()
    );

DROP POLICY IF EXISTS deliapp_orders_admin_update ON public.deliapp_orders;
CREATE POLICY deliapp_orders_admin_update ON public.deliapp_orders
    FOR UPDATE USING (public.deliapp_is_admin())
    WITH CHECK (public.deliapp_is_admin());

-- Order events: same visibility as order, inserts by admin or authenticated actor on own order
DROP POLICY IF EXISTS deliapp_order_events_select ON public.deliapp_order_events;
CREATE POLICY deliapp_order_events_select ON public.deliapp_order_events
    FOR SELECT USING (
        public.deliapp_is_admin()
        OR EXISTS (
            SELECT 1 FROM public.deliapp_orders o
            LEFT JOIN public.deliapp_merchants m ON m.id = o.merchant_id
            LEFT JOIN public.deliapp_couriers c ON c.id = o.courier_id
            WHERE o.id = order_id
              AND (o.customer_user_id = auth.uid() OR m.owner_id = auth.uid() OR c.user_id = auth.uid())
        )
    );

DROP POLICY IF EXISTS deliapp_order_events_insert_admin ON public.deliapp_order_events;
CREATE POLICY deliapp_order_events_insert_admin ON public.deliapp_order_events
    FOR INSERT WITH CHECK (public.deliapp_is_admin() OR actor_user_id = auth.uid());

-- Settlement batches: admin only
DROP POLICY IF EXISTS deliapp_settlement_batches_admin ON public.deliapp_settlement_batches;
CREATE POLICY deliapp_settlement_batches_admin ON public.deliapp_settlement_batches
    FOR ALL USING (public.deliapp_is_admin())
    WITH CHECK (public.deliapp_is_admin());

-- Ledger entries: subject owner or admin
DROP POLICY IF EXISTS deliapp_ledger_entries_select ON public.deliapp_ledger_entries;
CREATE POLICY deliapp_ledger_entries_select ON public.deliapp_ledger_entries
    FOR SELECT USING (
        public.deliapp_is_admin()
        OR (
            subject_type = 'merchant' AND EXISTS (
                SELECT 1 FROM public.deliapp_merchants m WHERE m.id = subject_id AND m.owner_id = auth.uid()
            )
        )
        OR (
            subject_type = 'courier' AND EXISTS (
                SELECT 1 FROM public.deliapp_couriers c WHERE c.id = subject_id AND c.user_id = auth.uid()
            )
        )
    );

DROP POLICY IF EXISTS deliapp_ledger_entries_admin_write ON public.deliapp_ledger_entries;
CREATE POLICY deliapp_ledger_entries_admin_write ON public.deliapp_ledger_entries
    FOR ALL USING (public.deliapp_is_admin())
    WITH CHECK (public.deliapp_is_admin());

-- 7. Monthly Accounting Cut RPC for Geobooker Accountant (deadline: day 10 of next month)
CREATE OR REPLACE FUNCTION public.admin_get_monthly_accounting_cut(p_year integer, p_month integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_start timestamptz;
    v_end timestamptz;
    v_deadline date;
    v_summary jsonb;
BEGIN
    IF NOT public.deliapp_is_admin() THEN
        RAISE EXCEPTION 'Admin access required';
    END IF;

    IF p_year < 2024 OR p_month < 1 OR p_month > 12 THEN
        RAISE EXCEPTION 'Invalid year or month';
    END IF;

    v_start := make_timestamptz(p_year, p_month, 1, 0, 0, 0, 'America/Mexico_City');
    v_end := v_start + INTERVAL '1 month';
    v_deadline := (make_date(p_year, p_month, 1) + INTERVAL '1 month' + INTERVAL '9 days')::date;

    SELECT jsonb_build_object(
        'year', p_year,
        'month', p_month,
        'period_start', v_start,
        'period_end', v_end,
        'accountant_deadline', v_deadline,
        'delivered_orders_count', COUNT(*) FILTER (WHERE status = 'delivered'),
        'cancelled_orders_count', COUNT(*) FILTER (WHERE status = 'cancelled'),
        'cash_orders_count', COUNT(*) FILTER (WHERE status = 'delivered' AND payment_method = 'cash'),
        'transfer_orders_count', COUNT(*) FILTER (WHERE status = 'delivered' AND payment_method = 'transfer_pilot'),
        'third_party_food_gmv_cents', COALESCE(SUM(food_subtotal_cents) FILTER (WHERE status = 'delivered'), 0),
        'third_party_tips_cents', COALESCE(SUM(tip_cents) FILTER (WHERE status = 'delivered'), 0),
        'geobooker_delivery_fee_cents', COALESCE(SUM(delivery_fee_cents) FILTER (WHERE status = 'delivered'), 0),
        'geobooker_service_fee_cents', COALESCE(SUM(service_fee_cents) FILTER (WHERE status = 'delivered'), 0),
        'geobooker_commercial_fee_cents', COALESCE(SUM(merchant_commercial_fee_cents) FILTER (WHERE status = 'delivered'), 0),
        'geobooker_founder_credits_cents', COALESCE(SUM(merchant_founder_credit_applied_cents) FILTER (WHERE status = 'delivered'), 0),
        'geobooker_total_own_revenue_cents', COALESCE(SUM(geobooker_own_revenue_cents) FILTER (WHERE status = 'delivered'), 0),
        'courier_route_pay_cents', COALESCE(SUM(courier_route_pay_cents) FILTER (WHERE status = 'delivered'), 0),
        'courier_wait_pay_cents', COALESCE(SUM(courier_wait_pay_cents) FILTER (WHERE status = 'delivered'), 0),
        'courier_gross_without_tips_cents', COALESCE(SUM(courier_route_pay_cents + courier_wait_pay_cents) FILTER (WHERE status = 'delivered'), 0),
        'isr_withheld_couriers_cents', COALESCE(SUM(isr_withheld_courier_cents) FILTER (WHERE status = 'delivered'), 0),
        'iva_withheld_couriers_cents', COALESCE(SUM(iva_withheld_courier_cents) FILTER (WHERE status = 'delivered'), 0),
        'isr_withheld_merchants_cents', COALESCE(SUM(isr_withheld_merchant_cents) FILTER (WHERE status = 'delivered'), 0),
        'iva_withheld_merchants_cents', COALESCE(SUM(iva_withheld_merchant_cents) FILTER (WHERE status = 'delivered'), 0),
        'cash_held_by_couriers_cents', COALESCE(SUM(customer_total_cents) FILTER (WHERE status = 'delivered' AND cash_custody_status = 'held_by_courier'), 0),
        'geobooker_contribution_margin_cents', COALESCE(
            SUM(geobooker_own_revenue_cents - courier_route_pay_cents - courier_wait_pay_cents)
            FILTER (WHERE status = 'delivered'),
            0
        )
    )
    INTO v_summary
    FROM public.deliapp_orders
    WHERE COALESCE(delivered_at, created_at) >= v_start
      AND COALESCE(delivered_at, created_at) < v_end;

    RETURN v_summary;
END;
$$;

-- 8. Courier monthly LFT Art. 291-A / STPS net-income threshold monitor (Admin only)
CREATE OR REPLACE FUNCTION public.admin_get_courier_lft_thresholds(
    p_year integer,
    p_month integer,
    p_cdmx_monthly_min_wage_cents integer DEFAULT 958247
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_start timestamptz;
    v_end timestamptz;
    v_rows jsonb;
BEGIN
    IF NOT public.deliapp_is_admin() THEN
        RAISE EXCEPTION 'Admin access required';
    END IF;

    v_start := make_timestamptz(p_year, p_month, 1, 0, 0, 0, 'America/Mexico_City');
    v_end := v_start + INTERVAL '1 month';

    SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    INTO v_rows
    FROM (
        SELECT
            c.id AS courier_id,
            c.full_name,
            c.vehicle_type,
            COUNT(o.id) AS delivered_orders,
            COALESCE(SUM(o.courier_route_pay_cents + o.courier_wait_pay_cents), 0) AS gross_route_cents,
            COALESCE(SUM(o.tip_cents), 0) AS tips_cents,
            CASE c.vehicle_type
                WHEN 'car' THEN 0.36
                WHEN 'moto' THEN 0.30
                ELSE 0.12
            END AS stps_exclusion_rate,
            ROUND(
                COALESCE(SUM(o.courier_route_pay_cents + o.courier_wait_pay_cents), 0)
                * (1 - CASE c.vehicle_type WHEN 'car' THEN 0.36 WHEN 'moto' THEN 0.30 ELSE 0.12 END)
            )::bigint AS stps_net_income_cents,
            (
                ROUND(
                    COALESCE(SUM(o.courier_route_pay_cents + o.courier_wait_pay_cents), 0)
                    * (1 - CASE c.vehicle_type WHEN 'car' THEN 0.36 WHEN 'moto' THEN 0.30 ELSE 0.12 END)
                ) >= p_cdmx_monthly_min_wage_cents
            ) AS reaches_imss_threshold
        FROM public.deliapp_couriers c
        LEFT JOIN public.deliapp_orders o
            ON o.courier_id = c.id
           AND o.status = 'delivered'
           AND COALESCE(o.delivered_at, o.created_at) >= v_start
           AND COALESCE(o.delivered_at, o.created_at) < v_end
        GROUP BY c.id, c.full_name, c.vehicle_type
        ORDER BY stps_net_income_cents DESC
    ) t;

    RETURN v_rows;
END;
$$;
