# Decisiones de producto para la prueba en Coacalco

## Una ficha, servicios opcionales por sucursal

El alta web actual clasifica restaurantes y comida, bares y cafeterías, y otros comercios. Una categoría describe lo que hace un negocio. Vender en DeliApp añade un contrato operativo, un menú, capacidad, horario de cocina y modalidades de cumplimiento. Un restaurante puede conservar sólo su ficha y una panadería o cocina doméstica puede solicitar venta de comida. Alta de restaurantes desde el navegador en geobooker.com.mx. En la app Geobooker el comprador encuentra Delivery. Geobooker Repartidor tendrá su acceso propio, que en esta entrega se revisa como interfaz móvil web.

Para producción, ligar la sucursal al identificador de la ficha verificada. Si la ficha ya existe, comprobar representación o resolver reclamaciones antes de crear otra. Usar la misma cuenta del titular. Un cambio de titular requiere revisión. En la vista previa se ensaya con un restaurante ficticio ya operativo y una solicitud para administrar esa sucursal.

| Mapa público | Cocina digital | Resultado para el cliente |
|---|---|---|
| Sí | Abierta | Descubre el pin y puede comprar. |
| Sí | Cerrada | Ve la sucursal y el estado. Se suspenden las compras nuevas. |
| No | Abierta | Puede pedir por enlace directo sin pin público. |
| No | Cerrada | Puede consultar el enlace y seguir pedidos anteriores. |

El consentimiento de pin se inicia desactivado. Mostrar horarios del local y estado de la cocina en campos distintos. En la versión operativa, combinar la pausa manual con franjas horarias, capacidad, verificación y vigencia. Guardar quién cambió cada opción, hora y sucursal. Al cerrar, conservar pedidos aceptados, incidencias y liquidaciones. Validar nuevamente al confirmar el pedido.

La previsualización usa un mapa esquemático y un expediente ficticio. Antes de conectar el mapa real, separar dirección pública opcional, coordenadas operativas privadas y punto de recogida autorizado por folio. El formulario actual pide coordenadas para el directorio. Crear un alta de cocina por enlace que omita la publicación de la dirección incluso en respuestas API, búsqueda, caché y SEO. Cruzar duplicados DENUE/Places. La preferencia de Geobooker afecta sus propias publicaciones; no se puede prometer borrar fichas de terceros. Una cocina privada podrá elegir sólo entrega si no autoriza compartir su punto de retiro con compradores.

## Registro comercial comparado

| Fuente pública consultada | Información y operación observables | Decisión para Geobooker |
|---|---|---|
| [DiDi Food México](https://web.didiglobal.com/mx/food/restaurantes/) | Nombre, teléfono, categoría, fachada y domicilio. Distingue documentación de persona física y moral y verifica los datos para depósito. Personalización de menú antes de recibir pedidos. | Solicitud breve, después expediente privado por figura jurídica, titular y sucursal. Ofrecer correcciones que conserven el borrador. |
| [Uber Eats México](https://merchants.ubereats.com/mx/es/s/signup/) | Primer formulario con contacto, dirección, nombre del negocio y marca opcional. WhatsApp para comunicación de activación. La página describe costos de activación y servicio. | Alta por pasos con contacto verificable. Comunicar tarifas antes de contratar y ofrecer consentimiento específico para comunicaciones opcionales. |
| [Rappi Partners México](https://merchants.rappi.com/es-mx/restaurants) | Relaciona identidad, cuenta bancaria, RFC, menú con imágenes y precios, logo y portada. Su página publica un mínimo de 15 productos, configuración y posterior activación. | Publicar requisitos antes de iniciar. Permitir menús pequeños, agotados y capacidad por turno. Auditar cambios bancarios. |

Se revisaron las páginas públicas. Las pantallas posteriores a la contratación y sus reglas internas quedan fuera de esta comparación.

## Reparto y responsabilidades

### Recorrido de registro en esta versión

En la vista Repartidor se ensayan ciudad y celular, código ficticio y finalmente zona, vehículo y expediente. El código 123456 sólo demuestra la interfaz. Para el servicio real, el proveedor de SMS deberá verificar el control del celular en servidor, con expiración y límites de intentos. Esto es independiente de comprobar la identidad del titular. Para bicicleta eléctrica, revisión debe clasificar la unidad según sus características y las reglas aplicables. La tarjeta de circulación y la cobertura se cotejan para las modalidades motorizadas. Una selfie o nuevos identificadores como CURP requerirían una finalidad definida y un tratamiento autorizado antes de incorporarlos.

### Archivos de registros y catálogo

El inventario del proyecto principal incluía depósitos públicos para imágenes de negocios y promociones. La configuración propuesta para DeliApp está en `supabase/config.toml`, con una política restrictiva para sus tres buckets en `supabase/migrations/20261213234323_deliapp_storage_access_boundary.sql`. Son archivos de configuración local; aún falta aplicar y comprobar el almacenamiento en una instancia de pruebas de DeliApp.

| Depósito | Acceso previsto | Contenido admitido |
|---|---|---|
| deliapp-verification | Privado, mediante servidor autorizado | Identificación, licencia, tarjeta de circulación y expediente de comercio. JPEG, PNG o PDF hasta 8 MiB por archivo. |
| deliapp-media-drafts | Privado, por sucursal y revisores | Menú original en PDF, fotos de platos, portadas y promociones en revisión. Hasta 8 MiB. |
| deliapp-catalog | Lectura pública de archivos publicados | Sólo imágenes finales aprobadas (JPEG, PNG o WebP), hasta 2 MiB. |

Al conectar la carga real, el servidor debe comprobar cuenta, relación con el expediente y propósito antes de conceder acceso. Generar nombres opacos bajo identificadores de expediente o sucursal. Guardar en base el propietario, clase, fecha, estado de revisión y plazo de eliminación. Mantener las claves privilegiadas fuera de las aplicaciones. El límite y MIME de Storage son una primera barrera: validar contenido y tamaño al recibir, revisar PDFs, eliminar metadatos personales y producir derivados antes de publicar. Dar acceso temporal a verificadores identificados y registrar la consulta. Retirar material vencido de promociones y gestionar la caché pública. Versionar la decisión de publicar con responsable y sucursal.

Prueba de aceptación en staging con archivos ficticios: comprobar que un anónimo, un repartidor distinto y un comercio ajeno carecen de lectura/listado y escritura directa en expedientes y borradores; verificar el vencimiento de un enlace de revisión, rechazar archivos no permitidos y permitir al público descargar sólo la imagen final. Comprobar que el catálogo no contenga nombres originales, identificaciones, GPS de fotos ni dirección privada. En la vista local, seleccionar un archivo sólo lo previsualiza en el dispositivo; enviar el formulario no lo transmite.

Pedir cuenta, nombre legal, mayoría de edad, contacto verificable, zona y medio de reparto. Registrar marca y modelo del vehículo. Para vehículos motorizados, validar placa, entidad emisora, clase y vigencia de la licencia, habilitación para el vehículo y cobertura del seguro según modalidad y jurisdicción. Para bicicleta, omitir placas y licencia motorizada. Acreditar identidad con INE o licencia aceptada por verificación. Una INE acredita identidad y el permiso para conducir requiere validación propia. Evitar pedir dos copias del mismo documento si una basta para ambas finalidades.

En la prueba se usan campos de ejemplo sin carga de archivos. En operación, separar identidad y pagos de la ficha operativa. Usar almacenamiento privado, cifrado, autorización por rol, acceso temporal para verificadores, registro de consulta y caducidad. Cocina y cliente sólo ven información operativa necesaria. El aviso de privacidad deberá identificar al responsable real y su domicilio, finalidades, canales ARCO, destinatarios, conservación según obligación y procedimiento de eliminación. Recabar el aviso y su versión antes de obtener documentos. La revisión fiscal, bancaria y de identidad ocurre bajo finalidades distintas. [LFPDPPP, arts. 5–20](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf).

El restaurante responde por la preparación, menú, precios y disponibilidad pactados. Definir quién vende alimentos y quién presta, cobra, factura, asegura y devuelve cada componente. Geobooker gestiona la tecnología y soporte; si asigna y supervisa repartos, debe evaluar sus obligaciones reales como operador y patrón bajo los arts. 291-A y siguientes de la LFT. Analizar contrato registrado, reglas de asignación, pago, IMSS, riesgos de trabajo y revisión humana de decisiones antes de operar la red. Los términos para clientes por sí solos no resuelven el encuadre. [Ley Federal del Trabajo](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf).

## Ingresos y costo de operación

Probar una anualidad por sucursal que cubra catálogo, cocina digital y soporte básico, con comisión comercial cero si así se contrata. Desglosar procesamiento, envío, cargos de servicio y propina en MXN antes de confirmar. Comparar en el piloto con una alternativa de comisión por pedido. El comprador puede recoger; eso elimina el viaje y la remuneración de reparto en ese folio. El restaurante debe conocer el costo efectivo con su volumen real.

Contribución por pedido = anualidad neta prorrateada por pedidos + cargos propios + ingreso por envío − remuneración del viaje − procesamiento asumido − mapas − avisos − infraestructura variable − soporte y pérdidas esperadas. Comida y propina por cuenta de terceros no son ingreso propio. Ejemplo ilustrativo de esta vista: envío $35 y oferta de reparto $45 dejan $10 por cubrir antes de otros costos. No aprobar esas tarifas sin comprobar el margen por zona, kilómetros, espera y hora pico. Medir entregas puntuales, rechazo, tiempo en cocina, tasa de recompra y margen por modalidad.

Separar clasificación de comercio y habilitación del servicio cuesta menos que duplicar cuentas, fotos y fichas. Medir cargas del mapa por sesión, cotizaciones de ruta por pedido y elementos de matriz por asignación. Cargar el mapa sólo cuando el usuario lo abra, publicar sólo pines consentidos por ventana geográfica y filtrar candidatos antes de pedir rutas. Medir también lecturas por rol, conexiones, fotos servidas, almacenamiento y revisión de documentos. En la prueba se actualiza cada 6 s por pestaña visible, hasta 600 lecturas/hora por pestaña; presupuestar eventos por pedido para la siguiente fase. [Facturación de Maps y Routes](https://developers.google.com/maps/documentation/javascript/usage-and-billing).

## Revisión y despliegue

Desde la raíz: `node preview/deliapp/build.mjs` y `node preview/deliapp/serve.mjs`. Abrir http://127.0.0.1:8791/deliapp en la laptop. Reiniciar con el mismo directorio conserva los espacios ficticios de revisión. La pestaña inicial permite revisar todos los roles. Los enlaces de rol son credenciales temporales de revisión por posesión; compartir sólo con el probador. En localhost estos enlaces sirven en la misma laptop. La aprobación y la geografía están simuladas, al igual que el pago y la oferta.

Recorrer la solicitud de negocio y repartidor, aprobarlas en Revisión, crear un pedido a domicilio, aceptarlo en cocina, marcarlo listo, conectarse como repartidor y concluirlo. Verificar el mismo folio en los tres recorridos. Cerrar la cocina después de crear un pedido y comprobar que permita concluirlo. Reabrirla con mapa oculto y comprobar que pueda comprarse por enlace. Probar los límites de rol abriendo una invitación en ventana privada.

La compilación aislada del host usa el mismo componente que el router de Geobooker. El repo principal habilita sus accesos sólo con `VITE_DELIAPP_PREVIEW=true` y necesita la API en el mismo origen. Para el borrador remoto usar el directorio `preview/deliapp`, su función y almacenamiento por despliegue. La integración de producción requerirá cuentas individuales, verificación documental efectiva, control por sucursal, contrato con pasarela, comprobantes, QR/PIN, conciliación y aprobación de lanzamiento. No utilizar las credenciales de rol de revisión para operar con personas reales.
