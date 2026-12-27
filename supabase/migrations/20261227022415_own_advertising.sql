BEGIN;

-- Separate house/demo ads from the commercial campaigns, invoices and occupancy.
CREATE TABLE public.house_ad_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_space_id uuid NOT NULL REFERENCES public.ad_spaces(id) ON DELETE RESTRICT,
  advertiser_name text NOT NULL CHECK (char_length(trim(advertiser_name)) BETWEEN 1 AND 80),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 240),
  cta_text text NOT NULL DEFAULT 'Conocer más' CHECK (char_length(trim(cta_text)) BETWEEN 1 AND 40),
  cta_url text NOT NULL CHECK (char_length(cta_url) <= 1024 AND cta_url ~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*([/?#][^[:space:]]*)?$'),
  desktop_path text NOT NULL CHECK (desktop_path ~ '^[0-9a-f-]{36}/house-ads/[0-9a-f-]{36}\.(jpg|png|webp)$'),
  mobile_path text CHECK (mobile_path IS NULL OR mobile_path ~ '^[0-9a-f-]{36}/house-ads/[0-9a-f-]{36}\.(jpg|png|webp)$'),
  target_country text CHECK (target_country IS NULL OR target_country ~ '^[A-Z]{2}$'),
  campaign_kind text NOT NULL DEFAULT 'house' CHECK (campaign_kind IN ('house','demo')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused')),
  start_date date NOT NULL,
  end_date date NOT NULL CHECK (end_date >= start_date),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.house_ad_campaigns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.house_ad_campaigns FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.house_ad_campaigns TO authenticated;
GRANT ALL ON public.house_ad_campaigns TO service_role;
CREATE POLICY house_ad_admin_read ON public.house_ad_campaigns FOR SELECT TO authenticated
USING (private.is_admin(auth.uid()));
CREATE POLICY house_ad_admin_insert ON public.house_ad_campaigns FOR INSERT TO authenticated
WITH CHECK (private.is_admin(auth.uid()));
CREATE POLICY house_ad_admin_update ON public.house_ad_campaigns FOR UPDATE TO authenticated
USING (private.is_admin(auth.uid())) WITH CHECK (private.is_admin(auth.uid()));

-- No personal attributes: random per-tab token, one event of each type per campaign.
CREATE TABLE public.house_ad_events (
  campaign_id uuid NOT NULL REFERENCES public.house_ad_campaigns(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('impression','click')),
  visit_token uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(campaign_id,event_type,visit_token)
);
ALTER TABLE public.house_ad_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.house_ad_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.house_ad_events TO authenticated;
GRANT ALL ON public.house_ad_events TO service_role;
CREATE POLICY house_ad_events_admin_read ON public.house_ad_events FOR SELECT TO authenticated
USING (private.is_admin(auth.uid()));
CREATE VIEW public.house_ad_metrics_v1 WITH (security_invoker=true) AS
SELECT campaign_id, count(*) FILTER (WHERE event_type='impression') AS impressions,
       count(*) FILTER (WHERE event_type='click') AS clicks
FROM public.house_ad_events GROUP BY campaign_id;
REVOKE ALL ON public.house_ad_metrics_v1 FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.house_ad_metrics_v1 TO authenticated, service_role;

-- Dedicated unexposed schema: only these narrowly scoped public-safe helpers
-- are granted. Do not expose the admin table or commercial campaign details.
CREATE SCHEMA house_ads_private;
REVOKE ALL ON SCHEMA house_ads_private FROM PUBLIC;
GRANT USAGE ON SCHEMA house_ads_private TO anon, authenticated, service_role;
CREATE FUNCTION house_ads_private.get_house_ads_v1(p_space_name text, p_country text DEFAULT NULL)
RETURNS TABLE(id uuid, advertiser_name text, title text, description text, cta_text text,
              cta_url text, desktop_path text, mobile_path text, campaign_kind text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT h.id,h.advertiser_name,h.title,h.description,h.cta_text,h.cta_url,
        h.desktop_path,h.mobile_path,h.campaign_kind
 FROM public.house_ad_campaigns h
 JOIN public.ad_spaces s ON s.id=h.ad_space_id
 WHERE s.name=p_space_name AND s.name IN ('max_espacio','tarjeta_patrocinada')
   AND s.is_active IS TRUE AND h.status='active'
   AND CURRENT_DATE BETWEEN h.start_date AND h.end_date
   AND (h.target_country IS NULL OR h.target_country=upper(coalesce(p_country,'')))
   -- Conservatively reserve the entire surface for a live paid commercial
   -- campaign, including the old name and Enterprise, irrespective of targeting.
   AND NOT EXISTS (
     SELECT 1 FROM public.ad_campaigns c JOIN public.ad_spaces cs ON cs.id=c.ad_space_id
     WHERE c.status='active' AND c.payment_status='paid' AND NOT coalesce(c.is_demo,false)
       AND CURRENT_DATE BETWEEN c.start_date AND coalesce(c.end_date,CURRENT_DATE)
       AND cs.name IN (s.name, CASE s.name WHEN 'max_espacio' THEN 'hero_banner' ELSE 'sponsored_results' END, 'enterprise')
   )
 ORDER BY h.created_at DESC,h.id
 LIMIT 10
$$;
CREATE FUNCTION public.get_house_ads_v1(p_space_name text,p_country text DEFAULT NULL)
RETURNS TABLE(id uuid, advertiser_name text, title text, description text, cta_text text,
              cta_url text, desktop_path text, mobile_path text, campaign_kind text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $$
 SELECT * FROM house_ads_private.get_house_ads_v1(p_space_name,p_country)
$$;
CREATE FUNCTION house_ads_private.record_house_ad_event_v1(p_campaign_id uuid,p_space_name text,p_country text,p_event_type text,p_visit_token uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF p_visit_token IS NULL OR p_event_type IS NULL OR p_event_type NOT IN ('impression','click') THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM house_ads_private.get_house_ads_v1(p_space_name,p_country) WHERE id=p_campaign_id) THEN RETURN; END IF;
  INSERT INTO public.house_ad_events(campaign_id,event_type,visit_token)
  VALUES (p_campaign_id,p_event_type,p_visit_token) ON CONFLICT DO NOTHING;
END;
$$;
CREATE FUNCTION public.record_house_ad_event_v1(p_campaign_id uuid,p_space_name text,p_country text,p_event_type text,p_visit_token uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$
 SELECT house_ads_private.record_house_ad_event_v1(p_campaign_id,p_space_name,p_country,p_event_type,p_visit_token)
$$;
REVOKE ALL ON FUNCTION house_ads_private.get_house_ads_v1(text,text), public.get_house_ads_v1(text,text),
 house_ads_private.record_house_ad_event_v1(uuid,text,text,text,uuid), public.record_house_ad_event_v1(uuid,text,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION house_ads_private.get_house_ads_v1(text,text), public.get_house_ads_v1(text,text),
 house_ads_private.record_house_ad_event_v1(uuid,text,text,text,uuid), public.record_house_ad_event_v1(uuid,text,text,text,uuid) TO anon,authenticated,service_role;
COMMIT;
