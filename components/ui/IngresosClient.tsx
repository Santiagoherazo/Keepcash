'use client'
import { useMemo } from 'react'
import { fmt } from '@/lib/utils'
import TransaccionItem from '@/components/ui/TransaccionItem'
import QuickAdd from '@/components/forms/QuickAdd'
import IngresosPorFuenteChart from '@/components/charts/IngresosPorFuenteChart'
import { useRealtimeTable } from '@/lib/useRealtimeTable'
import type { Transaccion } from '@/types'

export default function IngresosClient({ userId, initialTxs }: { userId: string; initialTxs: Transaccion[] }) {
  const [lista] = useRealtimeTable<Transaccion>('transacciones', initialTxs, {
    filter: `user_id=eq.${userId}`,
    select: '*, categoria:categorias(*), cuenta:cuentas(nombre)',
    orderBy: { column: 'fecha', ascending: false },
  })

  const soloIngresos = useMemo(() => lista.filter(t => t.tipo === 'ingreso'), [lista])
  const total = useMemo(() => soloIngresos.reduce((a, t) => a + t.monto, 0), [soloIngresos])
  const catData = useMemo(() => {
    const byCat: Record<string, number> = {}
    soloIngresos.forEach(t => { const k = t.categoria?.nombre || 'Otros'; byCat[k] = (byCat[k] || 0) + t.monto })
    return Object.entries(byCat).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }, [soloIngresos])

  return (
    <div className="flex flex-col gap-5">
      <div className="card p-5">
        <p className="text-sm text-gray-400">Total ingresos este mes</p>
        <p className="text-3xl font-bold text-green-700 mt-1">{fmt(total)}</p>
        <p className="text-xs text-gray-400 mt-1">{soloIngresos.length} transacciones</p>
      </div>

      <IngresosPorFuenteChart data={catData.map(c => ({ fuente: c.name, total: c.value }))} />

      <div className="card p-4">
        <p className="section-title mb-3">Detalle</p>
        {soloIngresos.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6">No hay ingresos este mes</p>
        ) : soloIngresos.map(t => <TransaccionItem key={t.id} tx={t} showActions />)}
      </div>

      <QuickAdd defaultTipo="ingreso" />
    </div>
  )
}
