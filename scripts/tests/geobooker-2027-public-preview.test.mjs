import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('2027 preview routes contain no payment activation or stock promises',()=>{
 const ui=read('src/components/ads/CommercialCatalog2027.jsx');
 assert.match(ui,/ofertas de pago todavía no están habilitadas/);
 assert.match(ui,/No se venden espacios sin inventario verificado/);
 assert.doesNotMatch(ui,/checkout|\/advertise\/create/i);
 const routes=read('src/router.jsx');assert.match(routes,/path="\/advertise" element=\{<CommercialCatalog2027/);assert.match(routes,/path="\/enterprise" element=\{<CommercialCatalog2027/);
});
test('DeliApp web preview cannot create real legacy orders',()=>{
 const ui=read('src/features/deliapp/DeliClientOrder.jsx');
 const service=read('src/services/deliappService.js');
 assert.match(ui,/disabled=\{true\} aria-describedby="deliapp-checkout-pending"/);
 assert.doesNotMatch(ui,/await createPilotOrder\(/);assert.doesNotMatch(service,/rpc\('deliapp_create_pilot_order'/);
 assert.match(read('src/features/deliapp/DeliApp.jsx'),/Express · Próximamente/);
 assert.match(read('src/features/deliapp/DeliApp.jsx'),/deliapp-centro-demo.html/);
});
test('restaurant demo is explicit, no external data transfer and uses official logos',()=>{
 const html=read('public/deliapp-centro-demo.html'),js=read('public/deliapp-centro-demo.js');
 assert.match(html,/DEM(O|Ó) · DATOS SIMULADOS/);
 assert.match(html,/deliapp-by-geobooker-logo.png/);assert.match(html,/geobooker-logo-horizontal.png/);
 assert.match(html,/No introduzcas nombres reales/);
 assert.doesNotMatch(js,/\b(?:fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage)\b/);
});
