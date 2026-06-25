# 🍎 Guía de firma y publicación — iOS

Esta guía cubre cómo compilar, firmar y publicar la app de iOS generada con
Capacitor en `ios/`. A diferencia de Android, **todo lo relacionado a firma
y publicación de iOS requiere una Mac con Xcode** — es una restricción de
Apple, no se puede evitar ni siquiera con GitHub Actions (que usa un runner
macOS en la nube para los pasos de build, pero la firma de distribución
también necesita tu cuenta de Apple ahí).

---

## 0. Qué ya está listo

La carpeta `ios/` fue generada con `npx cap add ios` y ya está versionada en
el repo (igual que `android/`), con:

- El nombre de la app (`KeepCash`) tomado de `capacitor.config.ts`
- El permiso de cámara (`NSCameraUsageDescription` en `Info.plist`) — lo
  necesita el botón de "escanear factura", que usa la cámara nativa del
  dispositivo vía `<input type="file" capture="environment">`
- Los 8 plugins de Capacitor del proyecto (Haptics, Keyboard, StatusBar, etc.)

Lo que **falta configurar** (no se puede automatizar sin tu cuenta de Apple):
firma de código, bundle identifier definitivo, e ícono/splash personalizados.

---

## 1. Requisitos antes de empezar

| Requisito | Para qué |
|---|---|
| Mac con macOS reciente | Xcode solo corre en macOS |
| [Xcode](https://apps.apple.com/app/xcode/id497799835) (gratis, App Store) | Compilar y firmar |
| [CocoaPods](https://cocoapods.org) (`sudo gem install cocoapods`) | Gestiona las dependencias nativas de iOS |
| Cuenta [Apple Developer](https://developer.apple.com/programs/) (US$99/año) | Firmar para dispositivo real, TestFlight o App Store |

Sin cuenta de Apple Developer puedes igual compilar y correr en el
**simulador de iOS** (no requiere firma), pero no en un iPhone físico ni
publicar en TestFlight/App Store.

---

## 2. Bundle Identifier

Igual que con Android, el proyecto trae un identificador de ejemplo:

| Campo | Valor actual | Dónde está |
|---|---|---|
| Bundle ID | `com.keepcash.app` | Xcode → target `App` → **Signing & Capabilities** |
| Versión | `1.0` (build `1`) | Mismo lugar, o `ios/App/App.xcodeproj` |

**Cámbialo antes de publicar** — debe coincidir exactamente con el
identificador que registres en tu cuenta de Apple Developer, y debe ser
único en todo el App Store. Una vez publicado, tampoco se puede cambiar.

Para que quede igual al de Android (recomendado, aunque no es obligatorio
que coincidan), actualiza también `capacitor.config.ts` → `appId` y vuelve a
correr `npx cap sync ios`.

---

## 3. Primer build local (Mac)

```bash
npm install
npx cap sync ios
cd ios/App
pod install        # descarga las dependencias nativas (CocoaPods)
cd ../..
npm run cap:ios     # abre Xcode
```

Esto abre `ios/App/App.xcworkspace` (⚠️ abre el `.xcworkspace`, **no** el
`.xcodeproj` — CocoaPods necesita el workspace para inyectar sus librerías).

### Correr en el simulador (sin firma, sin cuenta de pago)

En Xcode: selecciona un simulador de iPhone en la barra superior → ▶️ Run.
Esto no requiere ningún certificado.

### Correr en un iPhone físico (requiere cuenta Apple Developer)

1. Conecta el iPhone por cable
2. En Xcode → target `App` → **Signing & Capabilities**:
   - Marca **Automatically manage signing**
   - Selecciona tu **Team** (tu cuenta de Apple Developer)
3. Selecciona tu iPhone en la barra superior → ▶️ Run
4. En el iPhone: **Configuración → General → VPN y gestión de dispositivos**
   → confía en tu certificado de desarrollador

---

## 4. Generar el build para TestFlight / App Store

1. En Xcode, selecciona **Any iOS Device (arm64)** (no un simulador) en la barra superior
2. **Product → Archive** — esto compila una versión de release firmada
3. Cuando termine, se abre el **Organizer**:
   - **Distribute App** → **App Store Connect** → **Upload**
   - Sigue el asistente (usa firma automática si ya configuraste tu Team)

El archivo sube directo a [App Store Connect](https://appstoreconnect.apple.com),
donde puedes:
- Enviarlo a **TestFlight** para pruebas internas/externas antes de publicar
- O enviarlo a revisión para el **App Store** público

---

## 5. Publicar en el App Store

1. En [App Store Connect](https://appstoreconnect.apple.com) → **Mis apps** → **+** → **Nueva app**
2. Completa: nombre, idioma principal, bundle ID (el mismo del paso 2), SKU
3. Completa la ficha de la tienda: descripción, capturas (varios tamaños de pantalla), categoría, política de privacidad
4. En **Build**, selecciona el archivo subido desde Xcode (paso 4)
5. Completa el cuestionario de privacidad (qué datos recolecta la app — en este caso: cuentas, transacciones, datos financieros del usuario, todos con RLS en Supabase)
6. **Enviar para revisión**

La revisión de Apple suele tardar entre 24 horas y unos pocos días.

---

## 6. Build automático vía GitHub Actions

El workflow `.github/workflows/ios-build.yml` compila automáticamente una
**build de simulador sin firmar** en cada push — sirve para validar que el
proyecto compila correctamente en cada cambio, pero no genera un `.ipa`
firmado ni sube nada a TestFlight.

Esto es intencional: firmar requiere tus certificados y perfiles de
aprovisionamiento de Apple, que son secretos sensibles. Cuando tengas tu
cuenta de Apple Developer y quieras automatizar también la firma y subida a
TestFlight, el camino típico es:

1. Exportar tu certificado de distribución (`.p12`) y perfil de
   aprovisionamiento (`.mobileprovision`) desde Apple Developer
2. Codificarlos en base64 y guardarlos como **GitHub Secrets**
3. Usar una herramienta como [Fastlane](https://fastlane.tools) o las
   acciones `apple-actions/import-codesign-certs` para importarlos en el
   runner antes de `xcodebuild archive`
4. Subir el `.ipa` a TestFlight con `xcrun altool` o Fastlane `pilot`

Avísame cuando llegues a este punto y ajustamos el workflow paso a paso —
requiere tener la cuenta de pago activa primero.

---

## Notas

- El proyecto usa `<input type="file" capture="environment">` para la cámara
  (no el plugin `@capacitor/camera` directamente), por eso el permiso clave
  en iOS es `NSCameraUsageDescription`, ya configurado en `Info.plist`.
- Si agregas el ícono/splash personalizados más adelante, hazlo con
  [`@capacitor/assets`](https://github.com/ionic-team/capacitor-assets) para
  generar automáticamente todos los tamaños que pide Apple.
