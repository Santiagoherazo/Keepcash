'use client'
import { useState, useMemo, useEffect, useRef } from 'react'
import { useRealtimeTable } from '@/lib/useRealtimeTable'
import { createClient } from '@/lib/supabase-client'
import { fmt } from '@/lib/utils'
import { Plus, X, Pencil, Trash2, AlertTriangle, Lock, RefreshCw } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import CompartirToggle from '@/components/ui/CompartirToggle'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Presupuesto, Categoria, Transaccion, Visibilidad } from '@/types'

interface Props {
  userId: string
  initialPresupuestos: Presupuesto[]
  categorias: Categoria[]
  transacciones: Pick<Transaccion, 'categoria_id' | 'monto'>[]
  mes: number
  anio: number
}

const emptyForm = { categoriaId: '', monto: '', tipo: 'variable' as 'fijo' | 'variable', espacioId: '', visibilidad: 'privado' as Visibilidad }

export default function PresupuestosClient({ userId, initialPresupuestos, categorias, transacciones, mes, anio }: Props) {
  const [presupuestos, setPresupuestos] = useRealtimeTable<Presupuesto>('presupuestos', initialPresupuestos, {
    filter: `user_id=eq.${userId}`,
    select: '*, categoria:categorias(*)',
    orderBy: { column: 'created_at', ascending: false },
  })
  const [_txs] = useRealtimeTable<Transaccion>('transacciones', transacciones as Transaccion[], {
    filter: `user_id=eq.${userId}`,
  })
  // Use realtime txs for live budget tracking
  const liveTxs = _txs as Pick<Transaccion, 'categoria_id' | 'monto'>[]
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Presupuesto | null>(null)
  const [deleting, setDeleting] = useState<Presupuesto | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const { showToast } = useToast()
  const alertasMostradas = useRef(new Set<string>())

  const gastoPorCategoria = useMemo(() => {
    const map: Record<string, number> = {}
    liveTxs.forEach(t => {
      if (!t.categoria_id) return
      map[t.categoria_id] = (map[t.categoria_id] || 0) + t.monto
    })
    return map
  }, [liveTxs])

  const categoriasConPresupuesto = new Set(presupuestos.map(p => p.categoria_id))
  const categoriasDisponibles = categorias.filter(c => !categoriasConPresupuesto.has(c.id) || editing?.categoria_id === c.id)

  const mesLabel = format(new Date(anio, mes - 1, 1), 'MMMM yyyy', { locale: es })

  const totalPresupuestado = presupuestos.reduce((a, p) => a + p.monto, 0)
  const totalGastado = presupuestos.reduce((a, p) => a + (gastoPorCategoria[p.categoria_id] || 0), 0)
  const enRiesgo = presupuestos.filter(p => {
    const gastado = gastoPorCategoria[p.categoria_id] || 0
    return p.monto > 0 && gastado / p.monto >= 0.9
  }).length

  useEffect(() => {
    presupuestos.forEach(p => {
      const gastado = gastoPorCategoria[p.categoria_id] || 0
      const pct = p.monto > 0 ? gastado / p.monto : 0
      const key = p.id
      if (alertasMostradas.current.has(key)) return
      if (pct >= 1) {
        alertasMostradas.current.add(key)
        showToast('error', `Te pasaste del presupuesto de ${p.categoria?.nombre}: ${fmt(gastado)} de ${fmt(p.monto)}`)
      } else if (pct >= 0.9) {
        alertasMostradas.current.add(key)
        showToast('info', `Ya usaste el ${Math.round(pct * 100)}% del presupuesto de ${p.categoria?.nombre}`)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function abrirCrear() {
    setForm(emptyForm)
    setEditing(null)
    setShowForm(true)
  }

  function abrirEditar(p: Presupuesto) {
    setForm({
      categoriaId: p.categoria_id, monto: String(p.monto), tipo: p.tipo,
      espacioId: p.espacio_id || '', visibilidad: p.visibilidad,
    })
    setEditing(p)
    setShowForm(true)
  }

  function cerrarForm() {
    setShowForm(false)
    setEditing(null)
    setForm(emptyForm)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.categoriaId || !form.monto) {
      showToast('error', 'Selecciona una categoría y un monto')
      return
    }
    if (form.visibilidad === 'compartido' && !form.espacioId) {
      showToast('error', 'Selecciona a qué espacio quieres compartir esto')
      return
    }
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setLoading(false)
      showToast('error', 'Sesión expirada')
      return
    }

    const payload = {
      categoria_id: form.categoriaId,
      monto: parseFloat(form.monto),
      tipo: form.tipo,
      espacio_id: form.visibilidad === 'compartido' ? form.espacioId : null,
      visibilidad: form.visibilidad,
    }

    if (editing) {
      const { data, error } = await supabase.from('presupuestos').update(payload).eq('id', editing.id)
        .select('*, categoria:categorias(*)').single()
      setLoading(false)
      if (error) {
        showToast('error', 'No se pudo actualizar: ' + error.message)
        return
      }
      showToast('success', 'Presupuesto actualizado')
      setPresupuestos(prev => prev.map(p => p.id === editing.id ? (data as Presupuesto) : p))
      cerrarForm()
    } else {
      const { data, error } = await supabase.from('presupuestos').insert({
        ...payload, user_id: user.id, mes, anio,
      }).select('*, categoria:categorias(*)').single()
      setLoading(false)
      if (error) {
        showToast('error', error.code === '23505' ? 'Ya existe un presupuesto para esta categoría este mes' : 'No se pudo crear: ' + error.message)
        return
      }
      showToast('success', 'Presupuesto creado')
      setPresupuestos(prev => [...prev, data as Presupuesto])
      cerrarForm()
    }
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    const { error } = await supabase.from('presupuestos').update({ activo: false }).eq('id', deleting.id)
    setDeleteLoading(false)
    if (error) {
      showToast('error', 'No se pudo eliminar: ' + error.message)
      return
    }
    setPresupuestos(prev => prev.filter(p => p.id !== deleting.id))
    showToast('success', 'Presupuesto eliminado')
    setDeleting(null)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="card p-5">
        <p className="text-sm  capitalize">Presupuestos — {mesLabel}</p>
        <div className="flex items-end justify-between mt-1">
          <div>
            <p className="text-xs  mb-0.5">Gastado del presupuesto</p>
            <p className={`text-2xl font-bold ${totalGastado > totalPresupuestado ? 'text-red-600 dark:text-red-400' : ''}`}>
              {fmt(totalGastado)} <span className="text-base font-normal ">/ {fmt(totalPresupuestado)}</span>
            </p>
          </div>
        </div>
        {enRiesgo > 0 && (
          <div className="flex items-center gap-1.5 mt-3 text-amber-700 dark:text-amber-400 text-xs font-medium bg-amber-50 dark:bg-amber-950 rounded-lg px-3 py-2">
            <AlertTriangle size={14} />
            {enRiesgo} presupuesto{enRiesgo > 1 ? 's' : ''} cerca o por encima del límite
          </div>
        )}
      </div>

      {presupuestos.length === 0 ? (
        <div className="card p-8 text-center">
          <p className=" text-sm">No has creado presupuestos para {mesLabel}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {presupuestos.map(p => {
            const gastado = gastoPorCategoria[p.categoria_id] || 0
            const pct = p.monto > 0 ? Math.min(150, Math.round((gastado / p.monto) * 100)) : 0
            const pctReal = p.monto > 0 ? (gastado / p.monto) * 100 : 0
            const color = pctReal >= 100 ? '#dc2626' : pctReal >= 70 ? '#d97706' : '#16a34a'
            return (
              <div key={p.id} className="card p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: (p.categoria?.color || '#888') + '22' }}>
                      <span className="text-sm">💰</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold  truncate">{p.categoria?.nombre}</p>
                      <p className="text-xs  flex items-center gap-1">
                        {p.tipo === 'fijo' ? <><Lock size={10} /> Fijo</> : 'Variable'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => abrirEditar(p)} className="w-7 h-7 rounded-lg flex items-center justify-center  hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                      <Pencil size={14} />
                    </button>
                    <button onClick={() => setDeleting(p)} className="w-7 h-7 rounded-lg flex items-center justify-center  hover:bg-red-50 dark:hover:bg-red-950 hover:text-red-600 dark:hover:text-red-400 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium" style={{ color }}>{fmt(gastado)}</span>
                  <span className="">de {fmt(p.monto)} ({Math.round(pctReal)}%)</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
                </div>
              </div>
            )
          })}
        </div>
      )}

      <button onClick={abrirCrear} className="btn-primary flex items-center gap-2 justify-center" disabled={categoriasDisponibles.length === 0}>
        <Plus size={16} /> Nuevo presupuesto
      </button>
      {categoriasDisponibles.length === 0 && (
        <p className="text-xs  text-center -mt-3">Ya tienes presupuesto en todas tus categorías de gasto</p>
      )}

      {showForm && (
        <div className="modal-overlay" onClick={cerrarForm}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold ">{editing ? 'Editar presupuesto' : 'Nuevo presupuesto'}</h2>
              <button onClick={cerrarForm} className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600  flex items-center justify-center"><X size={16} /></button>
            </div>
            <form onSubmit={submit} className="flex flex-col gap-4">
              <div>
                <label className="label">Categoría *</label>
                <select className="input" value={form.categoriaId} onChange={e => setForm(f => ({ ...f, categoriaId: e.target.value }))} required disabled={!!editing}>
                  <option value="">Selecciona una categoría</option>
                  {categoriasDisponibles.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Monto mensual *</label>
                <input className="input" type="number" min="0.01" step="0.01" placeholder="0" value={form.monto} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Tipo</label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setForm(f => ({ ...f, tipo: 'fijo' }))}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-medium transition-all flex items-center justify-center gap-1.5 ${form.tipo === 'fijo' ? 'bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 ring-2 ring-blue-200 dark:ring-blue-800' : 'bg-gray-50 dark:bg-gray-800 text-gray-500 dark:'}`}>
                    <Lock size={12} /> Fijo
                  </button>
                  <button type="button" onClick={() => setForm(f => ({ ...f, tipo: 'variable' }))}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-medium transition-all flex items-center justify-center gap-1.5 ${form.tipo === 'variable' ? 'bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 ring-2 ring-blue-200 dark:ring-blue-800' : 'bg-gray-50 dark:bg-gray-800 text-gray-500 dark:'}`}>
                    <RefreshCw size={12} /> Variable
                  </button>
                </div>
                <p className="text-xs  mt-1.5">
                  {form.tipo === 'fijo' ? 'Se renueva solo cada mes con el mismo monto (ej: arriendo, suscripciones).' : 'Lo defines mes a mes, no se repite automáticamente (ej: ropa, entretenimiento).'}
                </p>
              </div>
              <CompartirToggle
                espacioId={form.espacioId}
                visibilidad={form.visibilidad}
                onChange={(espacioId, visibilidad) => setForm(f => ({ ...f, espacioId, visibilidad }))}
              />
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Guardando...' : editing ? 'Guardar cambios' : 'Crear presupuesto'}
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleting}
        title="Eliminar presupuesto"
        message={`¿Seguro que quieres eliminar el presupuesto de "${deleting?.categoria?.nombre}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
        loading={deleteLoading}
      />
    </div>
  )
}
