-- ============================================================
-- KEEPCASH — Diagnóstico de base de datos v2
-- ============================================================
-- Ejecuta esto DESPUÉS de correr 01_setup_completo.sql (v6+), en una
-- consulta nueva del SQL Editor de Supabase.
-- Incluye verificación del Fix #03 (RLS al crear espacios):
--   • Que crear_admin_al_crear_espacio() tenga SET row_security = off
--   • Que la policy miembros_insert cubra el caso EXISTS(espacios.admin_id)
--
-- Te muestra, en una sola tabla, qué quedó realmente creado:
-- tablas (y si tienen RLS activo), funciones, triggers, políticas
-- RLS, el bucket de storage de facturas, y un resumen ejecutivo al
-- final con el conteo total de cosas que faltan.
--
-- Busca cualquier fila con "FALTA ❌" o "EXISTE PERO SIN RLS ⚠️" --
-- esa es la pista de qué corregir. Si todo dice "OK ✅" y el resumen
-- ejecutivo dice 0 problemas, la base de datos está completa y el
-- problema (si la app sigue sin funcionar) está en otro lado:
-- variables de entorno (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY),
-- la GEMINI_API_KEY para el OCR de facturas, o el deploy en sí.
-- ============================================================

WITH
tablas_esperadas(nombre) AS (
  VALUES
    ('cuentas'), ('categorias'), ('transacciones'), ('deudas'),
    ('pagos_deuda'), ('metas_ahorro'), ('aportes_meta'), ('perfiles'),
    ('espacios'), ('miembros_espacio'), ('invitaciones_espacio'),
    ('presupuestos')
),
tablas_reales AS (
  SELECT c.relname AS nombre,
         c.relrowsecurity AS rls_habilitado
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'
),
reporte_tablas AS (
  SELECT
    '1_TABLA'                                  AS seccion,
    te.nombre                                  AS objeto,
    CASE WHEN tr.nombre IS NULL THEN 'FALTA ❌'
         WHEN tr.rls_habilitado IS NOT TRUE THEN 'EXISTE PERO SIN RLS ⚠️'
         ELSE 'OK ✅' END                       AS estado,
    COALESCE((SELECT count(*)::text FROM information_schema.columns
              WHERE table_schema='public' AND table_name=te.nombre), '0') AS detalle
  FROM tablas_esperadas te
  LEFT JOIN tablas_reales tr ON tr.nombre = te.nombre
),
funciones_esperadas(nombre) AS (
  VALUES
    ('es_admin_de_espacio'), ('pertenece_a_espacio'), ('es_admin_de_dependiente'),
    ('comparte_espacio_con'), ('seed_default_categories'), ('create_user_profile'),
    ('update_cuenta_saldo'), ('apply_pago_deuda'), ('revert_pago_deuda'),
    ('apply_aporte_meta'), ('crear_admin_al_crear_espacio'), ('resumen_mensual'),
    ('calcular_cuota_teorica'), ('renovar_presupuestos_fijos')
),
reporte_funciones AS (
  SELECT
    '2_FUNCION' AS seccion,
    fe.nombre   AS objeto,
    CASE
      WHEN p.proname IS NULL THEN 'FALTA ❌'
      WHEN p.prosecdef AND NOT EXISTS (
             SELECT 1 FROM unnest(COALESCE(p.proconfig, '{}'::text[])) cfg
             WHERE cfg LIKE 'search_path=%'
           ) THEN 'SECURITY DEFINER SIN search_path ⚠️'
      ELSE 'OK ✅'
    END AS estado,
    COALESCE(pg_get_function_identity_arguments(p.oid), '') AS detalle
  FROM funciones_esperadas fe
  LEFT JOIN pg_proc p ON p.proname = fe.nombre
    AND p.pronamespace = 'public'::regnamespace
),
triggers_esperados(nombre, tabla) AS (
  VALUES
    ('on_auth_user_created', 'users'),
    ('on_auth_user_profile', 'users'),
    ('trg_update_saldo', 'transacciones'),
    ('trg_pago_deuda', 'pagos_deuda'),
    ('trg_revert_pago', 'pagos_deuda'),
    ('trg_aporte_meta', 'aportes_meta'),
    ('trg_crear_admin_espacio', 'espacios')
),
reporte_triggers AS (
  SELECT
    '3_TRIGGER' AS seccion,
    te.nombre   AS objeto,
    CASE WHEN t.tgname IS NULL THEN 'FALTA ❌' ELSE 'OK ✅' END AS estado,
    te.tabla    AS detalle
  FROM triggers_esperados te
  LEFT JOIN pg_trigger t ON t.tgname = te.nombre AND NOT t.tgisinternal
),
policies_esperadas(nombre, tabla) AS (
  VALUES
    ('perfiles_select','perfiles'), ('perfiles_update','perfiles'),
    ('categorias_all','categorias'),
    ('cuentas_select','cuentas'), ('cuentas_insert','cuentas'), ('cuentas_update','cuentas'), ('cuentas_delete','cuentas'),
    ('transacciones_select','transacciones'), ('transacciones_insert','transacciones'), ('transacciones_update','transacciones'), ('transacciones_delete','transacciones'),
    ('deudas_select','deudas'), ('deudas_insert','deudas'), ('deudas_update','deudas'), ('deudas_delete','deudas'),
    ('pagos_all','pagos_deuda'),
    ('metas_select','metas_ahorro'), ('metas_insert','metas_ahorro'), ('metas_update','metas_ahorro'), ('metas_delete','metas_ahorro'),
    ('aportes_all','aportes_meta'),
    ('espacios_select','espacios'), ('espacios_insert','espacios'), ('espacios_update','espacios'), ('espacios_delete','espacios'),
    ('miembros_select','miembros_espacio'), ('miembros_insert','miembros_espacio'), ('miembros_update','miembros_espacio'), ('miembros_delete','miembros_espacio'),
    ('invitaciones_select_codigo','invitaciones_espacio'), ('invitaciones_insert','invitaciones_espacio'), ('invitaciones_update','invitaciones_espacio'),
    ('presupuestos_select','presupuestos'), ('presupuestos_insert','presupuestos'), ('presupuestos_update','presupuestos'), ('presupuestos_delete','presupuestos')
),
reporte_policies AS (
  SELECT
    '4_POLICY' AS seccion,
    pe.tabla || ' / ' || pe.nombre AS objeto,
    CASE WHEN pol.policyname IS NULL THEN 'FALTA ❌' ELSE 'OK ✅' END AS estado,
    COALESCE(pol.cmd, '') AS detalle
  FROM policies_esperadas pe
  LEFT JOIN pg_policies pol ON pol.tablename = pe.tabla AND pol.policyname = pe.nombre AND pol.schemaname = 'public'
),
reporte_storage AS (
  SELECT
    '5_STORAGE' AS seccion,
    'bucket: facturas' AS objeto,
    CASE WHEN EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'facturas') THEN 'OK ✅' ELSE 'FALTA ❌' END AS estado,
    '' AS detalle
),
reporte_conteo_filas AS (
  SELECT
    '6_DATOS' AS seccion,
    'filas en perfiles' AS objeto,
    'INFO' AS estado,
    (SELECT count(*)::text FROM perfiles) AS detalle
),
-- Verificación específica del Fix #04: GRANT y policy espacios_insert/select
reporte_fix04 AS (
  SELECT
    '9_FIX04' AS seccion,
    'authenticated tiene GRANT INSERT en espacios' AS objeto,
    CASE
      WHEN has_table_privilege('authenticated', 'public.espacios', 'INSERT')
      THEN 'OK ✅'
      ELSE 'FALTA FIX #04 ❌ — falta GRANT INSERT ON espacios TO authenticated'
    END AS estado,
    'Permiso explícito para que el rol authenticated inserte espacios' AS detalle
  UNION ALL
  SELECT
    '9_FIX04',
    'policy espacios_insert tiene TO authenticated',
    CASE
      WHEN EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'espacios'
          AND policyname = 'espacios_insert'
          AND roles::text ILIKE '%authenticated%'
      ) THEN 'OK ✅'
      ELSE 'FALTA FIX #04 ❌ — policy sin TO authenticated'
    END,
    'Policy de insert de espacios debe tener rol authenticated explícito'
  UNION ALL
  SELECT
    '9_FIX04',
    'policy espacios_select cubre post-insert (OR admin_id)',
    CASE
      WHEN EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'espacios'
          AND policyname = 'espacios_select'
          AND qual ILIKE '%admin_id%'
      ) THEN 'OK ✅'
      ELSE 'FALTA FIX #04 ❌ — espacios_select no cubre .select() post-insert'
    END,
    'Permite leer el espacio recién creado en el .select().single() del cliente'
),
-- Verificación específica del Fix #03: función crear_admin_al_crear_espacio
-- debe tener SET row_security = off en su cuerpo, y la policy miembros_insert
-- debe incluir la cláusula EXISTS sobre espacios.admin_id.
reporte_fix03 AS (
  SELECT
    '8_FIX03' AS seccion,
    'crear_admin_al_crear_espacio tiene row_security=off' AS objeto,
    CASE
      WHEN EXISTS (
        SELECT 1 FROM pg_proc p
        WHERE p.proname = 'crear_admin_al_crear_espacio'
          AND p.pronamespace = 'public'::regnamespace
          AND pg_get_functiondef(p.oid) ILIKE '%row_security%off%'
      ) THEN 'OK ✅'
      ELSE 'FALTA FIX #03 ❌ — corre 03_fix_rls_espacios.sql o el 01 v6'
    END AS estado,
    'Trigger que inserta al admin al crear un espacio' AS detalle
  UNION ALL
  SELECT
    '8_FIX03',
    'policy miembros_insert cubre EXISTS(espacios.admin_id)',
    CASE
      WHEN EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'miembros_espacio'
          AND policyname = 'miembros_insert'
          AND with_check ILIKE '%admin_id%'
      ) THEN 'OK ✅'
      ELSE 'FALTA FIX #03 ❌ — policy miembros_insert desactualizada'
    END,
    'Permite al creador de un espacio insertarse como admin'
),
-- Columnas críticas puntuales: si alguna de estas falta, una pantalla
-- específica de la app se rompe aunque la tabla "exista".
columnas_criticas_esperadas(tabla, columna, por_que) AS (
  VALUES
    ('perfiles', 'tema', 'usada en app/dashboard/layout.tsx para cargar el tema claro/oscuro al entrar al dashboard'),
    ('miembros_espacio', 'ingreso_asignado', 'usada en la edición de "mesada" de un dependiente'),
    ('deudas', 'valor_cuota_real', 'usada para comparar la cuota calculada vs la cuota real del banco'),
    ('presupuestos', 'activo', 'usada para "eliminar" presupuestos sin borrar el historial')
),
reporte_columnas_criticas AS (
  SELECT
    '7_COLUMNA' AS seccion,
    cce.tabla || '.' || cce.columna AS objeto,
    CASE WHEN col.column_name IS NULL THEN 'FALTA ❌' ELSE 'OK ✅' END AS estado,
    cce.por_que AS detalle
  FROM columnas_criticas_esperadas cce
  LEFT JOIN information_schema.columns col
    ON col.table_schema = 'public' AND col.table_name = cce.tabla AND col.column_name = cce.columna
),
reporte_completo AS (
  SELECT seccion, objeto, estado, detalle FROM reporte_tablas
  UNION ALL
  SELECT seccion, objeto, estado, detalle FROM reporte_funciones
  UNION ALL
  SELECT seccion, objeto, estado, detalle FROM reporte_triggers
  UNION ALL
  SELECT seccion, objeto, estado, detalle FROM reporte_policies
  UNION ALL
  SELECT seccion, objeto, estado, detalle FROM reporte_storage
  UNION ALL
  SELECT seccion, objeto, estado, detalle FROM reporte_columnas_criticas
  UNION ALL
  SELECT seccion, objeto, estado, detalle FROM reporte_fix03
  UNION ALL
  SELECT seccion, objeto, estado, detalle FROM reporte_fix04
),
reporte_resumen AS (
  SELECT
    '0_RESUMEN' AS seccion,
    'Total de problemas encontrados (FALTA / SIN RLS / SIN search_path)' AS objeto,
    CASE WHEN count(*) = 0 THEN 'OK ✅ — nada falta' ELSE count(*)::text || ' problema(s) ❌' END AS estado,
    'Revisa las filas con FALTA, SIN RLS o SIN search_path en las secciones 1, 2, 3, 4, 5 o 7' AS detalle
  FROM reporte_completo
  WHERE estado LIKE 'FALTA%' OR estado LIKE 'EXISTE PERO SIN RLS%' OR estado LIKE 'SECURITY DEFINER SIN search_path%' OR estado LIKE 'FALTA FIX%'
)
SELECT seccion, objeto, estado, detalle FROM reporte_resumen
UNION ALL
SELECT seccion, objeto, estado, detalle FROM reporte_completo
UNION ALL
SELECT seccion, objeto, estado, detalle FROM reporte_conteo_filas
UNION ALL
SELECT seccion, objeto, estado, detalle FROM reporte_fix03
UNION ALL
SELECT seccion, objeto, estado, detalle FROM reporte_fix04
ORDER BY seccion, objeto;
