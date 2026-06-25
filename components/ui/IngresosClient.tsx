'use client'
import { useState, useMemo } from 'react'
import { fmt } from '@/lib/utils'
import TransaccionItem from '@/components/ui/TransaccionItem'
import QuickAdd from '@/components/forms/QuickAdd'
import IngresosPorFuenteChart from '@/components/charts/IngresosPorFuenteChart'
import type { Transaccion } from '@/types'

export default function IngresosClient({ initialTxs }: { initialTxs: Transaccion[] }) {
  const [lista, setLista] = useState<Transaccion[]>(initialTxs)

  function handleSaved(tx: Transaccion) {
    if (tx.tipo === 'ingreso') setLista(prev => [tx, ...prev])
  }

  function handleDeleted(id: string) {
    setLista(prev => prev.filter(t => t.id !== id))
  }

  const total = useMemo(() => lista.reduce((a, t) => a + t.monto, 0), [lista])
  const catData = useMemo(() => {
    const byCat: Record<string, number> = {}
    lista.forEach(t => { const k = t.categoria?.nombre || 'Otros'; byCat[k] = (byCat[k] || 0) + t.monto })
    return Object.entries(byCat).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }, [lista])

  return (
    <div className="flex flex-col gap-5">
      <div className="card p-5">
        <p className="text-sm text-gray-400">Total ingresos este mes</p>
        <p className="text-3xl font-bold text-green-700 mt-1">{fmt(total)}</p>
        <p className="text-xs text-gray-400 mt-1">{lista.length} transacciones</p>
      </div>

      <IngresosPorFuenteChart data={catData.map(c => ({ fuente: c.name, total: c.value }))} />

      <div className="card p-4">
        <p className="section-title mb-3">Detalle</p>
        {lista.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6">No hay ingresos este mes</p>
        ) : lista.map(t => <TransaccionItem key={t.id} tx={t} onDeleted={handleDeleted} showActions />)}
      </div>

      <QuickAdd onSaved={handleSaved} defaultTipo="ingreso" />
    </div>
  )
}
