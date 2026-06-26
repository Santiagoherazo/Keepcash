-- ============================================================
-- KEEPCASH — Fix #05: Habilitar Realtime en todas las tablas
-- ============================================================
-- Supabase requiere que las tablas estén en la publicación
-- "supabase_realtime" para que los canales de Realtime reciban
-- eventos de INSERT / UPDATE / DELETE.
--
-- Ejecuta esto UNA VEZ en el SQL Editor de Supabase después de
-- correr 01_setup_completo.sql.
-- ============================================================

-- Habilitar replicación lógica en cada tabla que usa el cliente
ALTER PUBLICATION supabase_realtime ADD TABLE transacciones;
ALTER PUBLICATION supabase_realtime ADD TABLE cuentas;
ALTER PUBLICATION supabase_realtime ADD TABLE deudas;
ALTER PUBLICATION supabase_realtime ADD TABLE metas_ahorro;
ALTER PUBLICATION supabase_realtime ADD TABLE aportes_meta;
ALTER PUBLICATION supabase_realtime ADD TABLE pagos_deuda;
ALTER PUBLICATION supabase_realtime ADD TABLE presupuestos;
ALTER PUBLICATION supabase_realtime ADD TABLE espacios;
ALTER PUBLICATION supabase_realtime ADD TABLE miembros_espacio;
ALTER PUBLICATION supabase_realtime ADD TABLE invitaciones_espacio;
ALTER PUBLICATION supabase_realtime ADD TABLE perfiles;

-- Verificación: muestra las tablas en la publicación
SELECT schemaname, tablename
FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
ORDER BY tablename;
