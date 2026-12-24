import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  safeAuthDestination, rememberAuthNext, resolveAuthNext, consumeAuthNext, buildAuthPath
} from '../../src/utils/authNavigation.js';
import {
  rememberSignupIntent, clearSignupIntent, consumeVerifiedSignupIntent
} from '../../src/utils/signupIntent.js';

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const storage = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key,value) => values.set(key,String(value)), removeItem: key => values.delete(key) };
};

test('safe intent survives business and DeliApp auth, native restart and single consumption', () => {
  for (const path of ['/business/register','/deliapp/negocios?businessId=123','/deliapp/repartidor','/deliapp','/biblioteca/guia','/c/restaurantes','/place/abc']) {
    assert.equal(safeAuthDestination(path),path);
    assert.equal(resolveAuthNext(new URLSearchParams({ next: path })),path);
    assert.equal(buildAuthPath('/login',path),'/login?next='+encodeURIComponent(path));
  }
  for (const unsafe of ['//evil.invalid','/%2f%2fevil.invalid','/deliapp.evil','/deliapp/%5cevil','/login','/auth%2fcallback','/admin','/business/../../admin','/welcome']) assert.equal(safeAuthDestination(unsafe),'/dashboard');
  const priorSession = globalThis.sessionStorage, priorLocal = globalThis.localStorage;
  globalThis.sessionStorage=storage();globalThis.localStorage=storage();
  try {
    rememberAuthNext('/deliapp/repartidor', { persist:true });
    globalThis.sessionStorage=storage(); // fresh native WebView
    assert.equal(resolveAuthNext(null,'/dashboard',{persist:true}),'/deliapp/repartidor');
    assert.equal(consumeAuthNext(null,'/dashboard',{persist:true}),'/deliapp/repartidor');
    assert.equal(consumeAuthNext(null,'/dashboard',{persist:true}),'/dashboard');
    rememberAuthNext('/deliapp/negocios');
    assert.equal(consumeAuthNext('?next=%2Fbusiness%2Fregister'),'/business/register');
    assert.equal(resolveAuthNext(null),'/dashboard');
  } finally {
    if (priorSession===undefined) delete globalThis.sessionStorage; else globalThis.sessionStorage=priorSession;
    if (priorLocal===undefined) delete globalThis.localStorage; else globalThis.localStorage=priorLocal;
  }
});

test('new signup intent is consumed only for a verified newly created matching account', () => {
  const priorSession=globalThis.sessionStorage, priorLocal=globalThis.localStorage;
  globalThis.sessionStorage=storage();globalThis.localStorage=storage();
  try {
    rememberSignupIntent('google');
    const user={id:'fake',app_metadata:{provider:'google'},created_at:new Date().toISOString(),email_confirmed_at:new Date().toISOString()};
    assert.equal(consumeVerifiedSignupIntent({...user,email_confirmed_at:null}),null);
    assert.equal(consumeVerifiedSignupIntent(user),'google');
    assert.equal(consumeVerifiedSignupIntent(user),null);
    rememberSignupIntent('google');
    assert.equal(consumeVerifiedSignupIntent({...user,created_at:'2020-01-01T00:00:00Z'}),null);
    rememberSignupIntent('email');
    assert.equal(consumeVerifiedSignupIntent(user),null);
    clearSignupIntent();
  } finally {
    if (priorSession===undefined) delete globalThis.sessionStorage; else globalThis.sessionStorage=priorSession;
    if (priorLocal===undefined) delete globalThis.localStorage; else globalThis.localStorage=priorLocal;
  }
});

// Execute the actual two component handlers with a valid form and isolated mocks.
// The real Supabase client, OAuth provider and emails are never called.
test('valid email signup reaches mocked Supabase; pending confirmation is not counted as login/signup success; all social buttons reach their provider', async () => {
  const source=read('src/pages/SignupPage.jsx');
  const handlers=source.slice(source.indexOf('    const handleSubmit = async'),source.indexOf('    return (',source.indexOf('    const handleOAuthSignup')));
  const setup=`
    const calls=[],events=[],destinations=[],notifications=[],pending=[];
    const loading=false,isNative=false,premiumPromoActive=false,activateFreePremiumOnSignup=false;
    const nextDestination='/deliapp/negocios', searchParams=new URLSearchParams({next:nextDestination});
    const formData={fullName:'Test',email:'  test@example.invalid ',password:'DummyTest123!',confirmPassword:'DummyTest123!',acceptTerms:true};
    const t=x=>x; const toast={error:x=>notifications.push(x),success:x=>notifications.push(x)};
    const setLoading=()=>{}, setPendingEmailConfirm=x=>pending.push(x), setResendCooldown=()=>{};
    const createFunnelAttemptId=()=> 'attempt-test', trackAuthFunnelEvent=(event,props)=>events.push({event,props});
    const rememberPremiumIntent=()=>{}, rememberAuthNext=()=>{}, rememberSignupIntent=()=>{}, clearSignupIntent=()=>{};
    const getAuthErrorCode=()=> 'mock-error', localStorage={getItem:()=>null};
    const oauthRedirectTo='https://example.invalid/auth/callback'; const withAuthTimeout=x=>x;
    const supabase={auth:{signUp:async args=>{calls.push(['email',args.email]);return {data:{user:{id:'unverified'},session:null},error:null};}}};
    const finishVerifiedSignup=async user=>calls.push(['verified',user.id]);
    const activatePremiumPromotion=()=>Promise.resolve(),consumeAuthNext=()=>nextDestination,navigate=x=>destinations.push(x);
    const beginOAuthSignIn=async(provider,opts)=>calls.push([provider,opts.next]);
    const console={error:()=>{},warn:()=>{}};
  `;
  const run=new AsyncFunction(setup+handlers+`
    await handleSubmit({preventDefault(){}});
    for(const provider of ['google','apple','facebook']) await handleOAuthSignup(provider);
    return {calls,events,pending,destinations};
  `);
  const result=await run();
  assert.deepEqual(result.calls,[['email','test@example.invalid'],['google','/deliapp/negocios'],['apple','/deliapp/negocios'],['facebook','/deliapp/negocios']]);
  assert.deepEqual(result.pending,['test@example.invalid']);
  assert.ok(result.events.some(e=>e.event==='email_confirmation_pending'));
  assert.ok(result.events.every(e=>e.event!=='signup_success' && e.event!=='signup_error'));
  assert.deepEqual(result.destinations,[]);
});

test('legacy register shares signup and guarded routes preserve destination; no legacy callback key remains',()=>{
  assert.match(read('src/router.jsx'),/path="\/register" element=\{<SignupPage/);
  assert.match(read('src/components/ProtectedRoute.jsx'),/buildAuthPath\('\/login', destination\)/);
  assert.match(read('src/App.jsx'),/consumeAuthNext\(authSearchParams, '\/dashboard', \{ persist: true \}\)/);
  assert.doesNotMatch(read('src/pages/SignupPage.jsx'),/rememberAuthDestination\(|rememberMetaOAuthSignup\(/);
});

test('admin diagnostics migration gates aggregates with verified owner access; retains RLS',()=>{
  const sql=read('supabase/migrations/20261224143600_admin_auth_diagnostics.sql');
  assert.match(sql,/IF auth\.uid\(\) IS NULL OR NOT private\.is_admin\(auth\.uid\(\)\)/);
  assert.match(sql,/private\.admin_auth_diagnostics_v1[\s\S]*SECURITY DEFINER[\s\S]*SET search_path = pg_catalog/i);
  assert.match(sql,/public\.admin_auth_diagnostics_v1[\s\S]*SECURITY INVOKER/i);
  assert.match(sql,/REVOKE ALL ON FUNCTION public\.admin_auth_diagnostics_v1\(integer\) FROM PUBLIC, anon, authenticated/);
  assert.doesNotMatch(sql,/DISABLE ROW LEVEL SECURITY|GRANT\s+SELECT\s+ON\s+public\.user_sessions/i);
  assert.match(read('src/pages/admin/DashboardHome.jsx'),/\.rpc\('admin_auth_diagnostics_v1'/);
});

test('password login requires a valid returned session and sends the user back to the intended DeliApp page', async () => {
  const source=read('src/pages/LoginPage.jsx');
  const handlers=source.slice(source.indexOf('  const handleSubmit = async'),source.indexOf('  return (',source.indexOf('  const handleOAuth')));
  const setup=`
    const calls=[],events=[],destinations=[],messages=[];
    const loading=false,isNative=true,premiumPromoActive=false,activateFreePremiumOnLogin=false;
    const formData={email:' TEST@EXAMPLE.INVALID ',password:'DummyTest123!'};
    const nextDestination='/deliapp/repartidor',searchParams=new URLSearchParams({next:nextDestination});
    const t=x=>x,toast={error:x=>messages.push(x),success:x=>messages.push(x)};
    const setLoading=()=>{},createFunnelAttemptId=()=> 'login-attempt';
    const trackAuthFunnelEvent=(event,props)=>events.push({event,props});
    const getAuthErrorCode=e=>e.code||'unknown_error',withAuthTimeout=x=>x;
    const signIn=async(email,password)=>{calls.push(email);return mode==='valid'
      ?{data:{session:{user:{id:'verified'}},user:{id:'verified'}},error:null}
      :{data:{session:null},error:{code:'invalid_credentials'}};};
    const trackUserLogin=async()=>{},finishVerifiedSignup=async()=>{};
    const consumeAuthNext=()=>nextDestination,navigate=x=>destinations.push(x);
    const console={error:()=>{},warn:()=>{}};
  `;
  const run=new AsyncFunction('mode',setup+handlers+`
    await handleSubmit({preventDefault(){}});
    return {calls,events,destinations,messages};
  `);
  const valid=await run('valid'),invalid=await run('invalid');
  assert.deepEqual(valid.calls,['test@example.invalid']);
  assert.deepEqual(valid.destinations,['/deliapp/repartidor']);
  assert.ok(valid.events.some(e=>e.event==='login_success'));
  assert.deepEqual(invalid.destinations,[]);
  assert.ok(invalid.events.some(e=>e.event==='login_error' && e.props.errorCode==='invalid_credentials'));
  assert.ok(invalid.messages.some(m=>m.includes('recupera tu contraseña')));
});
