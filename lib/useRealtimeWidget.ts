/**
 * useRealtimeWidget
 *
 * Combina Realtime de transacciones del mes actual con el widget de Android.
 * Se usa en DashboardClient para que el widget se actualice en tiempo real
 * cuando cambia cualquier transacción (INSERT/UPDATE/DELETE).
 */
'use client'
import { useEffect } from 'react'
import { createClient } from '@/lib/supabase-client'
import { fmt } from '@/lib/utils'
import { format, startOfMonth, endOfMonth } from 'date-fns'
import { es } from 'date-fns/locale'

interface WidgetSummary {
  balance: number
  ingresos: number
  egresos: number
}

export function useRealtimeWidget(
  userId: string | null,
  summary: WidgetSummary
) {
  const supabase = createClient()

  // Actualizar widget nativo cada vez que cambia el resumen
  useEffect(() => {
    const w = window as any
    const plugin = w?.Capacitor?.Plugins?.KeepCashWidget
    if (!plugin?.updateWidget) return

    const mes = format(new Date(), 'MMMM yyyy', { locale: es })
    plugin.updateWidget({
      balance: fmt(summary.balance),
      ingresos: fmt(summary.ingresos),
      egresos: fmt(summary.egresos),
      mes,
    }).catch((err: any) => console.warn('[Widget] Error:', err))
  }, [summary.balance, summary.ingresos, summary.egresos])
}
