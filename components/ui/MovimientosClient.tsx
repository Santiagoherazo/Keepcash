'use client'
import { useState, useMemo } from 'react'
import { fmt } from '@/lib/utils'
import TransaccionItem from '@/components/ui/TransaccionItem'
import QuickAdd from '@/components/forms/QuickAdd'
import type { Transaccion } from '@/types'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

interface Props {
  initialTxs: Transaccion[]
  offset: number
  tipoFilter: string
  mesLabel: string
  rangeFrom: string
  rangeTo: string
}

export default function MovimientosClient({ initialTxs, offset, tipoFilter, mesLabel, rangeFrom, rangeTo }: Props) {
  const [lista, setLista] = useState<Transaccion[]>(initialTxs)

  function handleSaved(tx: Transaccion) {
    // Solo agregamos en memoria si cae dentro del rango de mes/filtro actualmente visible
    const dentroDelRango = tx.fecha >= rangeFrom && tx.fecha <= rangeTo
    const coincideTipo = tipoFilter === 'todos' || tx.tipo === tipoFilter
    if (dentroDelRango && coincideTipo) {
      setLista(prev => [tx, ...prev])
    }
  }

  function handleDeleted(id: string) {
    setLista(prev => prev.filter(t => t.id !== id))
  }

  const ingresos = useMemo(() => lista.filter(t => t.tipo === 'ingreso').reduce((a, t) => a + t.monto, 0), [lista])
  const egresos = useMemo(() => lista.filter(t => t.tipo === 'egreso').reduce((a, t) => a + t.monto, 0), [lista])

  const byDate = useMemo(() => {
    const grouped: Record<string, Transaccion[]> = {}
    lista.forEach(t => {
      if (!grouped[t.fecha]) grouped[t.fecha] = []
      grouped[t.fecha].push(t)
    })
    return grouped
  }, [lista])

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div className="flex gap-2 items-center">
          <a href={`/dashboard/movimientos?mes=${offset + 1}&tipo=${tipoFilter}`} className="w-8 h-8 rounded-lg  border  flex items-center justify-center  hover:bg-gray-50 dark:hover:bg-gray-700">‹</a>
          <p className="text-sm font-semibold  capitalize min-w-32 text-center">{mesLabel}</p>
          {offset > 0 && <a href={`/dashboard/movimientos?mes=${offset - 1}&tipo=${tipoFilter}`} className="w-8 h-8 rounded-lg  border  flex items-center justify-center  hover:bg-gray-50 dark:hover:bg-gray-700">›</a>}
        </div>
        <div className="flex gap-1">
          {(['todos', 'ingreso', 'egreso'] as const).map(t => (
            <a key={t} href={`/dashboard/movimientos?mes=${offset}&tipo=${t}`}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${tipoFilter === t ? 'bg-blue-600 text-white' : '  border '}`}>
              {t === 'todos' ? 'Todos' : t === 'ingreso' ? 'Ingresos' : 'Egresos'}
            </a>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="metric-card">
          <span className="metric-label">Ingresos</span>
          <span className="metric-value text-green-700">{fmt(ingresos)}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Egresos</span>
          <span className="metric-value text-red-600">{fmt(egresos)}</span>
        </div>
      </div>

      {Object.entries(byDate).map(([fecha, txsDate]) => (
        <div key={fecha} className="card p-4">
          <p className="section-title mb-2">{format(parseISO(fecha), "EEEE d 'de' MMMM", { locale: es })}</p>
          {txsDate.map(t => <TransaccionItem key={t.id} tx={t} onDeleted={handleDeleted} showActions />)}
        </div>
      ))}

      {lista.length === 0 && (
        <div className="card p-8 text-center">
          <p className="text-gray-400 text-sm">No hay movimientos en {mesLabel}</p>
        </div>
      )}

      <QuickAdd onSaved={handleSaved} />
    </div>
  )
}
