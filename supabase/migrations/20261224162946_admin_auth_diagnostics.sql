-- P0: anonymous auth events are not visible through the existing
-- security_invoker views to an ordinary authenticated admin. Expose only
-- aggregates with a server-side owner-role check; do not relax table RLS.
BEGIN;

CREATE OR REPLACE FUNCTION private.admin_auth_diagnostics_v1(p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  cutoff timestamptz;
  funnel jsonb;
  errors jsonb;
  businesses jsonb;
  accounts jsonb;
  app_funnel jsonb := NULL;
  efficiency jsonb := NULL;
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  IF p_days IS NULL OR p_days NOT IN (7,30,90) THEN
    RAISE EXCEPTION 'Invalid report window' USING ERRCODE = '22023';
  END IF;
  cutoff := now() - make_interval(days => p_days);

  SELECT jsonb_build_object(
    'signup_views', count(*) FILTER (WHERE session_type = 'funnel_signup_form_view'),
    'signup_starts', count(*) FILTER (WHERE session_type = 'funnel_signup_form_start'),
    'signup_submits', count(*) FILTER (WHERE session_type = 'funnel_signup_submit'),
    'signup_accepted', count(*) FILTER (WHERE session_type = 'funnel_signup_request_accepted'),
    'signup_successes', count(*) FILTER (WHERE session_type = 'funnel_signup_success'),
    'signup_errors', count(*) FILTER (WHERE session_type = 'funnel_signup_error'),
    'email_confirmation_pending', count(*) FILTER (WHERE session_type = 'funnel_email_confirmation_pending'),
    'login_views', count(*) FILTER (WHERE session_type = 'funnel_login_form_view'),
    'login_submits', count(*) FILTER (WHERE session_type = 'funnel_login_submit'),
    'login_successes', count(*) FILTER (WHERE session_type = 'funnel_login_success'),
    'login_errors', count(*) FILTER (WHERE session_type = 'funnel_login_error'),
    'oauth_starts', count(*) FILTER (WHERE session_type = 'funnel_oauth_start'),
    'oauth_successes', count(*) FILTER (WHERE session_type = 'funnel_oauth_callback_success'),
    'oauth_errors', count(*) FILTER (WHERE session_type = 'funnel_oauth_callback_error'),
    'profile_write_errors', count(*) FILTER (WHERE session_type = 'funnel_profile_write_error')
  ) INTO funnel
  FROM public.user_sessions WHERE created_at >= cutoff;

  -- Never return arbitrary client data as dimensions. Every value except
  -- validated version numbers comes from a fixed allowlist.
  SELECT coalesce(jsonb_agg(to_jsonb(g) ORDER BY g.events DESC), '[]'::jsonb) INTO errors
  FROM (
    SELECT event, platform, version, method, code, count(*) AS events
    FROM (
      SELECT session_type AS event,
        CASE WHEN platform IN ('desktop','android-native','ios-native','android-browser','ios-browser','android-pwa','ios-pwa','pwa','web') THEN platform ELSE 'unknown' END AS platform,
        CASE WHEN app_version ~ '^[0-9]{1,4}(\.[0-9]{1,4}){0,3}$' THEN app_version ELSE 'unknown' END AS version,
        CASE WHEN attribution_snapshot #>> '{auth_funnel,method}' IN ('email','google','apple','facebook','oauth','profile','business','space_rental','merchant','courier')
             THEN attribution_snapshot #>> '{auth_funnel,method}' ELSE 'unknown' END AS method,
        CASE WHEN attribution_snapshot #>> '{auth_funnel,error_code}' IN (
          'invalid_credentials','email_not_confirmed','already_registered','rate_limited','timeout','network_error',
          'client_reference_error','confirmation_email_failed','server_error','permission_denied','weak_password','invalid_email',
          'oauth_error','oauth_callback_error','oauth_cancelled','access_denied','bad_code_verifier','pkce_verifier_missing',
          'missing_session','provider_disabled','refresh_token_not_found','refresh_token_already_used','missing_name',
          'short_password','password_mismatch','terms_not_accepted','missing_category','missing_location','missing_address',
          'missing_subcategory','missing_space_details','business_limit','profile_missing','image_upload_failed','missing_authentication','business_create_failed'
        ) THEN attribution_snapshot #>> '{auth_funnel,error_code}' ELSE 'unknown_error' END AS code
      FROM public.user_sessions
      WHERE created_at >= cutoff AND session_type IN (
        'funnel_signup_error','funnel_login_error','funnel_oauth_callback_error','funnel_profile_write_error',
        'funnel_business_validation_error','funnel_business_create_error','funnel_business_image_error',
        'funnel_deliapp_application_error','funnel_deliapp_auth_required','funnel_recovery_error'
      )
    ) normalized
    GROUP BY event,platform,version,method,code
    ORDER BY count(*) DESC LIMIT 100
  ) g;

  SELECT jsonb_build_object(
    'views', count(*) FILTER (WHERE session_type = 'funnel_business_form_view'),
    'starts', count(*) FILTER (WHERE session_type = 'funnel_business_form_start'),
    'submits', count(*) FILTER (WHERE session_type = 'funnel_business_submit'),
    'validation_errors', count(*) FILTER (WHERE session_type = 'funnel_business_validation_error'),
    'save_errors', count(*) FILTER (WHERE session_type = 'funnel_business_create_error'),
    'image_errors', count(*) FILTER (WHERE session_type = 'funnel_business_image_error'),
    'created_events', count(*) FILTER (WHERE session_type = 'funnel_business_created'),
    'businesses_created', (SELECT count(*) FROM public.businesses WHERE created_at >= cutoff),
    'deliapp_submits', count(*) FILTER (WHERE session_type = 'funnel_deliapp_application_submit'),
    'deliapp_errors', count(*) FILTER (WHERE session_type = 'funnel_deliapp_application_error'),
    'deliapp_saved', count(*) FILTER (WHERE session_type = 'funnel_deliapp_application_success')
  ) INTO businesses FROM public.user_sessions WHERE created_at >= cutoff;

  SELECT jsonb_build_object(
    'new_accounts', count(*) FILTER (WHERE created_at >= cutoff AND deleted_at IS NULL),
    'new_confirmed', count(*) FILTER (WHERE created_at >= cutoff AND deleted_at IS NULL AND confirmed_at IS NOT NULL),
    'new_unconfirmed', count(*) FILTER (WHERE created_at >= cutoff AND deleted_at IS NULL AND confirmed_at IS NULL),
    'accounts_last_sign_in', count(*) FILTER (WHERE deleted_at IS NULL AND last_sign_in_at >= cutoff),
    'auth_login_events', (SELECT count(*) FROM auth.audit_log_entries WHERE created_at >= cutoff AND payload->>'action'='login')
  ) INTO accounts FROM auth.users;

  -- These legacy views cover 30 days irrespective of p_days. They might
  -- not exist in a fresh staging project; report null instead of fake zero.
  IF to_regclass('public.admin_app_user_funnel_v1') IS NOT NULL THEN
    SELECT coalesce(jsonb_agg(to_jsonb(g) ORDER BY g.download_clicks_30d DESC), '[]'::jsonb) INTO app_funnel
    FROM (
      SELECT CASE WHEN platform IN ('desktop','android-native','ios-native','android-browser','ios-browser','android-pwa','ios-pwa','pwa','web','android','ios','hub','android_store','ios_store','pwa_install') THEN platform ELSE 'unknown' END AS platform,
        sum(download_clicks_30d) AS download_clicks_30d,
        sum(google_play_clicks_30d) AS google_play_clicks_30d,
        sum(app_store_clicks_30d) AS app_store_clicks_30d,
        sum(download_hub_clicks_30d) AS download_hub_clicks_30d,
        sum(app_or_web_sessions_30d) AS app_or_web_sessions_30d,
        sum(profile_signups_30d) AS profile_signups_30d,
        sum(tracked_signups_30d) AS tracked_signups_30d,
        sum(tracked_logins_30d) AS tracked_logins_30d,
        round(100.0 * sum(profile_signups_30d) / nullif(sum(download_clicks_30d),0),2) AS signup_rate_from_download_clicks
      FROM public.admin_app_user_funnel_v1 GROUP BY 1
    ) g;
  END IF;
  IF to_regclass('public.admin_efficiency_snapshot_v1') IS NOT NULL THEN
    SELECT to_jsonb(v) INTO efficiency FROM public.admin_efficiency_snapshot_v1 v LIMIT 1;
  END IF;
  RETURN jsonb_build_object(
    'report_days', p_days, 'calculated_at', now(), 'auth_funnel', funnel,
    'auth_errors', errors, 'accounts', accounts, 'business_funnel', businesses,
    'app_funnel', app_funnel, 'efficiency', efficiency
  );
END;
$$;

REVOKE ALL ON FUNCTION private.admin_auth_diagnostics_v1(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.admin_auth_diagnostics_v1(integer) TO authenticated;

-- The exposed entry point is SECURITY INVOKER and no data is returned until
-- the non-exposed definer independently checks the authenticated owner account.
CREATE OR REPLACE FUNCTION public.admin_auth_diagnostics_v1(p_days integer DEFAULT 30)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog
AS $$ SELECT private.admin_auth_diagnostics_v1(p_days); $$;
REVOKE ALL ON FUNCTION public.admin_auth_diagnostics_v1(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_auth_diagnostics_v1(integer) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
