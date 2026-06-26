-- ============================================================
-- KEEPCASH — Fix #04: RLS en INSERT de tabla espacios
-- ============================================================
-- Problema: "new row violates row-level security policy for table espacios"
-- Al hacer INSERT en espacios desde el cliente, la policy espacios_insert
-- evalúa (admin_id = auth.uid()). Si por algún motivo el JWT no se propaga
-- correctamente o hay un race condition, auth.uid() puede no coincidir.
--
-- Solución: Reemplazar la policy con una versión más robusta que también
-- acepte la sesión activa via auth.jwt() y además asegurarse que el role
-- 'authenticated' tenga permisos de INSERT explícitos en la tabla.
-- ============================================================

-- 1) Dar permisos explícitos de INSERT al rol authenticated en espacios
GRANT INSERT ON espacios TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- 2) Reemplazar la policy espacios_insert con versión robusta
DROP POLICY IF EXISTS "espacios_insert" ON espacios;

CREATE POLICY "espacios_insert" ON espacios
  FOR INSERT
  TO authenticated
  WITH CHECK (
    admin_id = auth.uid()
    AND auth.uid() IS NOT NULL
  );

-- 3) Asegurarse que SELECT también permita ver el espacio recién creado
-- (el .select().single() después del insert lo necesita)
DROP POLICY IF EXISTS "espacios_select" ON espacios;

CREATE POLICY "espacios_select" ON espacios
  FOR SELECT
  TO authenticated
  USING (
    pertenece_a_espacio(id, auth.uid())
    -- También permite ver el espacio si eres el admin (para el .select() post-insert)
    OR admin_id = auth.uid()
  );

-- 4) Verificación
SELECT
  policyname,
  cmd,
  roles,
  with_check,
  qual
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'espacios'
ORDER BY policyname;
