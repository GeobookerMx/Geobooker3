import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

test('Phase 4 Capacitor flavor configs are valid and leave main Geobooker config untouched', () => {
  const mainCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8'));
  assert.equal(mainCfg.appId, 'com.geobooker.app');

  const clientCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'mobile/deliapp/capacitor.client.json'), 'utf8'));
  assert.equal(clientCfg.appId, 'com.geobooker.deliapp');
  assert.equal(clientCfg.webDir, 'dist');
  assert.equal(clientCfg.plugins.SplashScreen.backgroundColor, '#f8df2d');
  assert.ok(clientCfg.server.allowNavigation.includes('dllckokqkgcraxyxsfqc.supabase.co'));

  const courierCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'mobile/deliapp/capacitor.courier.json'), 'utf8'));
  assert.equal(courierCfg.appId, 'com.geobooker.deliapp.repartidor');
  assert.equal(courierCfg.webDir, 'dist');
  assert.equal(courierCfg.plugins.SplashScreen.backgroundColor, '#5052b3');
  assert.ok(courierCfg.server.allowNavigation.includes('dllckokqkgcraxyxsfqc.supabase.co'));
});

test('useCourierLocation never auto-prompts GPS on mount and cleans up on unmount', () => {
  const hook = fs.readFileSync(path.join(ROOT, 'src/features/deliapp/useCourierLocation.js'), 'utf8');
  const effectIdx = hook.indexOf('useEffect(');
  assert.ok(effectIdx > -1);
  const effectBlock = hook.slice(effectIdx);
  assert.ok(!effectBlock.includes('startTracking('), 'GPS must not auto-start on mount without courier tap');
  assert.ok(effectBlock.includes('stopTracking()'), 'GPS watch must stop cleanly on unmount');
});

test('DeliMobileShell hides merchant management on native shells and CSS enforces >= 48px touch targets', () => {
  const shell = fs.readFileSync(path.join(ROOT, 'src/features/deliapp/DeliMobileShell.jsx'), 'utf8');
  assert.ok(shell.includes('webOnly: true'));
  assert.ok(shell.includes('!(native && t.webOnly)'));

  const css = fs.readFileSync(path.join(ROOT, 'src/features/deliapp/deli.css'), 'utf8');
  assert.ok(css.includes('.dl-bottom-nav'));
  assert.ok(css.includes('env(safe-area-inset-bottom'));
  assert.ok(css.includes('min-height: 48px'));
});
