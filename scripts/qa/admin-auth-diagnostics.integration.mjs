const { PGlite } = await import(process.env.GB_PGLITE_MODULE || '@electric-sql/pglite');
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
await db.exec(`
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA private;
GRANT USAGE ON SCHEMA public, auth TO anon,authenticated;
GRANT USAGE ON SCHEMA private TO authenticated;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
CREATE FUNCTION private.is_admin(check_user_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT check_user_id = '11111111-1111-4111-8111-111111111111'::uuid $$;
CREATE TABLE auth.users(id uuid, created_at timestamptz, confirmed_at timestamptz, deleted_at timestamptz, last_sign_in_at timestamptz);
CREATE TABLE auth.audit_log_entries(created_at timestamptz,payload jsonb);
CREATE TABLE public.businesses(created_at timestamptz);
CREATE TABLE public.user_sessions (user_id uuid, session_type text, created_at timestamptz, platform text, app_version text, attribution_snapshot jsonb);
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.user_sessions TO authenticated;
CREATE POLICY self_only ON public.user_sessions FOR SELECT TO authenticated USING (user_id=auth.uid());
INSERT INTO public.user_sessions VALUES
(NULL,'funnel_signup_error',now(),'desktop','1.4.10','{"auth_funnel":{"method":"email","error_code":"client_reference_error"}}'),
(NULL,'funnel_signup_submit',now(),'desktop','1.4.10','{}'),
(NULL,'funnel_login_error',now(),'android-native','1.6.1','{"auth_funnel":{"method":"email","error_code":"invalid_credentials"}}'),
(NULL,'funnel_signup_error',now(),'x@example.invalid','x@example.invalid','{"auth_funnel":{"method":"x@example.invalid","error_code":"x@example.invalid"}}'),
('11111111-1111-4111-8111-111111111111','funnel_login_success',now(),'desktop','1.4.10','{}'),
(NULL,'funnel_business_created',now(),'desktop','1.4.10','{}');
INSERT INTO auth.users VALUES ('11111111-1111-4111-8111-111111111111',now(),now(),NULL,now());
INSERT INTO auth.audit_log_entries VALUES(now(),'{"action":"login"}');
INSERT INTO public.businesses VALUES(now());
CREATE VIEW public.admin_app_user_funnel_v1 WITH (security_invoker=true) AS SELECT 'desktop'::text platform, count(*) download_clicks_30d,0::bigint google_play_clicks_30d,0::bigint app_store_clicks_30d,0::bigint download_hub_clicks_30d,count(*) app_or_web_sessions_30d,0::bigint profile_signups_30d,0::bigint tracked_signups_30d,0::bigint tracked_logins_30d FROM public.user_sessions;
CREATE VIEW public.admin_efficiency_snapshot_v1 WITH (security_invoker=true) AS SELECT count(*) page_views,count(*) sessions,0::bigint ad_impressions,0::numeric impressions_per_page FROM public.user_sessions;
`);
await db.exec(readFileSync(new URL('../../supabase/migrations/20261224143600_admin_auth_diagnostics.sql', import.meta.url),'utf8'));
await db.exec("SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false)");
const raw=(await db.query('select count(*) n from public.user_sessions')).rows[0];
assert.equal(Number(raw.n),1,'raw RLS must still show own event only');
const x=(await db.query('select public.admin_auth_diagnostics_v1(30) as result')).rows[0].result;
assert.equal(x.auth_funnel.signup_errors,2);
assert.equal(x.auth_funnel.login_errors,1);
assert.equal(x.app_funnel[0].download_clicks_30d,6);
assert.equal(x.accounts.new_confirmed,1);
assert.equal(x.business_funnel.businesses_created,1);
assert.equal(x.business_funnel.created_events,1);
assert.equal(JSON.stringify(x).includes('x@example.invalid'),false);
await assert.rejects(()=>db.query('select public.admin_auth_diagnostics_v1(8)'), /Invalid report window/);
await db.exec("SELECT set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false)");
await assert.rejects(()=>db.query('select public.admin_auth_diagnostics_v1(30)'), /Not authorized/);
await db.exec("RESET ROLE; SET ROLE anon");
await assert.rejects(()=>db.query('select public.admin_auth_diagnostics_v1(30)'), /permission denied/);
console.log('PASS: migration compiles, admin receives anonymous aggregates, raw rows remain protected, non-admin and anon denied, arbitrary client data sanitized.');
await db.close();
