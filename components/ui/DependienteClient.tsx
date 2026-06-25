'use client'
import { useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase-client'
import { fmt } from '@/lib/utils'
import { useToast } from '@/components/ui/Toast'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import type { MiembroEspacio, Transaccion } from '@/types'

export default function DependienteClient({ espacioId, miembro, initialTransacciones }: {
  espacioId: string; miembro: MiembroEspacio; initialTransacciones: Transaccion[]
}) {
  const [txs, setTxs] = useState(initialTransacciones)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ tipo: 'egreso' as 'ingreso' | 'egreso', concepto: '', monto: '', fecha: new Date().toISOString().split('T')[0] })
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const { showToast } = useToast()

  const ingresos = useMemo(() => txs.filter(t => t.tipo === 'ingreso').reduce((a, t) => a + t.monto, 0), [txs])
  const egresos = useMemo(() => txs.filter(t => t.tipo === 'egreso').reduce((a, t) => a + t.monto, 0), [txs])

  async function agregar(e: React.FormEvent) {
    e.preventDefault()
    if (!form.concepto.trim() || !form.monto) {
      showToast('error', 'Completa concepto y monto')
      return
    }
    setLoading(true)
    const { data, error } = await supabase.from('transacciones').insert({
      user_id: miembro.user_id,
      tipo: form.tipo, concepto: form.concepto.trim(), monto: parseFloat(form.monto), fecha: form.fecha,
    }).select('*, categoria:categorias(*)').single()
    setLoading(false)
    if (error) {
      showToast('error', 'No se pudo agregar: ' + error.message)
      return
    }
    showToast('success', 'Movimiento agregado')
    setTxs(prev => [data as Transaccion, ...prev])
    setForm({ tipo: 'egreso', concepto: '', monto: '', fecha: new Date().toISOString().split('T')[0] })
    setShowAdd(false)
  }

  async function eliminar(id: string) {
    const { error } = await supabase.from('transacciones').delete().eq('id', id)
    if (error) {
      showToast('error', 'No se pudo eliminar: ' + error.message)
      return
    }
    showToast('success', 'Movimiento eliminado')
    setTxs(prev => prev.filter(t => t.id !== id))
  }

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/dashboard/espacios/${espacioId}`} className="flex items-center gap-1 text-sm  -mb-2">
        <ArrowLeft size={14} /> {miembro.perfil?.nombre}
      </Link>

      <div className="card p-5">
        <p className="text-sm text-gray-400">Finanzas de {miembro.perfil?.nombre}</p>
        <p className="text-xs text-gray-400 mt-0.5">Como administrador, puedes ver y editar todos sus movimientos</p>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div className="bg-green-50 dark:bg-green-950 rounded-xl p-3">
            <p className="text-xs text-green-600 dark:text-green-400 font-medium">Ingresos</p>
            <p className="text-lg font-bold text-green-700 dark:text-green-400 mt-0.5">{fmt(ingresos)}</p>
          </div>
          <div className="bg-red-50 dark:bg-red-950 rounded-xl p-3">
            <p className="text-xs text-red-600 dark:text-red-400 font-medium">Egresos</p>
            <p className="text-lg font-bold text-red-700 dark:text-red-400 mt-0.5">{fmt(egresos)}</p>
          </div>
        </div>
        {miembro.ingreso_asignado && (
          <p className="text-xs text-gray-400 mt-3">Mesada/ingreso asignado: <strong className="">{fmt(miembro.ingreso_asignado)}</strong>/mes</p>
        )}
      </div>

      <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-2 justify-center">
        <Plus size={16} /> Agregar movimiento
      </button>

      <div className="card p-4">
        <p className="section-title mb-3">Movimientos</p>
        {txs.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6">No hay movimientos registrados</p>
        ) : txs.map(t => (
          <div key={t.id} className="list-item group">
            <div className="flex-1 min-w-0">
              <p className="text-sm  truncate">{t.concepto}</p>
              <p className="text-xs text-gray-400">{t.fecha}</p>
            </div>
            <p className={`text-sm font-semibold flex-shrink-0 ${t.tipo === 'ingreso' ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
              {t.tipo === 'ingreso' ? '+' : '-'}{fmt(t.monto)}
            </p>
            <button onClick={() => eliminar(t.id)} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-300 hover:bg-red-50 dark:hover:bg-red-950 hover:text-red-600 dark:hover:text-red-400 transition-colors flex-shrink-0 ml-1">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="modal-overlay" onClick={() => setShowAdd(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-semibold  mb-5">Agregar movimiento</h2>
            <div className="flex gap-2 mb-4">
              {(['egreso', 'ingreso'] as const).map(t => (
                <button key={t} type="button" onClick={() => setForm(f => ({ ...f, tipo: t }))}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${form.tipo === t ? (t === 'ingreso' ? 'bg-green-600 text-white' : 'bg-red-600 text-white') : ' '}`}>
                  {t === 'ingreso' ? 'Ingreso' : 'Egreso'}
                </button>
              ))}
            </div>
            <form onSubmit={agregar} className="flex flex-col gap-4">
              <div>
                <label className="label">Concepto *</label>
                <input className="input" value={form.concepto} onChange={e => setForm(f => ({ ...f, concepto: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Monto *</label>
                <input className="input" type="number" value={form.monto} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Fecha</label>
                <input className="input" type="date" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} />
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>{loading ? 'Guardando...' : 'Guardar'}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
