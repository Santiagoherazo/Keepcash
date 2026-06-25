import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, parseISO, startOfMonth, endOfMonth, subMonths } from 'date-fns'
import { es } from 'date-fns/locale'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function fmt(amount: number, currency = 'COP'): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function fmtCompact(amount: number): string {
  if (Math.abs(amount) >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`
  if (Math.abs(amount) >= 1_000) return `$${(amount / 1_000).toFixed(0)}k`
  return `$${amount}`
}

export function fmtFecha(dateStr: string): string {
  return format(parseISO(dateStr), "d 'de' MMMM yyyy", { locale: es })
}

export function fmtMes(dateStr: string): string {
  return format(parseISO(dateStr), 'MMMM yyyy', { locale: es })
}

export function calcCuota(principal: number, tasaMensual: number, cuotas: number): number {
  if (cuotas <= 0) return 0
  if (tasaMensual === 0) return principal / cuotas
  const r = tasaMensual / 100
  return principal * (r * Math.pow(1 + r, cuotas)) / (Math.pow(1 + r, cuotas) - 1)
}

export function calcMesesParaMeta(meta: number, actual: number, mensual: number): number | null {
  if (mensual <= 0) return null
  const restante = meta - actual
  if (restante <= 0) return 0
  return Math.ceil(restante / mensual)
}

export function getPorcentaje(actual: number, total: number): number {
  if (total === 0) return 0
  return Math.min(100, Math.round((actual / total) * 100))
}

export function getRangeMes(offset = 0): { from: string; to: string } {
  const date = subMonths(new Date(), offset)
  return {
    from: format(startOfMonth(date), 'yyyy-MM-dd'),
    to: format(endOfMonth(date), 'yyyy-MM-dd'),
  }
}

export const TIPO_CUENTA_LABELS: Record<string, string> = {
  ahorros: 'Cuenta de ahorros',
  corriente: 'Cuenta corriente',
  tarjeta_credito: 'Tarjeta de crédito',
  cdt: 'CDT',
  efectivo: 'Efectivo',
  inversion: 'Inversión',
}

export const TIPO_DEUDA_LABELS: Record<string, string> = {
  tarjeta_credito: 'Tarjeta de crédito',
  credito_consumo: 'Crédito de consumo',
  hipotecario: 'Crédito hipotecario',
  educativo: 'Crédito educativo',
  sistecredito: 'Sistecredito',
  addi: 'Addi',
  agaval: 'Agaval',
  otro: 'Otro',
}

export const CUENTA_COLORS: Record<string, string> = {
  ahorros: '#3B6D11',
  corriente: '#185FA5',
  tarjeta_credito: '#A32D2D',
  cdt: '#854F0B',
  efectivo: '#888780',
  inversion: '#533AB7',
}
