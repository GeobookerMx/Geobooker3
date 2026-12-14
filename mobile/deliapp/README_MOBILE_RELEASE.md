# DeliApp by Geobooker — Guía de Empaquetado Móvil (Fase 4)

Esta carpeta define los **perfiles independientes de Capacitor** para empaquetar las apps nativas sin alterar la app principal de Geobooker (`capacitor.config.json` -> `com.geobooker.app`).

## 1. Perfiles disponibles
| App | Bundle / Package ID | Config | Fondo Splash | Ícono base aprobado |
| :--- | :--- | :--- | :--- | :--- |
| **DeliApp Cliente** | `com.geobooker.deliapp` | `mobile/deliapp/capacitor.client.json` | `#f8df2d` (Amarillo Geobooker) | `design/deliapp/mesa-cercana/icono-1024.png` (cuenco rojo + índigo) |
| **Geobooker Repartidor** | `com.geobooker.deliapp.repartidor` | `mobile/deliapp/capacitor.courier.json` | `#5052b3` (Índigo DeliApp) | `design/deliapp/mesa-cercana/simbolo-sobre-indigo-320.png` / moto blanca sobre índigo |

> **Nota App Store / Google Play:** En las apps nativas (`Capacitor.isNativePlatform() === true`), el alta y administración de restaurantes se mantiene exclusivamente en web (`geobooker.com.mx/deliapp/negocios`) para evitar rechazos por flujos comerciales B2B en revisión móvil.

## 2. Textos obligatorios de permisos (iOS `Info.plist` / Android)
- `NSLocationWhenInUseUsageDescription`:
  `"Geobooker Repartidor usa tu ubicación únicamente mientras estás disponible o realizas una entrega activa para mostrarte ofertas cercanas y trazar tu ruta al cliente."`
- `NSCameraUsageDescription`:
  `"Usamos la cámara para capturar documentos de verificación (INE, licencia) o escanear códigos QR de retiro en mostrador."`

## 3. Flujo de compilación (cuando pases a Xcode / Android Studio)
```bash
# 1. Compilar el bundle web con DeliApp activo
VITE_DELIAPP_PREVIEW=true npm run build

# 2. Sincronizar perfil deseado (ejemplo Repartidor)
CAPACITOR_CONFIG=mobile/deliapp/capacitor.courier.json npx cap sync ios
CAPACITOR_CONFIG=mobile/deliapp/capacitor.courier.json npx cap sync android
```
