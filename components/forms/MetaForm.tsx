'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase-client'
import { Plus, X } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import CompartirToggle from '@/components/ui/CompartirToggle'
import type { Cuenta, MetaAhorro, Visibilidad } from '@/types'

interface Props {
  onCreated?: (meta: MetaAhorro) => void
  editingMeta?: MetaAhorro
  onUpdated?: (meta: MetaAhorro) => void
  onClose?: () => void
}

const COLORS = ['#378ADD', '#3B6D11', '#854F0B', '#7F77DD', '#D4537E', '#1D9E75', '#EF9F27', '#A32D2D']
const emptyForm = { nombre: '', desc: '', meta: '', actual: '', mensual: '', fechaLimite: '', cuentaId: '', color: COLORS[0], espacioId: '', visibilidad: 'privado' as Visibilidad }

export default function MetaForm({ onCreated, editingMeta, onUpdated, onClose }: Props) {
  const isEditMode = !!editingMeta
  const [open, setOpen] = useState(isEditMode)
  const [form, setForm] = useState(emptyForm)
  const [cuentas, setCuentas] = useState<Cuenta[]>([])
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const { showToast } = useToast()

  useEffect(() => {
    if (open) supabase.from('cuentas').select('*').eq('activa', true).then(({ data }) => setCuentas(data || []))
  }, [open, supabase])

  useEffect(() => {
    if (editingMeta) {
      setForm({
        nombre: editingMeta.nombre,
        desc: editingMeta.descripcion || '',
        meta: String(editingMeta.monto_meta),
        actual: String(editingMeta.monto_actual),
        mensual: String(editingMeta.aporte_mensual),
        fechaLimite: editingMeta.fecha_limite || '',
        cuentaId: editingMeta.cuenta_id || '',
        color: editingMeta.color,
        espacioId: editingMeta.espacio_id || '',
        visibilidad: editingMeta.visibilidad || 'privado',
      })
      setOpen(true)
    }
  }, [editingMeta])

  function resetAndClose() {
    setForm(emptyForm)
    setOpen(false)
    if (onClose) onClose()
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.nombre.trim() || !form.meta) {
      showToast('error', 'Completa nombre y meta')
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
      nombre: form.nombre.trim(),
      descripcion: form.desc || null,
      monto_meta: parseFloat(form.meta),
      aporte_mensual: parseFloat(form.mensual) || 0,
      fecha_limite: form.fechaLimite || null,
      cuenta_id: form.cuentaId || null,
      color: form.color,
      espacio_id: form.visibilidad === 'compartido' ? form.espacioId : null,
      visibilidad: form.visibilidad,
    }

    if (isEditMode && editingMeta) {
      const { data, error } = await supabase.from('metas_ahorro').update(payload).eq('id', editingMeta.id).select().single()
      setLoading(false)
      if (error) {
        showToast('error', 'No se pudo actualizar: ' + error.message)
        return
      }
      showToast('success', 'Meta actualizada')
      if (onUpdated && data) onUpdated(data as MetaAhorro)
      resetAndClose()
    } else {
      const { data, error } = await supabase.from('metas_ahorro').insert({
        ...payload, user_id: user.id, monto_actual: parseFloat(form.actual) || 0,
      }).select().single()
      setLoading(false)
      if (error) {
        showToast('error', 'No se pudo crear la meta: ' + error.message)
        return
      }
      showToast('success', 'Meta creada')
      if (onCreated && data) onCreated(data as MetaAhorro)
      resetAndClose()
    }
  }

  return (
    <>
      {!isEditMode && (
        <button onClick={() => setOpen(true)} className="btn-primary flex items-center gap-2 justify-center">
          <Plus size={16} /> Nueva meta de ahorro
        </button>
      )}

      {open && (
        <div className="modal-overlay" onClick={resetAndClose}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{isEditMode ? 'Editar meta' : 'Nueva meta'}</h2>
              <button onClick={resetAndClose} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-secondary)' }}><X size={16} /></button>
            </div>
            <form onSubmit={submit} className="flex flex-col gap-4">
              <div>
                <label className="label">Nombre *</label>
                <input className="input" placeholder="Ej: Viaje a Cartagena" value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Descripción</label>
                <input className="input" placeholder="Opcional" value={form.desc} onChange={e => setForm(f => ({ ...f, desc: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Meta $ *</label>
                  <input className="input" type="number" placeholder="0" value={form.meta} onChange={e => setForm(f => ({ ...f, meta: e.target.value }))} required />
                </div>
                <div>
                  <label className="label">{isEditMode ? 'Acumulado actual $' : 'Ya tengo $'}</label>
                  <input className="input" type="number" placeholder="0" value={form.actual} onChange={e => setForm(f => ({ ...f, actual: e.target.value }))} disabled={isEditMode} />
                </div>
              </div>
              {isEditMode && <p className="text-xs -mt-2" style={{ color: 'var(--text-muted)' }}>El acumulado se actualiza registrando aportes, no editando aquí.</p>}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Ahorro mensual</label>
                  <input className="input" type="number" placeholder="0" value={form.mensual} onChange={e => setForm(f => ({ ...f, mensual: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Fecha límite</label>
                  <input className="input" type="date" value={form.fechaLimite} onChange={e => setForm(f => ({ ...f, fechaLimite: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="label">Cuenta asociada</label>
                <select className="input" value={form.cuentaId} onChange={e => setForm(f => ({ ...f, cuentaId: e.target.value }))}>
                  <option value="">Ninguna</option>
                  {cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Color</label>
                <div className="flex gap-2 flex-wrap">
                  {COLORS.map(c => (
                    <button key={c} type="button" onClick={() => setForm(f => ({ ...f, color: c }))}
                      className="w-8 h-8 rounded-full transition-all"
                      style={{
                        background: c,
                        transform: form.color === c ? 'scale(1.15)' : 'scale(1)',
                        boxShadow: form.color === c ? `0 0 0 3px ${c}, 0 0 0 5px rgba(0,0,0,0.4)` : 'none',
                      }} />
                  ))}
                </div>
              </div>
              <CompartirToggle
                espacioId={form.espacioId}
                visibilidad={form.visibilidad}
                onChange={(espacioId, visibilidad) => setForm(f => ({ ...f, espacioId, visibilidad }))}
              />
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Guardando...' : isEditMode ? 'Guardar cambios' : 'Crear meta'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
