# 🚀 Guía de despliegue rápido

## Para subir a producción en Vercel (web)

**Paso 1 — Base de datos**
1. Crea un proyecto en [supabase.com](https://supabase.com)
2. Ve a **SQL Editor** → pega todo `supabase/01_setup_completo.sql` → **Run**
3. (Opcional) Corre `supabase/02_diagnostico.sql` para confirmar que todo quedó bien

**Paso 2 — Repo en GitHub**
```bash
git init
git add .
git commit -m "feat: keepcash v4"
git remote add origin https://github.com/TU_USUARIO/keepcash.git
git push -u origin main
```

**Paso 3 — Deploy en Vercel**
1. Ve a [vercel.com](https://vercel.com) → **New Project** → importa tu repo
2. En **Environment Variables** agrega:
   - `NEXT_PUBLIC_SUPABASE_URL` = URL de tu proyecto Supabase
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Publishable key de Supabase
   - `GEMINI_API_KEY` = tu key de Google AI Studio (opcional)
3. Click **Deploy** ✅

**Paso 4 — URL de callback**
En Supabase → **Authentication → URL Configuration**:
- Site URL: `https://TU-APP.vercel.app`
- Redirect URLs: `https://TU-APP.vercel.app/**`

---

## Para el APK Android

> La carpeta `android/` ya está versionada en este repo, con el widget de pantalla
> de inicio integrado (balance / ingresos / egresos). No es necesario correr
> `npx cap add android` de nuevo — solo sincronizar.

1. Confirma que `capacitor.config.ts` tiene tu URL de Vercel en `server.url`
2. Instala dependencias: `npm install`
3. Sincroniza: `npx cap sync android`
4. Abre Android Studio: `npm run cap:android`
5. En Android Studio: **Build → Generate Signed APK**

Ver `GUIA_APK.md` para más detalles sobre firma y publicación.

---

## Para la app iOS

> La carpeta `ios/` ya está versionada en este repo. No es necesario correr
> `npx cap add ios` de nuevo — solo sincronizar. Compilar y firmar para iOS
> **requiere una Mac** con Xcode instalado (es un requisito de Apple, no se
> puede hacer desde Windows/Linux).

1. Confirma que `capacitor.config.ts` tiene tu URL de Vercel en `server.url`
2. Instala dependencias: `npm install`
3. Sincroniza: `npx cap sync ios`
4. Instala los Pods (solo en Mac, primera vez o tras cambiar plugins):
   ```bash
   cd ios/App && pod install && cd ../..
   ```
5. Abre Xcode: `npm run cap:ios`
6. En Xcode: selecciona tu equipo de firma en **Signing & Capabilities** y
   **Product → Archive** para generar el `.ipa`

Ver `GUIA_IOS.md` para más detalles sobre firma con Apple Developer y publicación en TestFlight/App Store.

> 💡 Si no tienes Mac ni cuenta de Apple Developer todavía, el workflow de
> GitHub Actions (`.github/workflows/ios-build.yml`) compila automáticamente
> una build de validación sin firma en cada push, usando un runner macOS en
> la nube. Ver `CI_CD.md`.
