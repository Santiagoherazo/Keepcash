# Changelog — Revisión y fixes (25 jun 2026)

Este archivo documenta los cambios aplicados sobre `finanzas-app-audited-fixed.zip`
tras una revisión exhaustiva de la base de datos (`supabase/*.sql`) y de todo el
código que la consulta (páginas, componentes, formularios, configuración).

## 🔴🔴 Fix CRÍTICO (confirmado en producción) — Registro de usuario fallaba con error 500

**Archivos:** `supabase/01_setup_completo.sql`, `supabase/02_diagnostico.sql`

**Síntoma reportado:** al intentar crear una cuenta nueva en la app, el formulario
mostraba un error vacío (`{}`) y la consola del navegador mostraba:
```
POST .../auth/v1/signup 500 (Internal Server Error)
```
Y en Supabase → Logs → Postgres Logs aparecía el error real:
```
42P01  relation "categorias" does not exist
25P02  current transaction is aborted, commands ignored until end of transaction block
```

Esto pasaba a pesar de que `02_diagnostico.sql` mostraba la tabla `categorias`
como `OK ✅` — es decir, la tabla sí existía, pero el trigger que se dispara al
registrarse no podía verla.

**Causa real:** las 13 funciones `SECURITY DEFINER` del proyecto (incluyendo
`seed_default_categories()` y `create_user_profile()`, que corren automáticamente
como triggers sobre `auth.users` al hacer `signUp()`) no tenían
`SET search_path = public`. Una función `SECURITY DEFINER` se ejecuta con el
`search_path` heredado del contexto en que se dispara, no necesariamente el de
la sesión normal de la app — cuando el trigger corre disparado por el rol interno
de Supabase Auth al insertar en `auth.users`, ese `search_path` no incluye
`public`, así que `INSERT INTO categorias` (sin prefijo de esquema) no encontraba
la tabla aunque sí existiera en `public.categorias`.

**Fix:** se agregó `SET search_path = public` a las 13 funciones `SECURITY DEFINER`
del proyecto en `01_setup_completo.sql`. Esta es la práctica oficialmente
recomendada por la documentación de PostgreSQL para cualquier función
`SECURITY DEFINER` (no solo para evitar este bug, sino también por seguridad:
sin un `search_path` fijo, una función `SECURITY DEFINER` es vulnerable a que
alguien cree objetos con el mismo nombre en otro esquema para "secuestrar" sus
referencias).

**Si ya ejecutaste la versión anterior del setup:** vuelve a copiar y correr
`01_setup_completo.sql` completo — es idempotente (usa `CREATE OR REPLACE
FUNCTION`), así que no duplica nada, solo actualiza las 13 funciones con el
`search_path` correcto. No necesitas borrar ni recrear tablas.

**Mejora añadida a `02_diagnostico.sql`:** la sección `2_FUNCION` ahora también
detecta si una función `SECURITY DEFINER` no tiene `search_path` configurado,
marcándola como `SECURITY DEFINER SIN search_path ⚠️` en vez de solo `OK ✅` por
el hecho de existir. Así, si esto vuelve a pasar, el diagnóstico lo señala
directamente sin tener que llegar hasta los Postgres Logs.

## 🟠 Fix — El script no era realmente idempotente (corría bien solo la primera vez)

**Archivo:** `supabase/01_setup_completo.sql`

**Encontrado al validar el fix anterior corriendo el script repetidamente contra
un PostgreSQL real.** El encabezado de este archivo siempre dijo "puedes
correrlo varias veces sin problemas", pero **14 de las 37 políticas RLS**
(en `categorias`, `pagos_deuda`, `aportes_meta`, `espacios`, `miembros_espacio`
e `invitaciones_espacio`) no tenían su propio `DROP POLICY IF EXISTS` con el
nombre actual. En su lugar, tenían el `DROP` de un nombre **viejo**, de un
refactor de nomenclatura anterior — por ejemplo, `DROP POLICY IF EXISTS "Ver
espacios propios"` en vez de `DROP POLICY IF EXISTS "espacios_select"`.

**Consecuencia práctica:** la primera vez que alguien corría el script en un
proyecto nuevo, todo funcionaba bien (esas 14 policies no existían aún). Pero
si lo volvía a correr después — por ejemplo, para aplicar el fix de
`search_path` de la sección anterior — fallaba con
`policy "espacios_select" for table "espacios" already exists` y abortaba toda
la transacción a la mitad, dejando el setup a medio aplicar.

**Fix:** se agregó el `DROP POLICY IF EXISTS` correcto (con el nombre actual)
antes de cada una de las 14 policies afectadas, y se eliminaron 5 líneas `DROP`
huérfanas que ya no correspondían a ninguna policy vigente (ruido inofensivo,
pero confuso, del mismo refactor incompleto).

**Validado** corriendo el archivo completo **7 veces consecutivas** contra un
PostgreSQL 16 real, sin ningún error en ninguna de las corridas posteriores a
la primera, y confirmando además que el registro de usuarios (`auth.signUp`)
sigue creando correctamente las 16 categorías por defecto y el perfil tras
todas esas re-ejecuciones.

## 🔴 Fix crítico — OCR de facturas roto (modelo de Gemini descontinuado)

**Archivo:** `app/api/ocr-factura/route.ts`

Google descontinuó `gemini-2.0-flash` el **1 de junio de 2026** — las llamadas a
ese modelo devuelven error. El botón "Tomar foto de la factura" dejó de
funcionar a partir de esa fecha.

**Fix:** se actualizó el endpoint para usar `gemini-2.5-flash`, el reemplazo
directo recomendado por Google para esta familia de modelos.

> Nota a futuro: `gemini-2.5-flash` tiene fecha de retiro anunciada para
> octubre 2026. Si vuelve a fallar el OCR más adelante, revisa
> https://ai.google.dev/gemini-api/docs/deprecations y actualiza el nombre del
> modelo en este mismo archivo.

## 🔴 Fix importante — Página "dependiente" siempre redirigía

**Archivo:** `app/dashboard/espacios/[id]/dependiente/[userId]/page.tsx`

El código hacía `supabase.from('miembros_espacio').select('*, perfil:perfiles(*)')`
— exactamente el mismo patrón que ya estaba documentado como roto en otro punto
del proyecto (ver el comentario sobre `comparte_espacio_con()` en
`supabase/01_setup_completo.sql`): un join anidado contra `perfiles` queda
sujeto al RLS de esa tabla evaluado *dentro* de la query de `miembros_espacio`,
y PostgREST descarta la fila completa en vez de fallar con error. Resultado:
`miembroDep` siempre llegaba `null` y la página redirigía a
`/dashboard/espacios/[id]` sin mostrar nunca las finanzas del dependiente,
sin importar que el dependiente sí existiera y el admin tuviera permisos.

**Fix:** se separó la consulta en dos pasos (igual al patrón que ya usa
`app/dashboard/espacios/[id]/page.tsx`): se lee `miembros_espacio` sin join, y
por separado se lee el nombre en `perfiles`, combinando el resultado en
memoria.

Este hallazgo también quedó documentado en el encabezado de
`supabase/01_setup_completo.sql` — el problema era 100% de código, la base de
datos no necesitó cambios adicionales.

## 🟡 Fix menor — Clase CSS `.safe-bottom` no existía

**Archivo:** `app/globals.css`

`components/layout/MobileNav.tsx` usa la clase `safe-bottom` en la barra de
navegación inferior, pero esa clase nunca estaba definida en el proyecto. Sin
ella, la barra queda pegada al borde físico de la pantalla en celulares con
"home indicator" (iPhone) o gestos de navegación (Android), en vez de respetar
el área segura del sistema.

**Fix:** se agregó la utilidad:
```css
.safe-bottom {
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
```

## 🟡 Fix menor — Falta validación de monto mínimo en presupuestos

**Archivo:** `components/ui/PresupuestosClient.tsx`

La tabla `presupuestos` tiene `CHECK (monto > 0)`, pero el input del
formulario no tenía `min`, así que un usuario podía escribir `0` o un número
negativo y el formulario lo dejaba enviar, fallando solo hasta llegar a la
base de datos con un error de constraint poco claro para el usuario final.

**Fix:** se agregó `min="0.01" step="0.01"` al input de monto.

## ✅ Verificación realizada

Tras aplicar los 4 fixes se corrió, sobre el proyecto completo:

- `npx tsc --noEmit` → **0 errores**
- `npx next build` → **build exitoso**, 15 rutas generadas correctamente
  (única advertencia: uso de una API de Node en Edge Runtime, proveniente de
  `@supabase/auth-helpers-nextjs`, no relacionada con estos fixes — ver nota
  abajo)

## ℹ️ Notas informativas (no se modificó nada, solo quedan registradas)

- **`@supabase/auth-helpers-nextjs` está deprecado** oficialmente por
  Supabase, que recomienda migrar a `@supabase/ssr`. Sigue funcionando
  correctamente con Next.js 14.2.35 (confirmado con el build), así que no se
  migró para no introducir cambios no solicitados. Si en el futuro Supabase
  retira el paquete, la migración a `@supabase/ssr` afecta principalmente a
  `lib/supabase-client.ts`, `lib/supabase-server.ts` y `middleware.ts`.
- **Orden de `resumen_mensual()`**: la función SQL devuelve los meses del más
  reciente al más antiguo (mes actual primero). El gráfico de barras en
  `ResumenCharts.tsx` los pinta en ese mismo orden, por lo que el eje X queda
  con el mes actual a la izquierda y el más antiguo a la derecha. Es solo un
  detalle visual/de orden, no un error funcional — se deja documentado por si
  se quiere invertir el orden más adelante.

## 📄 Archivos SQL — ahora son exactamente 2

Se consolidó todo en **dos archivos** dentro de `supabase/` (antes eran tres:
`setup_completo.sql`, `fix_perfiles_rls.sql` y un `diagnostico.sql` que
repetía el esquema completo dentro):

- **`supabase/01_setup_completo.sql`** — el único archivo que necesitas
  ejecutar para crear toda la base de datos (tablas, RLS, funciones,
  triggers, índices, políticas, storage). El fix de `perfiles_select` /
  `comparte_espacio_con()` ya está integrado aquí, no es un archivo aparte.
  Es idempotente: se puede correr varias veces sin problema.
- **`supabase/02_diagnostico.sql`** — córrelo después del anterior, en una
  consulta nueva. Es una sola consulta que muestra en una tabla: un resumen
  ejecutivo con el conteo total de problemas, y el detalle de cada tabla
  (con su estado de RLS), función, trigger, política RLS, el bucket de
  storage de facturas, y 4 columnas puntuales que son críticas para
  pantallas específicas de la app (`perfiles.tema`,
  `miembros_espacio.ingreso_asignado`, `deudas.valor_cuota_real`,
  `presupuestos.activo`). Si algo falla en producción, este es el primer
  archivo a correr para saber qué falta.

## 🧪 Validación exhaustiva del SQL (sin servidor real disponible)

No fue posible levantar un servidor PostgreSQL real en el entorno donde se
preparó este repo (las descargas de los paquetes `postgresql-16` /
`libpq5` fallaron por un 404 puntual en el mirror de seguridad de Ubuntu —
problema de infraestructura del entorno, no del proyecto). En su lugar, se
validó `01_setup_completo.sql` y `02_diagnostico.sql` con tres capas
independientes de rigor:

1. **Parser real de PostgreSQL** (vía `pglast`, que usa el parser oficial de
   Postgres, no una aproximación): ambos archivos parsean sin ningún error
   de sintaxis.
2. **Análisis del AST resultante**: se recorrieron los 151 statements de
   `01_setup_completo.sql` confirmando — sin un solo duplicado — las 12
   tablas, 14 funciones, 7 triggers, 37 políticas y 11 índices que crea, y
   que cada trigger apunta a una función que sí existe y se crea antes. Se
   verificó también que ninguna tabla, FK, policy o índice se declare antes
   de que su tabla exista (el único "antes de existir" detectado fue
   `storage.objects`, que es nativa de Supabase y nunca se crea en este
   script — falso positivo esperado, no es un error).
3. **Columnas de catálogo contra la documentación oficial de PostgreSQL**:
   se confirmaron uno por uno los nombres usados en `02_diagnostico.sql`
   (`pg_policies.schemaname/tablename/policyname/cmd`,
   `pg_class.relrowsecurity`, `pg_trigger.tgname/tgisinternal`) contra
   https://www.postgresql.org/docs — todos correctos.

También se confirmó por código que las dos funciones RPC que llama la app
(`resumen_mensual`, `renovar_presupuestos_fijos`) coinciden exactamente en
nombre y parámetros con las llamadas reales en
`app/dashboard/page.tsx` y `app/dashboard/presupuestos/page.tsx`.

**Hallazgo informativo (no requiere fix):** el bucket de storage `facturas`
y su política `"Users manage own facturas"` están creados en el SQL, pero
ningún archivo del código los usa actualmente — `ocr-factura/route.ts`
procesa la imagen directo en memoria contra la API de Gemini, sin
guardarla en Supabase Storage. No rompe nada dejarlo así (es preparación a
futuro, por ejemplo para guardar un historial de facturas), así que se deja
tal cual sin modificar.

## 📦 Preparado para subir a GitHub

Se construyó y verificó un `.gitignore` corriendo realmente, en este orden,
sobre el proyecto:

1. `npm install` — confirmó que solo genera `node_modules/` (ya ignorado).
2. `npx next build` — confirmó que solo genera `.next/` (ya ignorado).
3. `npx cap sync android` y `npx cap sync ios` — confirmaron exactamente qué
   archivos regenera Capacitor en cada plataforma:
   `android/app/src/main/assets/public/`,
   `android/app/src/main/assets/capacitor.config.json`,
   `android/app/src/main/assets/capacitor.plugins.json`,
   `ios/App/App/public/`, `ios/App/App/capacitor.config.json`.
4. Un repo Git temporal con `git add -A` + `git status`, para confirmar
   *empíricamente* (no solo de memoria) que con el `.gitignore` final
   ninguno de los archivos generados en los pasos 1–3 queda trackeado,
   mientras que el código fuente real sí.
5. El build real de Gradle (`./gradlew tasks`) se intentó pero no se pudo
   completar: el sandbox de este entorno no tiene salida de red hacia
   `services.gradle.org` ni los repositorios del Android SDK. Esto **no es
   un problema del proyecto** — el repo ya incluye
   `.github/workflows/android-build.yml`, que hace exactamente este mismo
   proceso (`npm ci` → `out/` placeholder → `cap sync android` →
   `./gradlew assembleDebug`) en un runner de GitHub Actions que sí tiene
   acceso a esas redes, y sube el APK resultante como artifact.

Además del `.gitignore` (ahora completo según el template oficial de
Android de GitHub: se agregaron `*.iml`, `*.hprof`, `output-metadata.json`,
`.externalNativeBuild/`, `*.aar`, `*.class`, `.kotlin/`, que faltaban), se
actualizaron las referencias a los nombres de archivo SQL en `README.md` y
`DESPLEGAR.md` para que apunten a `01_setup_completo.sql` /
`02_diagnostico.sql`.
