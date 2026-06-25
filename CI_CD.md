# ⚙️ CI/CD — GitHub Actions

Este proyecto usa GitHub Actions para automatizar verificaciones y builds en
cada `push`/`pull_request` a `main`. Esta guía explica qué hace cada
workflow, cuándo corre, y qué hacer si algo falla.

Todos los archivos viven en `.github/workflows/` y `.github/dependabot.yml`.
No requieren ninguna acción manual para empezar a correr — apenas estos
archivos existen en el repo, GitHub los detecta y ejecuta automáticamente
según sus triggers.

---

## Resumen

| Workflow | Archivo | Cuándo corre | Runner | Qué produce |
|---|---|---|---|---|
| CI | `ci.yml` | push/PR a `main` | Linux | ✅/❌ lint + types + build |
| Build Android | `android-build.yml` | push/PR a `main`, manual | Linux | `.apk` debug sin firmar |
| Build iOS | `ios-build.yml` | push/PR a `main`, manual | **macOS** | Build de simulador sin firmar |
| CodeQL | `codeql.yml` | push/PR, lunes 9am UTC | Linux | Alertas de seguridad |
| Dependabot | `dependabot.yml` | lunes (automático) | — | PRs de dependencias |

Puedes ver el estado de cualquier corrida en la pestaña **Actions** del repo
en GitHub.

---

## 1. CI (`ci.yml`)

El workflow más importante — corre en cada cambio y verifica que el código
no tenga errores antes de llegar a producción:

1. Instala dependencias (`npm ci`)
2. **Lint**: `next lint` (reglas de ESLint del proyecto)
3. **Type-check**: `tsc --noEmit` (verifica tipos de TypeScript sin generar archivos)
4. **Build**: `next build` (el mismo build que usa Vercel en producción)

Usa variables de entorno **ficticias** (`placeholder`) solo para que el
build no falle por variables undefined — no se conecta a tu Supabase real ni
usa datos sensibles.

**Si falla:** revisa el log del paso específico (lint, type-check o build)
en la pestaña Actions. Generalmente es un error de TypeScript o ESLint que
también verías corriendo `npm run lint` o `npx tsc --noEmit` localmente.

---

## 2. Build Android (`android-build.yml`)

Compila un **APK debug sin firmar** en cada push, solo para validar que el
proyecto Android compila correctamente — no es el APK que publicarías en
Google Play (para eso ver `GUIA_APK.md`).

Pasos clave:
1. Configura JDK 17 (lo que requiere Gradle con Capacitor 6)
2. Crea una carpeta `out/` con un placeholder — la app real carga el
   contenido desde tu URL de Vercel (`server.url` en `capacitor.config.ts`),
   así que no se necesita un `next build` completo aquí, solo que la carpeta
   exista para que `cap sync` no falle
3. `npx cap sync android` — copia config y plugins al proyecto nativo
4. `./gradlew assembleDebug` — compila el APK
5. Sube el `.apk` resultante como **artifact** descargable (dura 14 días)

**Para descargar el APK:** entra al run en la pestaña Actions → sección
**Artifacts** al final de la página → `keepcash-debug-apk`.

**Si falla:** lo más común es un error de Gradle por versión de plugin
incompatible. Revisa el log del paso "Compilar APK debug".

---

## 3. Build iOS (`ios-build.yml`)

Compila la app para el **simulador de iOS sin firmar**, como validación de
que el proyecto compila — no genera un `.ipa` para distribuir (para eso ver
`GUIA_IOS.md`, que requiere Mac propia y cuenta Apple Developer).

⚠️ **Corre en un runner macOS**, que consume minutos de Actions a una tarifa
~10 veces más cara que Linux. Si tu plan de GitHub tiene minutos limitados,
considera cambiar los triggers de este workflow a solo manual
(`workflow_dispatch`) quitando `push`/`pull_request` — pídeme ayuda si
quieres hacer ese ajuste.

Pasos clave:
1. `npx cap sync ios` — la carpeta `ios/` ya está versionada en el repo (no
   se regenera en cada run)
2. `pod install` — instala las dependencias nativas de CocoaPods
3. `xcodebuild` con `CODE_SIGNING_ALLOWED=NO` — compila sin necesidad de
   certificados de Apple
4. Sube el build como artifact (14 días)

**Si falla:** generalmente es por versión de Xcode/CocoaPods del runner. El
log de `xcodebuild` suele indicar la causa exacta.

---

## 4. CodeQL (`codeql.yml`)

Análisis estático de seguridad de GitHub para JavaScript/TypeScript. Corre
en cada push/PR y también semanalmente (lunes), por si aparecen nuevas
reglas de detección que apliquen a código ya existente.

**Para ver las alertas:** pestaña **Security → Code scanning** del repo.

**Posible paso manual:** en algunos repos, GitHub pide habilitar
explícitamente "Code scanning" en `Settings → Code security and analysis`
antes de que las alertas aparezcan. Si el workflow corre sin pedirlo, no
necesitas hacer nada.

---

## 5. Dependabot (`dependabot.yml`)

No es un workflow que "corre" — es una configuración que GitHub lee
directamente y usa para abrir **Pull Requests automáticos** cada lunes
cuando detecta dependencias desactualizadas o con vulnerabilidades
conocidas.

Cubre dos ecosistemas:
- **npm**: todas las dependencias del proyecto. Los paquetes `@capacitor/*`
  se agrupan en un solo PR (en vez de uno por paquete) para no saturar de
  PRs separados.
- **github-actions**: mantiene actualizadas las versiones de
  `actions/checkout`, `actions/setup-node`, etc. usadas en los workflows.

**Qué hacer con los PRs que abre:** revisar el changelog del paquete
(Dependabot suele incluir un resumen), correr el CI sobre ese PR (corre
automáticamente) y mergear si todo pasa. Para librerías grandes como Next.js
o Capacitor, vale la pena probar localmente antes de mergear.

---

## Secrets necesarios

Ninguno de estos workflows requiere configurar secrets en GitHub para
funcionar — todos compilan en modo "debug"/sin firma. Los secrets entran en
juego solo si más adelante automatizas:

- **Firma de release Android** → ver sección 6 de `GUIA_APK.md`
- **Firma y subida a TestFlight (iOS)** → ver sección 6 de `GUIA_IOS.md`
- **Deploy a Vercel desde Actions** (no configurado — Vercel ya despliega
  automáticamente vía su integración nativa con GitHub si conectaste el
  repo allí; un workflow aparte solo aporta si quieres mover ese control a
  Actions)

---

## Ajustar qué dispara cada workflow

Todos los workflows corren en push/PR a `main` por defecto. Si quieres que
alguno corra solo manualmente (por ejemplo, para ahorrar minutos de macOS en
`ios-build.yml`), edita el bloque `on:` del archivo correspondiente y quita
`push`/`pull_request`, dejando solo:

```yaml
on:
  workflow_dispatch: {}
```

Esto lo deja disponible para correr a mano desde la pestaña Actions → workflow
→ **Run workflow**, sin que se dispare automáticamente en cada cambio.
