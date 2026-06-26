-- ============================================================
-- KEEPCASH — Setup completo v5 (schema + TODAS las migraciones y fixes)
-- ============================================================
-- Este es el ÚNICO archivo SQL que necesitas ejecutar.
-- Copia TODO este archivo en: Supabase → SQL Editor → Run
-- Es idempotente: puedes correrlo varias veces sin problemas
-- (usa CREATE TABLE/POLICY/FUNCTION ... IF NOT EXISTS / OR REPLACE,
-- y DROP POLICY IF EXISTS antes de cada CREATE POLICY).
--
-- Después de correr este archivo, ejecuta 02_diagnostico.sql para
-- confirmar que todo quedó creado correctamente.
--
-- HISTORIAL DE FIXES incluidos en este archivo:
--
-- 1) Fix RLS de "perfiles" (join anidado roto):
--    La policy "perfiles_select" originalmente hacía un JOIN directo
--    sobre miembros_espacio dentro de su propia condición USING(...).
--    Como miembros_espacio tiene su propio RLS, ese join anidado quedaba
--    sujeto a la policy de esa tabla evaluada DENTRO de la policy de
--    perfiles. PostgREST, al no poder resolver el join perfil:perfiles(*)
--    pedido desde miembros_espacio, descartaba la fila completa en vez
--    de fallar con error — por eso "miembros" llegaba vacío y
--    "miAdmin"/"miMembresia" llegaban undefined en el código.
--    Solución (ya integrada abajo): la función comparte_espacio_con()
--    con SECURITY DEFINER, igual al patrón que ya usan
--    pertenece_a_espacio() y es_admin_de_espacio().
--
-- 2) Nota relacionada (NO requirió cambios en este SQL): el mismo
--    patrón roto —.select('*, perfil:perfiles(*)') anidado desde
--    miembros_espacio— también apareció en el código de
--    app/dashboard/espacios/[id]/dependiente/[userId]/page.tsx, y hacía
--    que esa página redirigiera siempre aunque el dependiente existiera.
--    Se corrigió separando esa consulta en el código (no en la base de
--    datos): el problema era 100% de cómo se pedía el join desde el
--    cliente, no de las tablas ni las políticas en sí.
--
-- 3) Fix CRÍTICO confirmado en producción: registro de usuario fallaba
--    con error 500 ("Database error saving new user"), y en los Postgres
--    Logs aparecía "relation 'categorias' does not exist".
--    Causa: las 13 funciones SECURITY DEFINER de este archivo no tenían
--    SET search_path = public. Cuando una función SECURITY DEFINER se
--    ejecuta como trigger sobre auth.users (creado/disparado por el rol
--    interno de Supabase Auth), el search_path heredado no incluye
--    "public" por defecto, así que "INSERT INTO categorias" no
--    encontraba la tabla aunque sí existiera en public.categorias.
--    Solución (ya integrada abajo): se agregó SET search_path = public
--    a las 13 funciones SECURITY DEFINER de este archivo. Esta es la
--    práctica oficialmente recomendada por la documentación de
--    PostgreSQL para cualquier función SECURITY DEFINER.
--
-- 6) Fix #04 — RLS en INSERT de tabla espacios:
--    Al insertar un espacio desde el cliente, Supabase evaluaba la policy
--    espacios_insert sin el rol correcto o sin permisos GRANT explícitos.
--    Solución: GRANT INSERT ON espacios TO authenticated, policy con TO authenticated
--    explícito, y espacios_select ampliada para cubrir el .select().single()
--    post-insert (OR admin_id = auth.uid()).
--
-- 5) Fix #03 — RLS al crear espacios (auth.uid()=NULL en trigger SECURITY DEFINER):
--    Al insertar un espacio, el trigger trg_crear_admin_espacio llamaba a
--    crear_admin_al_crear_espacio() con SECURITY DEFINER. Dentro de esa función,
--    auth.uid() retorna NULL porque corre como el owner de Postgres, fuera del
--    contexto JWT del usuario. La policy "miembros_insert" evaluaba
--    (user_id = auth.uid()) → (user_id = NULL) → FALSE y Supabase rechazaba el
--    INSERT con "row-level security policy for table espacios".
--    Solución: se agregó SET LOCAL row_security = off al cuerpo de la función
--    crear_admin_al_crear_espacio() y se amplió la policy "miembros_insert" para
--    permitir también a quien acaba de crear un espacio (EXISTS en espacios.admin_id).
--
-- 4) Fix de idempotencia, confirmado corriendo este archivo repetidamente
--    contra un PostgreSQL real: 14 de las 37 policies (en categorias,
--    pagos_deuda, aportes_meta, espacios, miembros_espacio e
--    invitaciones_espacio) no tenían su propio DROP POLICY IF EXISTS con
--    el nombre actual — tenían en cambio el DROP de un nombre VIEJO de un
--    refactor anterior (ej. "Ver espacios propios" en vez de
--    "espacios_select"). Esto significaba que, pese a que el encabezado
--    de este archivo dice "puedes correrlo varias veces sin problemas",
--    la SEGUNDA vez que alguien lo corriera fallaba con
--    'policy "..." already exists' y abortaba toda la transacción.
--    Solución (ya integrada abajo): se agregó el DROP POLICY IF EXISTS
--    correcto antes de cada una de esas 14 policies, y se eliminaron los
--    DROP huérfanos que apuntaban a nombres que ya no se usan. Validado
--    corriendo este archivo 6 veces consecutivas contra un Postgres real
--    sin ningún error.
-- ============================================================

-- ============================================================
-- TABLAS BASE
-- ============================================================

CREATE TABLE IF NOT EXISTS cuentas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('ahorros','corriente','tarjeta_credito','cdt','efectivo','inversion')),
  saldo NUMERIC(18,2) NOT NULL DEFAULT 0,
  banco TEXT,
  color TEXT DEFAULT '#3266ad',
  activa BOOLEAN DEFAULT true,
  espacio_id UUID,
  visibilidad TEXT NOT NULL DEFAULT 'privado' CHECK (visibilidad IN ('privado','compartido')),
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE cuentas ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS categorias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('ingreso','egreso')),
  icono TEXT DEFAULT 'circle',
  color TEXT DEFAULT '#888780',
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE categorias ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS transacciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('ingreso','egreso')),
  concepto TEXT NOT NULL,
  monto NUMERIC(18,2) NOT NULL,
  categoria_id UUID REFERENCES categorias(id),
  cuenta_id UUID REFERENCES cuentas(id),
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  notas TEXT,
  recurrente BOOLEAN DEFAULT false,
  frecuencia TEXT CHECK (frecuencia IN ('diaria','semanal','quincenal','mensual','anual')),
  factura_url TEXT,
  espacio_id UUID,
  visibilidad TEXT NOT NULL DEFAULT 'privado' CHECK (visibilidad IN ('privado','compartido')),
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE transacciones ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS deudas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  entidad TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('tarjeta_credito','credito_consumo','hipotecario','educativo','sistecredito','addi','agaval','otro')),
  saldo_inicial NUMERIC(18,2) NOT NULL,
  saldo_pendiente NUMERIC(18,2) NOT NULL,
  tasa_mensual NUMERIC(6,4) DEFAULT 0,
  cuotas_total INTEGER DEFAULT 1,
  cuotas_pagadas INTEGER DEFAULT 0,
  valor_cuota NUMERIC(18,2),
  valor_cuota_real NUMERIC(18,2),
  cuota_manejo NUMERIC(18,2) DEFAULT 0,
  dia_pago INTEGER CHECK (dia_pago BETWEEN 1 AND 31),
  cuenta_debito_id UUID REFERENCES cuentas(id),
  activa BOOLEAN DEFAULT true,
  notas TEXT,
  espacio_id UUID,
  visibilidad TEXT NOT NULL DEFAULT 'privado' CHECK (visibilidad IN ('privado','compartido')),
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE deudas ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS pagos_deuda (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  deuda_id UUID NOT NULL REFERENCES deudas(id) ON DELETE CASCADE,
  monto NUMERIC(18,2) NOT NULL,
  tipo_pago TEXT DEFAULT 'cuota' CHECK (tipo_pago IN ('cuota','abono_capital')),
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  notas TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE pagos_deuda ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS metas_ahorro (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  descripcion TEXT,
  monto_meta NUMERIC(18,2) NOT NULL,
  monto_actual NUMERIC(18,2) DEFAULT 0,
  aporte_mensual NUMERIC(18,2) DEFAULT 0,
  fecha_limite DATE,
  cuenta_id UUID REFERENCES cuentas(id),
  color TEXT DEFAULT '#378ADD',
  icono TEXT DEFAULT 'piggy-bank',
  activa BOOLEAN DEFAULT true,
  espacio_id UUID,
  visibilidad TEXT NOT NULL DEFAULT 'privado' CHECK (visibilidad IN ('privado','compartido')),
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE metas_ahorro ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS aportes_meta (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  meta_id UUID NOT NULL REFERENCES metas_ahorro(id) ON DELETE CASCADE,
  monto NUMERIC(18,2) NOT NULL,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  notas TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE aportes_meta ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS perfiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre TEXT,
  moneda TEXT DEFAULT 'COP',
  tema TEXT DEFAULT 'system' CHECK (tema IN ('light','dark','system')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE perfiles ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- ESPACIOS COMPARTIDOS
-- ============================================================

CREATE TABLE IF NOT EXISTS espacios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'pareja' CHECK (tipo IN ('pareja','familia','otro')),
  admin_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE espacios ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS miembros_espacio (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  espacio_id UUID NOT NULL REFERENCES espacios(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rol TEXT NOT NULL DEFAULT 'miembro' CHECK (rol IN ('admin','miembro','dependiente')),
  ingreso_asignado NUMERIC(18,2),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(espacio_id, user_id)
);
ALTER TABLE miembros_espacio ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS invitaciones_espacio (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  espacio_id UUID NOT NULL REFERENCES espacios(id) ON DELETE CASCADE,
  codigo TEXT NOT NULL UNIQUE DEFAULT substr(md5(random()::text), 1, 8),
  correo_invitado TEXT,
  rol_propuesto TEXT NOT NULL DEFAULT 'miembro' CHECK (rol_propuesto IN ('admin','miembro','dependiente')),
  invitado_por UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  usado BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  expira_at TIMESTAMPTZ DEFAULT (now() + interval '7 days')
);
ALTER TABLE invitaciones_espacio ENABLE ROW LEVEL SECURITY;

-- Foreign keys to espacios (added after tables exist)
ALTER TABLE cuentas DROP CONSTRAINT IF EXISTS cuentas_espacio_id_fkey;
ALTER TABLE cuentas ADD CONSTRAINT cuentas_espacio_id_fkey FOREIGN KEY (espacio_id) REFERENCES espacios(id) ON DELETE SET NULL;
ALTER TABLE transacciones DROP CONSTRAINT IF EXISTS transacciones_espacio_id_fkey;
ALTER TABLE transacciones ADD CONSTRAINT transacciones_espacio_id_fkey FOREIGN KEY (espacio_id) REFERENCES espacios(id) ON DELETE SET NULL;
ALTER TABLE deudas DROP CONSTRAINT IF EXISTS deudas_espacio_id_fkey;
ALTER TABLE deudas ADD CONSTRAINT deudas_espacio_id_fkey FOREIGN KEY (espacio_id) REFERENCES espacios(id) ON DELETE SET NULL;
ALTER TABLE metas_ahorro DROP CONSTRAINT IF EXISTS metas_ahorro_espacio_id_fkey;
ALTER TABLE metas_ahorro ADD CONSTRAINT metas_ahorro_espacio_id_fkey FOREIGN KEY (espacio_id) REFERENCES espacios(id) ON DELETE SET NULL;

-- ============================================================
-- PRESUPUESTOS
-- ============================================================

CREATE TABLE IF NOT EXISTS presupuestos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  categoria_id UUID NOT NULL REFERENCES categorias(id) ON DELETE CASCADE,
  monto NUMERIC(18,2) NOT NULL CHECK (monto > 0),
  tipo TEXT NOT NULL DEFAULT 'variable' CHECK (tipo IN ('fijo','variable')),
  mes INTEGER NOT NULL CHECK (mes BETWEEN 1 AND 12),
  anio INTEGER NOT NULL CHECK (anio >= 2020),
  espacio_id UUID REFERENCES espacios(id) ON DELETE SET NULL,
  visibilidad TEXT NOT NULL DEFAULT 'privado' CHECK (visibilidad IN ('privado','compartido')),
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, categoria_id, mes, anio)
);
ALTER TABLE presupuestos ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- FUNCIONES HELPER
-- ============================================================

CREATE OR REPLACE FUNCTION es_admin_de_espacio(p_espacio_id UUID, p_user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM miembros_espacio
    WHERE espacio_id = p_espacio_id AND user_id = p_user_id AND rol = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION pertenece_a_espacio(p_espacio_id UUID, p_user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM miembros_espacio
    WHERE espacio_id = p_espacio_id AND user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION es_admin_de_dependiente(p_admin_user UUID, p_target_user UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM miembros_espacio m_admin
    JOIN miembros_espacio m_target ON m_admin.espacio_id = m_target.espacio_id
    WHERE m_admin.user_id = p_admin_user AND m_admin.rol = 'admin'
      AND m_target.user_id = p_target_user AND m_target.rol = 'dependiente'
  );
$$;

-- Usada por perfiles_select: evita que la policy de "perfiles" haga un JOIN
-- directo sobre miembros_espacio (eso queda sujeto al RLS de esa tabla y
-- rompe el join anidado perfil:perfiles(*) desde miembros_espacio, dejando
-- la fila completa fuera del resultado en vez de fallar con error).
CREATE OR REPLACE FUNCTION comparte_espacio_con(p_user_id UUID, p_target_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM miembros_espacio m1
    JOIN miembros_espacio m2 ON m1.espacio_id = m2.espacio_id
    WHERE m1.user_id = p_user_id AND m2.user_id = p_target_id
  );
$$;

-- ============================================================
-- TRIGGERS DE NEGOCIO
-- ============================================================

-- Seed categorías por defecto al registrarse
CREATE OR REPLACE FUNCTION seed_default_categories()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO categorias (user_id, nombre, tipo, icono, color) VALUES
    (NEW.id, 'Salario',           'ingreso', 'briefcase',    '#3B6D11'),
    (NEW.id, 'Freelance',         'ingreso', 'laptop',       '#185FA5'),
    (NEW.id, 'Arriendo recibido', 'ingreso', 'home',         '#854F0B'),
    (NEW.id, 'Reembolso',         'ingreso', 'receipt',      '#3B6D11'),
    (NEW.id, 'Otros ingresos',    'ingreso', 'plus-circle',  '#3B6D11'),
    (NEW.id, 'Alimentación',      'egreso',  'shopping-cart','#EF9F27'),
    (NEW.id, 'Transporte',        'egreso',  'bus',          '#378ADD'),
    (NEW.id, 'Salud',             'egreso',  'heart',        '#D4537E'),
    (NEW.id, 'Entretenimiento',   'egreso',  'tv',           '#7F77DD'),
    (NEW.id, 'Servicios públicos','egreso',  'zap',          '#1D9E75'),
    (NEW.id, 'Arriendo pagado',   'egreso',  'home',         '#D85A30'),
    (NEW.id, 'Ropa',              'egreso',  'shirt',        '#854F0B'),
    (NEW.id, 'Educación',         'egreso',  'book',         '#185FA5'),
    (NEW.id, 'Restaurantes',      'egreso',  'utensils',     '#D85A30'),
    (NEW.id, 'Suscripciones',     'egreso',  'repeat',       '#7F77DD'),
    (NEW.id, 'Otros gastos',      'egreso',  'minus-circle', '#888780');
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION seed_default_categories();

-- Crear perfil al registrarse
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO perfiles (id, nombre) VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS on_auth_user_profile ON auth.users;
CREATE TRIGGER on_auth_user_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION create_user_profile();

-- Actualizar saldo de cuenta al registrar transacción
CREATE OR REPLACE FUNCTION update_cuenta_saldo()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.cuenta_id IS NOT NULL THEN
      UPDATE cuentas SET saldo = saldo + (CASE WHEN NEW.tipo='ingreso' THEN NEW.monto ELSE -NEW.monto END)
      WHERE id = NEW.cuenta_id;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.cuenta_id IS NOT NULL THEN
      UPDATE cuentas SET saldo = saldo - (CASE WHEN OLD.tipo='ingreso' THEN OLD.monto ELSE -OLD.monto END)
      WHERE id = OLD.cuenta_id;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.cuenta_id IS NOT NULL THEN
      UPDATE cuentas SET saldo = saldo - (CASE WHEN OLD.tipo='ingreso' THEN OLD.monto ELSE -OLD.monto END)
      WHERE id = OLD.cuenta_id;
    END IF;
    IF NEW.cuenta_id IS NOT NULL THEN
      UPDATE cuentas SET saldo = saldo + (CASE WHEN NEW.tipo='ingreso' THEN NEW.monto ELSE -NEW.monto END)
      WHERE id = NEW.cuenta_id;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;
DROP TRIGGER IF EXISTS trg_update_saldo ON transacciones;
CREATE TRIGGER trg_update_saldo
  AFTER INSERT OR UPDATE OR DELETE ON transacciones
  FOR EACH ROW EXECUTE FUNCTION update_cuenta_saldo();

-- Aplicar pago de deuda (cuota o abono a capital)
CREATE OR REPLACE FUNCTION apply_pago_deuda()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.tipo_pago = 'abono_capital' THEN
    UPDATE deudas SET
      saldo_pendiente = GREATEST(0, saldo_pendiente - NEW.monto)
    WHERE id = NEW.deuda_id;
  ELSE
    UPDATE deudas SET
      saldo_pendiente = GREATEST(0, saldo_pendiente - NEW.monto),
      cuotas_pagadas  = LEAST(cuotas_total, cuotas_pagadas + 1)
    WHERE id = NEW.deuda_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_pago_deuda ON pagos_deuda;
CREATE TRIGGER trg_pago_deuda
  AFTER INSERT ON pagos_deuda
  FOR EACH ROW EXECUTE FUNCTION apply_pago_deuda();

-- Revertir pago de deuda al borrar
CREATE OR REPLACE FUNCTION revert_pago_deuda()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.tipo_pago = 'abono_capital' THEN
    UPDATE deudas SET saldo_pendiente = saldo_pendiente + OLD.monto WHERE id = OLD.deuda_id;
  ELSE
    UPDATE deudas SET
      saldo_pendiente = saldo_pendiente + OLD.monto,
      cuotas_pagadas  = GREATEST(0, cuotas_pagadas - 1)
    WHERE id = OLD.deuda_id;
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS trg_revert_pago ON pagos_deuda;
CREATE TRIGGER trg_revert_pago
  BEFORE DELETE ON pagos_deuda
  FOR EACH ROW EXECUTE FUNCTION revert_pago_deuda();

-- Aplicar aporte a meta
CREATE OR REPLACE FUNCTION apply_aporte_meta()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE metas_ahorro SET monto_actual = monto_actual + NEW.monto WHERE id = NEW.meta_id;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_aporte_meta ON aportes_meta;
CREATE TRIGGER trg_aporte_meta
  AFTER INSERT ON aportes_meta
  FOR EACH ROW EXECUTE FUNCTION apply_aporte_meta();

-- Al crear un espacio, el creador queda como admin automáticamente
-- FIX #5 (Fix #03): SET LOCAL row_security = off para que auth.uid()=NULL dentro
-- de un trigger SECURITY DEFINER no bloquee el INSERT en miembros_espacio.
CREATE OR REPLACE FUNCTION crear_admin_al_crear_espacio()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Desactivar RLS dentro de esta función (corre como owner = postgres/superuser)
  -- para que el INSERT en miembros_espacio no sea rechazado cuando auth.uid()=NULL.
  SET LOCAL row_security = off;
  INSERT INTO miembros_espacio (espacio_id, user_id, rol) VALUES (NEW.id, NEW.admin_id, 'admin')
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_crear_admin_espacio ON espacios;
CREATE TRIGGER trg_crear_admin_espacio
  AFTER INSERT ON espacios
  FOR EACH ROW EXECUTE FUNCTION crear_admin_al_crear_espacio();

-- ============================================================
-- FUNCIONES ANALÍTICAS
-- ============================================================

-- Historial mensual para las gráficas del dashboard
CREATE OR REPLACE FUNCTION resumen_mensual(p_user_id UUID, p_meses INT DEFAULT 6)
RETURNS TABLE(mes TEXT, ingresos NUMERIC, egresos NUMERIC)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  i INT;
  d DATE;
BEGIN
  FOR i IN 0..(p_meses - 1) LOOP
    d := DATE_TRUNC('month', CURRENT_DATE) - (i || ' months')::INTERVAL;
    SELECT
      TO_CHAR(d, 'Mon'),
      COALESCE(SUM(CASE WHEN tipo = 'ingreso' THEN monto ELSE 0 END), 0),
      COALESCE(SUM(CASE WHEN tipo = 'egreso'  THEN monto ELSE 0 END), 0)
    INTO mes, ingresos, egresos
    FROM transacciones
    WHERE user_id = p_user_id
      AND fecha >= d AND fecha < d + INTERVAL '1 month';
    RETURN NEXT;
  END LOOP;
END;
$$;

-- Cuota teórica (amortización francesa)
CREATE OR REPLACE FUNCTION calcular_cuota_teorica(
  p_principal NUMERIC, p_tasa_mensual NUMERIC, p_cuotas INTEGER
) RETURNS NUMERIC LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE r NUMERIC;
BEGIN
  IF p_cuotas <= 0 THEN RETURN 0; END IF;
  IF p_tasa_mensual = 0 THEN RETURN p_principal / p_cuotas; END IF;
  r := p_tasa_mensual / 100;
  RETURN p_principal * (r * POWER(1 + r, p_cuotas)) / (POWER(1 + r, p_cuotas) - 1);
END;
$$;

-- Renueva presupuestos fijos del mes anterior al mes actual
CREATE OR REPLACE FUNCTION renovar_presupuestos_fijos(p_user_id UUID, p_mes INTEGER, p_anio INTEGER)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  mes_anterior INTEGER;
  anio_anterior INTEGER;
BEGIN
  IF p_mes = 1 THEN
    mes_anterior := 12; anio_anterior := p_anio - 1;
  ELSE
    mes_anterior := p_mes - 1; anio_anterior := p_anio;
  END IF;
  INSERT INTO presupuestos (user_id, categoria_id, monto, tipo, mes, anio, espacio_id, visibilidad)
  SELECT user_id, categoria_id, monto, tipo, p_mes, p_anio, espacio_id, visibilidad
  FROM presupuestos
  WHERE user_id = p_user_id AND mes = mes_anterior AND anio = anio_anterior
    AND tipo = 'fijo' AND activo = true
  ON CONFLICT (user_id, categoria_id, mes, anio) DO NOTHING;
END;
$$;

-- ============================================================
-- ÍNDICES DE RENDIMIENTO
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_transacciones_user_fecha ON transacciones(user_id, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_transacciones_user_tipo  ON transacciones(user_id, tipo);
CREATE INDEX IF NOT EXISTS idx_deudas_user_activa       ON deudas(user_id, activa);
CREATE INDEX IF NOT EXISTS idx_metas_user_activa        ON metas_ahorro(user_id, activa);
CREATE INDEX IF NOT EXISTS idx_cuentas_user_activa      ON cuentas(user_id, activa);
CREATE INDEX IF NOT EXISTS idx_pagos_deuda_deuda        ON pagos_deuda(deuda_id);
CREATE INDEX IF NOT EXISTS idx_cuentas_espacio          ON cuentas(espacio_id) WHERE espacio_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_deudas_espacio           ON deudas(espacio_id) WHERE espacio_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_metas_espacio            ON metas_ahorro(espacio_id) WHERE espacio_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_transacciones_espacio    ON transacciones(espacio_id) WHERE espacio_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_presupuestos_user_periodo ON presupuestos(user_id, anio, mes);

-- ============================================================
-- POLÍTICAS RLS
-- ============================================================

-- Perfiles
DROP POLICY IF EXISTS "perfiles_select" ON perfiles;
DROP POLICY IF EXISTS "perfiles_update" ON perfiles;
CREATE POLICY "perfiles_select" ON perfiles FOR SELECT USING (
  auth.uid() = id
  OR comparte_espacio_con(auth.uid(), perfiles.id)
);
CREATE POLICY "perfiles_update" ON perfiles FOR UPDATE USING (auth.uid() = id);

-- Categorías
DROP POLICY IF EXISTS "categorias_all" ON categorias;
CREATE POLICY "categorias_all" ON categorias FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Cuentas
DROP POLICY IF EXISTS "cuentas_select" ON cuentas;
DROP POLICY IF EXISTS "cuentas_insert" ON cuentas;
DROP POLICY IF EXISTS "cuentas_update" ON cuentas;
DROP POLICY IF EXISTS "cuentas_delete" ON cuentas;
CREATE POLICY "cuentas_select" ON cuentas FOR SELECT USING (
  auth.uid() = user_id
  OR (visibilidad = 'compartido' AND espacio_id IS NOT NULL AND pertenece_a_espacio(espacio_id, auth.uid()))
  OR es_admin_de_dependiente(auth.uid(), user_id)
);
CREATE POLICY "cuentas_insert" ON cuentas FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cuentas_update" ON cuentas FOR UPDATE USING (auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id));
CREATE POLICY "cuentas_delete" ON cuentas FOR DELETE USING (auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id));

-- Transacciones
DROP POLICY IF EXISTS "transacciones_select" ON transacciones;
DROP POLICY IF EXISTS "transacciones_insert" ON transacciones;
DROP POLICY IF EXISTS "transacciones_update" ON transacciones;
DROP POLICY IF EXISTS "transacciones_delete" ON transacciones;
CREATE POLICY "transacciones_select" ON transacciones FOR SELECT USING (
  auth.uid() = user_id
  OR (visibilidad = 'compartido' AND espacio_id IS NOT NULL AND pertenece_a_espacio(espacio_id, auth.uid()))
  OR es_admin_de_dependiente(auth.uid(), user_id)
);
CREATE POLICY "transacciones_insert" ON transacciones FOR INSERT WITH CHECK (
  auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id)
);
CREATE POLICY "transacciones_update" ON transacciones FOR UPDATE USING (
  auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id)
);
CREATE POLICY "transacciones_delete" ON transacciones FOR DELETE USING (
  auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id)
);

-- Deudas
DROP POLICY IF EXISTS "deudas_select" ON deudas;
DROP POLICY IF EXISTS "deudas_insert" ON deudas;
DROP POLICY IF EXISTS "deudas_update" ON deudas;
DROP POLICY IF EXISTS "deudas_delete" ON deudas;
CREATE POLICY "deudas_select" ON deudas FOR SELECT USING (
  auth.uid() = user_id
  OR (visibilidad = 'compartido' AND espacio_id IS NOT NULL AND pertenece_a_espacio(espacio_id, auth.uid()))
  OR es_admin_de_dependiente(auth.uid(), user_id)
);
CREATE POLICY "deudas_insert" ON deudas FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "deudas_update" ON deudas FOR UPDATE USING (auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id));
CREATE POLICY "deudas_delete" ON deudas FOR DELETE USING (auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id));

-- Pagos deuda
DROP POLICY IF EXISTS "pagos_all" ON pagos_deuda;
CREATE POLICY "pagos_all" ON pagos_deuda FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Metas ahorro
DROP POLICY IF EXISTS "metas_select" ON metas_ahorro;
DROP POLICY IF EXISTS "metas_insert" ON metas_ahorro;
DROP POLICY IF EXISTS "metas_update" ON metas_ahorro;
DROP POLICY IF EXISTS "metas_delete" ON metas_ahorro;
CREATE POLICY "metas_select" ON metas_ahorro FOR SELECT USING (
  auth.uid() = user_id
  OR (visibilidad = 'compartido' AND espacio_id IS NOT NULL AND pertenece_a_espacio(espacio_id, auth.uid()))
  OR es_admin_de_dependiente(auth.uid(), user_id)
);
CREATE POLICY "metas_insert" ON metas_ahorro FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "metas_update" ON metas_ahorro FOR UPDATE USING (auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id));
CREATE POLICY "metas_delete" ON metas_ahorro FOR DELETE USING (auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id));

-- Aportes meta
DROP POLICY IF EXISTS "aportes_all" ON aportes_meta;
CREATE POLICY "aportes_all" ON aportes_meta FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Espacios
DROP POLICY IF EXISTS "espacios_select" ON espacios;
DROP POLICY IF EXISTS "espacios_insert" ON espacios;
DROP POLICY IF EXISTS "espacios_update" ON espacios;
DROP POLICY IF EXISTS "espacios_delete" ON espacios;
CREATE POLICY "espacios_select" ON espacios
  FOR SELECT
  TO authenticated
  USING (
    pertenece_a_espacio(id, auth.uid())
    -- Fix #04: también permite ver el espacio recién creado en el .select().single() post-insert
    OR admin_id = auth.uid()
  );
-- Fix #04: GRANT explícito + policy con TO authenticated
GRANT INSERT ON espacios TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

CREATE POLICY "espacios_insert" ON espacios
  FOR INSERT
  TO authenticated
  WITH CHECK (
    admin_id = auth.uid()
    AND auth.uid() IS NOT NULL
  );
CREATE POLICY "espacios_update" ON espacios FOR UPDATE USING (es_admin_de_espacio(id, auth.uid()));
CREATE POLICY "espacios_delete" ON espacios FOR DELETE USING (es_admin_de_espacio(id, auth.uid()));

-- Miembros espacio
DROP POLICY IF EXISTS "miembros_select" ON miembros_espacio;
DROP POLICY IF EXISTS "miembros_insert" ON miembros_espacio;
DROP POLICY IF EXISTS "miembros_update" ON miembros_espacio;
DROP POLICY IF EXISTS "miembros_delete" ON miembros_espacio;
CREATE POLICY "miembros_select" ON miembros_espacio FOR SELECT USING (pertenece_a_espacio(espacio_id, auth.uid()));
CREATE POLICY "miembros_insert" ON miembros_espacio FOR INSERT WITH CHECK (
  -- El admin de un espacio puede agregar miembros
  es_admin_de_espacio(espacio_id, auth.uid())
  -- El propio usuario puede unirse (ej: aceptar invitación con código)
  OR user_id = auth.uid()
  -- FIX #5: El creador recién-creado puede insertarse como admin de su propio espacio
  OR EXISTS (
    SELECT 1 FROM espacios
    WHERE id = espacio_id AND admin_id = auth.uid()
  )
);
CREATE POLICY "miembros_update" ON miembros_espacio FOR UPDATE USING (es_admin_de_espacio(espacio_id, auth.uid()));
CREATE POLICY "miembros_delete" ON miembros_espacio FOR DELETE USING (
  es_admin_de_espacio(espacio_id, auth.uid()) OR user_id = auth.uid()
);

-- Invitaciones
DROP POLICY IF EXISTS "invitaciones_select_codigo" ON invitaciones_espacio;
DROP POLICY IF EXISTS "invitaciones_insert" ON invitaciones_espacio;
DROP POLICY IF EXISTS "invitaciones_update" ON invitaciones_espacio;
-- Policy para que cualquiera pueda buscar un código al unirse (no requiere pertenencia)
CREATE POLICY "invitaciones_select_codigo" ON invitaciones_espacio FOR SELECT USING (true);
CREATE POLICY "invitaciones_insert" ON invitaciones_espacio FOR INSERT WITH CHECK (es_admin_de_espacio(espacio_id, auth.uid()));
CREATE POLICY "invitaciones_update" ON invitaciones_espacio FOR UPDATE USING (true);

-- Presupuestos
DROP POLICY IF EXISTS "presupuestos_select" ON presupuestos;
DROP POLICY IF EXISTS "presupuestos_insert" ON presupuestos;
DROP POLICY IF EXISTS "presupuestos_update" ON presupuestos;
DROP POLICY IF EXISTS "presupuestos_delete" ON presupuestos;
CREATE POLICY "presupuestos_select" ON presupuestos FOR SELECT USING (
  auth.uid() = user_id
  OR (visibilidad = 'compartido' AND espacio_id IS NOT NULL AND pertenece_a_espacio(espacio_id, auth.uid()))
  OR es_admin_de_dependiente(auth.uid(), user_id)
);
CREATE POLICY "presupuestos_insert" ON presupuestos FOR INSERT WITH CHECK (
  auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id)
);
CREATE POLICY "presupuestos_update" ON presupuestos FOR UPDATE USING (
  auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id)
);
CREATE POLICY "presupuestos_delete" ON presupuestos FOR DELETE USING (
  auth.uid() = user_id OR es_admin_de_dependiente(auth.uid(), user_id)
);

-- ============================================================
-- STORAGE
-- ============================================================

INSERT INTO storage.buckets (id, name, public) VALUES ('facturas', 'facturas', false)
ON CONFLICT DO NOTHING;

DROP POLICY IF EXISTS "Users manage own facturas" ON storage.objects;
CREATE POLICY "Users manage own facturas" ON storage.objects
  FOR ALL USING (auth.uid()::text = (storage.foldername(name))[1])
  WITH CHECK (auth.uid()::text = (storage.foldername(name))[1]);

-- ============================================================
-- FIN — Setup completado (v6 con Fix #03 RLS espacios incluido).
-- Siguiente paso: ejecuta 02_diagnostico.sql en una consulta nueva
-- para confirmar que todas las tablas, funciones, triggers, policies
-- y el bucket de storage quedaron creados correctamente.
-- ============================================================
