# Publicidad propia y demo (fase 1)

## Alcance
- Dashboard > Publicidad propia / Demo, o /admin/ads?tab=house.
- Formulario con plantilla LovIA (18+), Geobooker, DeliApp u otra marca autorizada. Imagen JPG/PNG/WebP hasta 10 MB; versión móvil opcional, texto, enlace HTTPS, fechas, país ISO o global, vista previa, borrador, activación y pausa. Editar una campaña activa la pausa antes de republicarla.
- Primera fase: web/PWA, banner principal (`max_espacio`) y tarjeta de resultados (`tarjeta_patrocinada`, cuando hay resultados y el formato está habilitado). No habilita intersticiales, mapa ni formatos nativos. La disponibilidad comercial tiene prioridad: una campaña no-demo pagada activa y vigente del espacio, su nombre legacy o Enterprise suprime el anuncio propio de manera conservadora, independientemente del targeting.
- Campañas, impresiones y clics propios en tablas aparte de los comerciales, sin Stripe, facturas, contratos, correos ni ocupación de inventario. Las métricas internas deduplican por token aleatorio de pestaña y evento; no acreditan instalaciones, personas únicas, ventas ni impresiones auditadas externamente. Las imágenes son públicas por diseño.
- No se insertan campañas automáticamente. Las siete demos anteriores se conservan intactas en el módulo anterior. No se modifica ningún estado de pago.

## Validación local
- `npm run build` y `git diff --check`.
- `node --test scripts/tests/house-ads-contract.test.mjs`: 3/3.
- `PGLITE_MODULE=... node scripts/qa/house-ads-db-fixture.mjs`: migración real en PostgreSQL WASM con fixture; roles, fechas, país, prioridad, pausas y deduplicación.
- `CHROMIUM_PATH=... PLAYWRIGHT_MODULE=... node scripts/qa/house-ads-browser-fixture.mjs`: componentes React reales, backend simulado; elegir imagen, guardar borrador, activar, observar banner e impresión, pausar. No se probaron datos reales ni carga de almacenamiento en producción.
- Suite de seguridad: 128/140; 12 fallos coinciden con baseline 125/137, no regresiones nuevas.

## Publicación controlada
1. Verificar main sin cambios incompatibles, permisos admin y bucket `ad-creatives`.
2. Aplicar migración aditiva únicamente tras autorización. Alinear el nombre local con la versión registrada por Supabase si se aplica por conector. Verificar RLS, roles, vista privada y RPC vacía; no insertar campañas de prueba.
3. Avanzar main al commit validado, observar Netlify y comprobar assets publicados. Verificar que el acceso web existente no se regresó y la pestaña requiere sesión admin.
4. Propietario abre /admin/ads?tab=house, carga render de LovIA (970x250 escritorio / 320x100 móvil), elige país o global, revisa borrador y decide cuándo activar. Confirmar desde web real, métricas separadas, detener si falla. No publicar anuncio ni instalar app por anticipado.
5. Rollback web eliminando la nueva integración o revirtiendo commit; el esquema aditivo puede quedar sin uso, sin borrar campañas. Si un anuncio individual debe retirarse, pausar. No deshacer migración por DROP en producción sin respaldo y autorización.

## Límites
Métricas no auditadas y no antifraude; no usarlas para contratos. Las posiciones adicionales requieren mapeo y pruebas independientes. Para publicar dentro de apps instaladas hay que preparar builds firmados, validar experiencia y revisión aplicable; este despliegue web no lo hace.
