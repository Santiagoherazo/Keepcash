-- ============================================================
-- KEEPCASH — Fix #03: RLS error al crear espacios
-- ============================================================
-- PROBLEMA:
--   Al insertar un espacio, el trigger trg_crear_admin_espacio
--   llama a crear_admin_al_crear_espacio() con SECURITY DEFINER.
--   Dentro de esa función, auth.uid() retorna NULL porque la
--   función corre como el owner de Postgres, fuera del contexto
--   del JWT del usuario. La policy "miembros_insert" evalúa
--   (user_id = auth.uid()) → (user_id = NULL) → FALSE, y Supabase
--   rechaza el INSERT con "row-level security policy for table espacios".
--   (El error aparece en "espacios" porque es la tabla raíz del INSERT
--   del cliente; el error real viene del INSERT en miembros_espacio
--   hecho por el trigger.)
--
-- SOLUCIÓN:
--   1. La función crear_admin_al_crear_espacio() no puede depender
--      de auth.uid(). Como ya usa SECURITY DEFINER, simplemente se
--      le otorga BYPASSRLS al rol "authenticator" o se usan
--      SET row_security = off para que la función propietaria pueda
--      insertar sin que le aplique el RLS.
--      La forma estándar en Supabase es que las funciones SECURITY
--      DEFINER corran como "postgres" (superuser), que sí bypasea RLS.
--      Si no es así en tu proyecto (puede haber sido creada como otro
--      rol), la solución más sencilla y portátil es:
--      → Agregar SET row_security = off al cuerpo de la función.
--
--   2. Además, la policy "miembros_insert" debe permitir que el propio
--      admin del espacio se inserte a sí mismo cuando acaba de crear
--      el espacio. Se agrega la condición alternativa:
--      EXISTS (SELECT 1 FROM espacios WHERE id = espacio_id AND admin_id = auth.uid())
--      Así, si auth.uid() está disponible (INSERT desde el cliente),
--      el usuario puede unirse. Si auth.uid() es NULL (trigger DEFINER),
--      la función bypasea RLS con SET row_security = off.
-- ============================================================

-- 1. Reemplazar la función del trigger con SET LOCAL row_security = off
CREATE OR REPLACE FUNCTION crear_admin_al_crear_espacio()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Desactivar RLS dentro de esta función (corre como owner = postgres / superuser)
  -- para que el INSERT en miembros_espacio no quede bloqueado por auth.uid()=NULL.
  SET LOCAL row_security = off;
  INSERT INTO miembros_espacio (espacio_id, user_id, rol)
  VALUES (NEW.id, NEW.admin_id, 'admin')
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

-- 2. Actualizar la policy miembros_insert para que también cubra el caso
--    de que el creador del espacio se inserte a sí mismo desde el cliente.
DROP POLICY IF EXISTS "miembros_insert" ON miembros_espacio;
CREATE POLICY "miembros_insert" ON miembros_espacio FOR INSERT WITH CHECK (
  -- El admin de un espacio puede agregar miembros
  es_admin_de_espacio(espacio_id, auth.uid())
  -- El propio usuario puede unirse (ej: aceptar invitación con código)
  OR user_id = auth.uid()
  -- El creador recién-creado puede insertarse como admin de su propio espacio
  OR EXISTS (
    SELECT 1 FROM espacios
    WHERE id = espacio_id AND admin_id = auth.uid()
  )
);

-- Verificación rápida (opcional, para confirmar en el SQL Editor)
-- SELECT policyname, cmd, qual, with_check
-- FROM pg_policies
-- WHERE tablename = 'miembros_espacio' AND policyname = 'miembros_insert';
