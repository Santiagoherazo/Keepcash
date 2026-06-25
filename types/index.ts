export type TipoCuenta = 'ahorros' | 'corriente' | 'tarjeta_credito' | 'cdt' | 'efectivo' | 'inversion'
export type TipoTransaccion = 'ingreso' | 'egreso'
export type TipoDeuda = 'tarjeta_credito' | 'credito_consumo' | 'hipotecario' | 'educativo' | 'sistecredito' | 'addi' | 'agaval' | 'otro'
export type FrecuenciaRecurrente = 'diaria' | 'semanal' | 'quincenal' | 'mensual' | 'anual'

export interface Perfil {
  id: string
  nombre: string
  moneda: string
  tema: 'light' | 'dark' | 'system'
  avatar_url?: string
  created_at: string
}

export type RolEspacio = 'admin' | 'miembro' | 'dependiente'
export type TipoEspacio = 'pareja' | 'familia' | 'otro'
export type Visibilidad = 'privado' | 'compartido'

export interface Espacio {
  id: string
  nombre: string
  tipo: TipoEspacio
  admin_id: string
  created_at: string
}

export interface MiembroEspacio {
  id: string
  espacio_id: string
  user_id: string
  rol: RolEspacio
  ingreso_asignado?: number
  created_at: string
  perfil?: Perfil
}

export interface InvitacionEspacio {
  id: string
  espacio_id: string
  codigo: string
  correo_invitado?: string
  rol_propuesto: RolEspacio
  invitado_por: string
  usado: boolean
  created_at: string
  expira_at: string
}

export interface Cuenta {
  id: string
  user_id: string
  nombre: string
  tipo: TipoCuenta
  saldo: number
  banco?: string
  color: string
  activa: boolean
  espacio_id?: string
  visibilidad: Visibilidad
  created_at: string
}

export interface Categoria {
  id: string
  user_id: string
  nombre: string
  tipo: TipoTransaccion
  icono: string
  color: string
  created_at: string
}

export interface Transaccion {
  id: string
  user_id: string
  tipo: TipoTransaccion
  concepto: string
  monto: number
  categoria_id?: string
  cuenta_id?: string
  fecha: string
  notas?: string
  recurrente: boolean
  frecuencia?: FrecuenciaRecurrente
  factura_url?: string
  espacio_id?: string
  visibilidad: Visibilidad
  created_at: string
  categoria?: Categoria
  cuenta?: Cuenta
}

export interface Deuda {
  id: string
  user_id: string
  nombre: string
  entidad: string
  tipo: TipoDeuda
  saldo_inicial: number
  saldo_pendiente: number
  tasa_mensual: number
  cuotas_total: number
  cuotas_pagadas: number
  valor_cuota?: number
  valor_cuota_real?: number
  cuota_manejo?: number
  dia_pago?: number
  cuenta_debito_id?: string
  activa: boolean
  notas?: string
  espacio_id?: string
  visibilidad: Visibilidad
  created_at: string
  cuenta_debito?: Cuenta
}

export interface PagoDeuda {
  id: string
  user_id: string
  deuda_id: string
  monto: number
  tipo_pago: 'cuota' | 'abono_capital'
  fecha: string
  notas?: string
  created_at: string
}

export interface MetaAhorro {
  id: string
  user_id: string
  nombre: string
  descripcion?: string
  monto_meta: number
  monto_actual: number
  aporte_mensual: number
  fecha_limite?: string
  cuenta_id?: string
  color: string
  icono: string
  activa: boolean
  espacio_id?: string
  visibilidad: Visibilidad
  created_at: string
  cuenta?: Cuenta
}

export interface AporteMeta {
  id: string
  user_id: string
  meta_id: string
  monto: number
  fecha: string
  notas?: string
  created_at: string
}

export interface ResumenMensual {
  mes: string
  ingresos: number
  egresos: number
  balance: number
}

export interface GastosPorCategoria {
  categoria: string
  color: string
  total: number
  porcentaje: number
}

export interface Presupuesto {
  id: string
  user_id: string
  categoria_id: string
  monto: number
  tipo: 'fijo' | 'variable'
  mes: number
  anio: number
  espacio_id?: string
  visibilidad: Visibilidad
  activo: boolean
  created_at: string
  categoria?: Categoria
}
