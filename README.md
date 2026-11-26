# cielo_obs_20240134 — Diario offline para observadores del cielo (RD)

**Matrícula:** 2024-0134 · **appId:** `edu.rd.cielo_obs_20240134` · **Plataforma:** Android (Capacitor)

App móvil **100 % offline** para registrar observaciones del cielo (fenómenos atmosféricos, astronomía, aves, aeronaves) con GPS, foto y nota de voz. No usa backend: todo vive en el dispositivo.

## Arquitectura offline

```
┌────────────── Ionic + Angular (standalone) ──────────────┐
│ pages: Lista · Registro · Detalle · Acerca de            │
│ shared/components: imagen-local, audio-player,           │
│                    selector-visual, mapa-ubicacion       │
├──────────────────── core/services ───────────────────────┤
│ DatabaseService  → SQLite (@capacitor-community/sqlite)  │
│ MediaService     → Filesystem + Camera + VoiceRecorder   │
│ LocationService  → Geolocation                           │
│ ExportService    → Share (JSON + foto, opcional)         │
│ ThemeService     → noche (defecto) / día                 │
└───────────────────────────────────────────────────────────┘
 SQLite: tablas `observacion` y `perfil` (solo texto y rutas)
 Filesystem (Directory.Data): cielo_obs/{fotos,audios,perfil}/…
```

- **SQLite** guarda únicamente datos y *rutas relativas* (`foto_path`, `audio_path`); nunca blobs.
- Fotos y audios se escriben con `@capacitor/filesystem` en el directorio privado de la app.
- El esquema (`observacion`, `perfil` con registro `id = 1`) se crea automáticamente en `DatabaseService.init()`, que corre en un `provideAppInitializer` antes de mostrar pantallas.
- **Mapa:** Leaflet carga tiles de OpenStreetMap *solo si hay internet*. Sin conexión (o si los tiles fallan) se muestra un panel con coordenadas exactas, brújula y `ubicacion_texto`.
- **Borrar Todo** (Acerca de): doble confirmación (alerta + escribir `BORRAR`), borra archivos físicos (`cielo_obs/` completo y caché de exportación), vacía `observacion`, reinicia el autoincremento y opcionalmente restablece `perfil`.

## Estructura

```
src/app/
  core/services/   database · media · location · export · theme
  models/          observacion · perfil · catalogos
  pages/           tabs · lista · registro · detalle · acerca
  shared/components/ imagen-local · audio-player · selector-visual · mapa-ubicacion
resources/         icon-only/foreground/background.svg, splash*.svg
capacitor.config.ts
```

## Versiones

| Componente | Versión |
|---|---|
| Node.js | **≥ 22** (requerido por Capacitor CLI 8) |
| Angular | 21.2 (standalone) |
| @ionic/angular | 9.0 |
| Capacitor core / android / cli | 8.6 |
| @capacitor-community/sqlite | 8.1 |
| @capacitor/filesystem · camera · geolocation · share | 8.x |
| capacitor-voice-recorder | 7.0 |
| leaflet | 1.9 |
| jeep-sqlite / sql.js | solo para depurar en navegador |
| Android | Android Studio con SDK 36, JDK 21, `minSdk 24` (default Capacitor 8) |

## Instalación y compilación a APK

```bash
# 0. Requisitos: Node 22+, Android Studio (SDK + JDK 21), variable ANDROID_HOME
npm install

# 1. Compilar la web y crear la plataforma Android (solo la primera vez)
npm run build
npx cap add android

# 2. Íconos y splash (genera todos los tamaños Android desde resources/*.svg)
npx capacitor-assets generate --android

# 3. Permisos: copiar los de la sección siguiente en
#    android/app/src/main/AndroidManifest.xml

# 4. Sincronizar y abrir
npx cap sync android
npx cap open android      # Build > Build APK(s)  → app-debug.apk
# o por consola:
cd android && ./gradlew assembleDebug
#   → android/app/build/outputs/apk/debug/app-debug.apk
```

Instalar en el teléfono: `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`.
Tras cada cambio de código web: `npm run build:android` (build + sync).

## Permisos (`AndroidManifest.xml`, dentro de `<manifest>`)

```xml
<uses-permission android:name="android.permission.INTERNET" />            <!-- solo tiles del mapa / share -->
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />

<uses-feature android:name="android.hardware.camera" android:required="false" />
<uses-feature android:name="android.hardware.location.gps" android:required="false" />
<uses-feature android:name="android.hardware.microphone" android:required="false" />
```

Los archivos se guardan en el directorio privado de la app, por lo que no se necesita permiso de almacenamiento en Android 10+; las líneas de storage son solo compatibilidad con versiones antiguas.

## Guía de pruebas en modo avión

1. Instala el APK, ábrelo una vez y concede permisos (cámara, micrófono, ubicación).
2. Activa **modo avión** (puedes reactivar solo el GPS: el GPS funciona sin datos).
3. **Registro:** crea una observación con título, descripción, categoría, condición del cielo, foto (cámara) y nota de voz. Prueba “Capturar GPS” (a cielo abierto) y, aparte, un registro solo con sector/municipio.
4. **Validación:** intenta guardar sin título / sin ubicación → deben marcarse los campos en rojo.
5. **Lista:** verifica tarjeta con miniatura, badge, íconos GPS/audio; prueba filtros por fecha, categoría, lugar y “Solo con GPS” combinados.
6. **Detalle:** amplía la foto, reproduce el audio (play/pausa/progreso) y confirma que el **mapa muestra el panel de respaldo** con coordenadas y brújula, sin errores.
7. Cierra la app por completo y ábrela de nuevo: los datos, fotos y audios deben persistir.
8. **Acerca de:** edita nombre, apellido, frase y foto; confirma que persisten.
9. **Borrar Todo:** completar las dos confirmaciones → lista vacía, almacenamiento en 0 y mensaje “Equipo limpio”.
10. Con conexión: abre un detalle con GPS y comprueba que el mapa carga; prueba el botón Compartir (JSON + foto).

## Desarrollo en navegador (opcional)

`npm start` funciona con SQLite vía `jeep-sqlite` (sql.js, wasm copiado a `/assets`) y Filesystem sobre IndexedDB. La cámara web requiere `@ionic/pwa-elements`, que no se incluye porque el objetivo es Android.

## Ícono

`resources/` contiene `icon-only.svg`, `icon-foreground.svg`, `icon-background.svg` (adaptativo) y `splash*.svg` (luna, estrella y el texto `cielo_obs_20240134`). `npx capacitor-assets generate --android` produce los mipmaps y el splash.
