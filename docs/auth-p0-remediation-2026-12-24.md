# P0 registro / login / negocio — rama jacob/p0-auth-business-flow

## Qué cambia

- Corrige las referencias no definidas en SignupPage; una única vista de alta atiende también /register. No se considera una cuenta nueva confirmada por una respuesta sin sesión. Los efectos de alta (analytics, bienvenida y referido) sólo se intentan después de sesión verificada; no bloquean la autenticación.
- Destino común validado, expira y se consume una vez. Se mantiene el retorno desde Agregar Negocio, DeliApp cliente, restaurantes y repartidores, y la recuperación de contraseña. La compatibilidad lee el destino de versiones antiguas; localStorage sólo se usa para el retorno cuando es necesario.
- Perfil: UPDATE de columnas permitidas después de comprobar sesión, sin intentar actualizar id. Errores clasificados y documentados. Seguimiento de intentos de registro de negocios y expedientes DeliApp sin guardar sus datos personales.
- Migración 20261224143600: agregados administrativos autorizados, sin ampliar el SELECT de filas originales ni desactivar RLS. Nueva UI de diagnóstico con 7/30/90 días, cuentas confirmadas y errores por método, plataforma y versión. Antiguas métricas de app y eficiencia conservan ventana de 30 días.
- Pruebas de regresión que ejecutan los manejadores reales con clientes simulados, y verificación del acceso al agregador con roles anónimo, autenticado no admin y admin. No se aplica ninguna migración automáticamente.

## Pruebas y límites

`
npm ci
node --test scripts/tests/auth-session-p0-regression.test.mjs scripts/tests/discovery-access.test.mjs tests/auth-navigation-and-economics.test.mjs scripts/tests/auth-funnel-schema.test.mjs scripts/tests/auth-session-observer.test.mjs scripts/tests/auth-premium-security.test.mjs
npm run build
`

Para reproducir el SQL en Postgres WASM local sin instalar una dependencia en la aplicación, instalar @electric-sql/pglite en una carpeta temporal y apuntar GB_PGLITE_MODULE a su módulo ESM, o instalarlo localmente con --no-save. Ejecutar:

`
node scripts/qa/admin-auth-diagnostics.integration.mjs
`

Este fixture usa roles, usuarios, eventos y vistas ficticios; no consulta ni escribe en Supabase de producción.

La suite general ya tenía 12 pruebas fallidas en el commit base ca99bdf (economía y shell DeliApp, CRM/WhatsApp/Meta). Comparar con baseline; no tratarlas como éxitos. No se alteró su lógica comercial.

## Secuencia obligatoria antes de producción

1. Staging/preview aislado, Supabase de prueba y configuración OAuth/SMTP autorizada. Revisar migración, aplicar sólo al entorno de prueba, comprobar administrador vs usuario normal/anon y cotejar agregados SQL. Sin service_role en frontend.
2. Web MX/global, Android y iOS con cuenta controlada: alta email, confirmación en otra pestaña/dispositivo, Google, Apple, Facebook sólo si configurado, login existente, datos inválidos, reenvío y recuperación. Probar offline, cancelación OAuth, app cerrada, restauración de sesión y retorno a /business/register, /deliapp/negocios y /deliapp/repartidor. No desactivar confirmación ni modificar cuentas reales para probar.
3. Con una cuenta normal registrar negocio, coordenadas, foto y corregir un dato; verificar permiso de propietario y estado en dashboard. En DeliApp crear expediente comerciante/repartidor sólo con datos ficticios y almacenamiento de prueba. Probar el cliente y validar que ninguna orden real se confirma por una prueba.
4. Comprobar métricas de backend de Auth y UI, deduplicar cuentas/eventos/pruebas y confirmar que errores nuevos visibles no muestran ceros si falta el servicio.
5. Antes de merge: revisar diff, validar los builds nativos y las 12 pruebas preexistentes, obtener aprobación para producción. Si algo falla, conservar main y Supabase actuales sin cambios. La rama no equivale a un despliegue ni a una publicación en tiendas.

Importante: no contactar terceros, enviar campañas, cambiar tarifas ni realizar pedidos reales como parte de QA.
