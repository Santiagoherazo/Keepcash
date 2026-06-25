# 🤖 Guía de firma y publicación — Android

Esta guía cubre lo que `DESPLEGAR.md` no detalla: cómo firmar un APK/AAB de
release y publicarlo en Google Play. Si solo quieres probar la app en tu
celular sin publicarla, el APK debug (sin firma de release) es suficiente y
no necesitas nada de esto.

---

## 1. Antes de firmar: identidad de la app

Por defecto el proyecto usa estos valores de ejemplo en `capacitor.config.ts`
y `android/app/build.gradle`:

| Campo | Valor actual | Dónde está |
|---|---|---|
| `appId` | `com.keepcash.app` | `capacitor.config.ts`, `android/app/build.gradle` (`applicationId` y `namespace`) |
| `appName` | `KeepCash` | `capacitor.config.ts` |
| `versionCode` / `versionName` | `1` / `"1.0"` | `android/app/build.gradle` |

**Antes de publicar en Google Play, confirma que `com.keepcash.app` es el
identificador definitivo** que quieres usar. Una vez publicado en Play
Store, el `applicationId` **no se puede cambiar** sin perder reseñas e
instalaciones existentes, así que decide esto desde ya.

Para cambiarlo, edita estos 3 lugares y vuelve a sincronizar:
1. `capacitor.config.ts` → `appId`
2. `android/app/build.gradle` → `namespace` y `applicationId`
3. Corre `npx cap sync android` después de cualquier cambio

---

## 2. Generar el keystore (una sola vez)

El keystore es el archivo que firma criptográficamente tu app. **Si lo
pierdes, no podrás volver a publicar actualizaciones de la misma app** — Play
Store la trataría como una app distinta. Guárdalo en un lugar seguro (no en
el repo de git) y haz backup.

```bash
keytool -genkey -v -keystore keepcash-release.keystore \
  -alias keepcash -keyalg RSA -keysize 2048 -validity 10000
```

Te pedirá una contraseña para el keystore y otra para la clave (pueden ser
la misma). Guarda ambas — las necesitarás en cada build de release.

> ⚠️ **Nunca subas el `.keystore` a GitHub.** El `.gitignore` del proyecto ya
> excluye `*.jks` y `*.keystore`, pero verifica antes de hacer commit.

---

## 3. Configurar la firma en Gradle

Crea (o edita) `android/keystore.properties` — **este archivo no se versiona**:

```properties
storeFile=../../keepcash-release.keystore
storePassword=TU_PASSWORD_DEL_KEYSTORE
keyAlias=keepcash
keyPassword=TU_PASSWORD_DE_LA_CLAVE
```

Y en `android/app/build.gradle`, agrega el bloque `signingConfigs` (el
proyecto actualmente no lo tiene — Capacitor lo deja para configurar
manualmente):

```groovy
def keystorePropertiesFile = rootProject.file("keystore.properties")
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}

android {
    // ... lo que ya existe ...

    signingConfigs {
        release {
            storeFile file(keystoreProperties['storeFile'])
            storePassword keystoreProperties['storePassword']
            keyAlias keystoreProperties['keyAlias']
            keyPassword keystoreProperties['keyPassword']
        }
    }

    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
        }
    }
}
```

---

## 4. Generar el AAB (formato que pide Google Play)

Google Play exige **Android App Bundle (`.aab`)**, no APK, para apps nuevas.

```bash
npm run cap:build          # next build + cap sync android
cd android
./gradlew bundleRelease
```

El archivo queda en `android/app/build/outputs/bundle/release/app-release.aab`.

Si solo quieres un APK firmado para distribuir manualmente (fuera de Play
Store, ej. compartir el archivo directamente):

```bash
./gradlew assembleRelease
```

Queda en `android/app/build/outputs/apk/release/app-release.apk`.

---

## 5. Publicar en Google Play

1. Crea una cuenta en [Google Play Console](https://play.google.com/console) (pago único de US$25)
2. **Crear app** → completa ficha de la tienda (nombre, descripción, capturas, ícono)
3. **Producción** (o **Pruebas internas** para probar primero) → **Crear nueva versión**
4. Sube el `.aab` generado en el paso anterior
5. Completa el cuestionario de clasificación de contenido y política de privacidad
6. Envía a revisión

La primera revisión de Google puede tardar de horas a unos días.

---

## 6. Build automático vía GitHub Actions

El workflow `.github/workflows/android-build.yml` ya compila un **APK debug
sin firmar** en cada push, solo para validar que el proyecto compila — no
sustituye el proceso de firma de release de arriba. Si quieres que GitHub
Actions también genere el AAB/APK de **release firmado**, necesitas:

1. Convertir el keystore a base64: `base64 -i keepcash-release.keystore | pbcopy`
2. Guardarlo como **GitHub Secret** (`Settings → Secrets and variables → Actions`):
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
3. Avísame cuando tengas esto listo y ajusto el workflow para que decodifique
   el secret, firme y suba el AAB automáticamente.

---

## Notas

- `minSdkVersion` actual: **22** (Android 5.1+), `targetSdkVersion`: **34**.
  Esto cubre prácticamente todos los dispositivos Android activos.
- El widget de pantalla de inicio (balance/ingresos/egresos) ya está
  integrado en `android/app/src/main/` — no requiere configuración extra.
