'use client'
import { useMemo } from 'react'
import { fmt } from '@/lib/utils'
import TransaccionItem from '@/components/ui/TransaccionItem'
import QuickAdd from '@/components/forms/QuickAdd'
import { useRealtimeTable } from '@/lib/useRealtimeTable'
import type { Transaccion } from '@/types'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

interface Props {
  userId: string
  initialTxs: Transaccion[]
  offset: number
  tipoFilter: string
  mesLabel: string
  rangeFrom: string
  rangeTo: string
}

export default function MovimientosClient({ userId, initialTxs, offset, tipoFilter, mesLabel, rangeFrom, rangeTo }: Props) {
  const [allRows] = useRealtimeTable<Transaccion>('transacciones', initialTxs, {
    filter: `user_id=eq.${userId}`,
    select: '*, categoria:categorias(*), cuenta:cuentas(nombre)',
    orderBy: { column: 'fecha', ascending: false },
  })

  // Filtrar en cliente para mantener el rango/tipo del mes visible
  const lista = useMemo(() => allRows.filter(t => {
    const dentroRango = t.fecha >= rangeFrom && t.fecha <= rangeTo
    const coincideTipo = tipoFilter === 'todos' || t.tipo === tipoFilter
    return dentroRango && coincideTipo
  }), [allRows, rangeFrom, rangeTo, tipoFilter])

  const ingresos = useMemo(() => lista.filter(t => t.tipo === 'ingreso').reduce((a, t) => a + t.monto, 0), [lista])
  const egresos  = useMemo(() => lista.filter(t => t.tipo === 'egreso').reduce((a, t) => a + t.monto, 0), [lista])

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
          <a href={`/dashboard/movimientos?mes=${offset + 1}&tipo=${tipoFilter}`} className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:opacity-80" style={{ border: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-secondary)' }}>‹</a>
          <p className="text-sm font-semibold capitalize min-w-32 text-center">{mesLabel}</p>
          {offset > 0 && <a href={`/dashboard/movimientos?mes=${offset - 1}&tipo=${tipoFilter}`} className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:opacity-80" style={{ border: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-secondary)' }}>›</a>}
        </div>
        <div className="flex gap-1">
          {(['todos', 'ingreso', 'egreso'] as const).map(t => (
            <a key={t} href={`/dashboard/movimientos?mes=${offset}&tipo=${t}`}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${tipoFilter === t ? 'bg-blue-600 text-white' : 'border-btn'}`}>
              {t === 'todos' ? 'Todos' : t === 'ingreso' ? 'Ingresos' : 'Egresos'}
            </a>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="metric-card">
          <span className="metric-label">Ingresos</span>
          <span className="metric-value" style={{ color: 'var(--accent-emerald-light)' }}>{fmt(ingresos)}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Egresos</span>
          <span className="metric-value" style={{ color: '#FDA4AF' }}>{fmt(egresos)}</span>
        </div>
      </div>

      {Object.entries(byDate).map(([fecha, txsDate]) => (
        <div key={fecha} className="card p-4">
          <p className="section-title mb-2">{format(parseISO(fecha), "EEEE d 'de' MMMM", { locale: es })}</p>
          {txsDate.map(t => <TransaccionItem key={t.id} tx={t} showActions />)}
        </div>
      ))}

      {lista.length === 0 && (
        <div className="card p-8 text-center">
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No hay movimientos en {mesLabel}</p>
        </div>
      )}

      <QuickAdd />
    </div>
  )
}
