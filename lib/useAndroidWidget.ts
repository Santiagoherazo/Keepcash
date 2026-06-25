import { useEffect } from 'react'
import { fmt } from '@/lib/utils'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

interface WidgetData {
  balance: number
  ingresos: number
  egresos: number
}

/**
 * Hook que actualiza el widget de pantalla de inicio de Android.
 *
 * Capacitor expone los plugins nativos en window.Capacitor.Plugins.NombrePlugin
 * El nombre debe coincidir EXACTAMENTE con @CapacitorPlugin(name = "KeepCashWidget")
 */
export function useAndroidWidget({ balance, ingresos, egresos }: WidgetData) {
  useEffect(() => {
    const w = window as any

    // Capacitor expone plugins en window.Capacitor.Plugins
    const plugin = w?.Capacitor?.Plugins?.KeepCashWidget

    // Si no estamos en el APK nativo, no hacemos nada
    if (!plugin?.updateWidget) {
      // Debug: si estamos en Capacitor pero el plugin no se encontró
      if (w?.Capacitor?.isNativePlatform?.()) {
        console.warn('[Widget] Plugin KeepCashWidget no encontrado. Verifica que esté registrado en MainActivity.java')
      }
      return
    }

    const mes = format(new Date(), 'MMMM yyyy', { locale: es })

    plugin.updateWidget({
      balance: fmt(balance),
      ingresos: fmt(ingresos),
      egresos: fmt(egresos),
      mes,
    }).then(() => {
      console.log('[Widget] Actualizado correctamente')
    }).catch((err: any) => {
      console.warn('[Widget] Error al actualizar:', err)
    })
  }, [balance, ingresos, egresos])
}
