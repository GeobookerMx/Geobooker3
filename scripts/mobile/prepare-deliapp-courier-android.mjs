import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const CFG_PATH = path.join(ROOT, 'mobile/deliapp/capacitor.courier.json');
const ASSETS_DIR = path.join(ROOT, 'mobile/deliapp/assets');
const REQUIRED_ASSETS = [
  'icon-android-foreground-1024.png',
  'icon-android-background-1024.png',
  'icon-android-play-512.png',
  'icon-ios-1024.png'
];

console.log('=== DeliApp Repartidor · Paso 1 Build Android (com.geobooker.deliapp.repartidor) ===');

if (!fs.existsSync(CFG_PATH)) {
  console.error('Missing config:', CFG_PATH);
  process.exit(1);
}
const cfg = JSON.parse(fs.readFileSync(CFG_PATH, 'utf8'));
console.log(`App: ${cfg.appName} (${cfg.appId}) | Splash: ${cfg.plugins?.SplashScreen?.backgroundColor}`);

for (const file of REQUIRED_ASSETS) {
  const full = path.join(ASSETS_DIR, file);
  if (!fs.existsSync(full)) {
    console.error('Missing required store icon asset:', full);
    process.exit(1);
  }
}
console.log('✓ Store icon assets verified:', REQUIRED_ASSETS.join(', '));

if (!process.argv.includes('--skip-build')) {
  console.log('Building production web bundle with VITE_DELIAPP_PREVIEW=true ...');
  execSync('npm run build', {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, VITE_DELIAPP_PREVIEW: 'true' }
  });
}

console.log('\n✓ Paso 1 completado. Siguiente paso en Android Studio:');
console.log('  1) En PowerShell: $env:CAPACITOR_CONFIG="mobile/deliapp/capacitor.courier.json"; npx cap sync android');
console.log('  2) Abrir en Android Studio: npx cap open android');
console.log('  3) Build -> Generate Signed App Bundle (.aab) para Google Play (Pruebas Internas).');
