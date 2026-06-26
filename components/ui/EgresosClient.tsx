'use client'
import { useMemo } from 'react'
import { fmt } from '@/lib/utils'
import TransaccionItem from '@/components/ui/TransaccionItem'
import QuickAdd from '@/components/forms/QuickAdd'
import { useRealtimeTable } from '@/lib/useRealtimeTable'
import type { Transaccion } from '@/types'

export default function EgresosClient({ userId, initialTxs }: { userId: string; initialTxs: Transaccion[] }) {
  const [lista] = useRealtimeTable<Transaccion>('transacciones', initialTxs, {
    filter: `user_id=eq.${userId}`,
    select: '*, categoria:categorias(*), cuenta:cuentas(nombre)',
    orderBy: { column: 'fecha', ascending: false },
  })

  const soloEgresos = useMemo(() => lista.filter(t => t.tipo === 'egreso'), [lista])
  const total    = useMemo(() => soloEgresos.reduce((a, t) => a + t.monto, 0), [soloEgresos])
  const catData  = useMemo(() => {
    const byCat: Record<string, { nombre: string; color: string; total: number }> = {}
    soloEgresos.forEach(t => {
      const k = t.categoria_id || 'otros'
      if (!byCat[k]) byCat[k] = { nombre: t.categoria?.nombre || 'Sin categoría', color: t.categoria?.color || '#888', total: 0 }
      byCat[k].total += t.monto
    })
    return Object.values(byCat).sort((a, b) => b.total - a.total)
  }, [soloEgresos])

  return (
    <div className="flex flex-col gap-5">
      <div className="card p-5">
        <p className="text-sm text-gray-400">Total egresos este mes</p>
        <p className="text-3xl font-bold text-red-600 mt-1">{fmt(total)}</p>
        <p className="text-xs text-gray-400 mt-1">{soloEgresos.length} transacciones</p>
      </div>

      {catData.length > 0 && (
        <div className="card p-4">
          <p className="section-title mb-3">Por categoría</p>
          <div className="flex flex-col gap-2">
            {catData.map((c, i) => {
              const pct = total > 0 ? Math.round((c.total / total) * 100) : 0
              return (
                <div key={i}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-600 font-medium">{c.nombre}</span>
                    <span className="text-gray-500">{fmt(c.total)} · {pct}%</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: c.color }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="card p-4">
        <p className="section-title mb-3">Detalle</p>
        {soloEgresos.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6">No hay egresos este mes</p>
        ) : soloEgresos.map(t => <TransaccionItem key={t.id} tx={t} showActions />)}
      </div>

      <QuickAdd defaultTipo="egreso" />
    </div>
  )
}
