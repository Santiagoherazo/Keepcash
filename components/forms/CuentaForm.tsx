'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase-client'
import { Plus, X } from 'lucide-react'
import { TIPO_CUENTA_LABELS, CUENTA_COLORS } from '@/lib/utils'
import { useToast } from '@/components/ui/Toast'
import CompartirToggle from '@/components/ui/CompartirToggle'
import type { Cuenta, Visibilidad } from '@/types'

interface Props {
  onCreated?: (cuenta: Cuenta) => void
  editingCuenta?: Cuenta
  onUpdated?: (cuenta: Cuenta) => void
  onClose?: () => void
}

const emptyForm = { nombre: '', tipo: 'ahorros', saldo: '', banco: '', espacioId: '', visibilidad: 'privado' as Visibilidad }

export default function CuentaForm({ onCreated, editingCuenta, onUpdated, onClose }: Props) {
  const isEditMode = !!editingCuenta
  const [open, setOpen] = useState(isEditMode)
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const { showToast } = useToast()

  useEffect(() => {
    if (editingCuenta) {
      setForm({
        nombre: editingCuenta.nombre,
        tipo: editingCuenta.tipo,
        saldo: String(editingCuenta.saldo),
        banco: editingCuenta.banco || '',
        espacioId: editingCuenta.espacio_id || '',
        visibilidad: editingCuenta.visibilidad || 'privado',
      })
      setOpen(true)
    }
  }, [editingCuenta])

  function resetAndClose() {
    setForm(emptyForm)
    setOpen(false)
    if (onClose) onClose()
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.nombre.trim()) {
      showToast('error', 'El nombre de la cuenta es obligatorio')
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
      showToast('error', 'Sesión expirada, vuelve a iniciar sesión')
      return
    }

    const payload = {
      nombre: form.nombre.trim(),
      tipo: form.tipo,
      saldo: parseFloat(form.saldo) || 0,
      banco: form.banco.trim() || null,
      color: CUENTA_COLORS[form.tipo] || '#888',
      espacio_id: form.visibilidad === 'compartido' ? form.espacioId : null,
      visibilidad: form.visibilidad,
    }

    if (isEditMode && editingCuenta) {
      const { data, error } = await supabase.from('cuentas').update(payload).eq('id', editingCuenta.id).select().single()
      setLoading(false)
      if (error) {
        showToast('error', 'No se pudo actualizar: ' + error.message)
        return
      }
      showToast('success', 'Cuenta actualizada')
      if (onUpdated && data) onUpdated(data as Cuenta)
      resetAndClose()
    } else {
      const { data, error } = await supabase.from('cuentas').insert({ ...payload, user_id: user.id }).select().single()
      setLoading(false)
      if (error) {
        showToast('error', 'No se pudo crear la cuenta: ' + error.message)
        return
      }
      showToast('success', 'Cuenta creada')
      if (onCreated && data) onCreated(data as Cuenta)
      resetAndClose()
    }
  }

  return (
    <>
      {!isEditMode && (
        <button onClick={() => setOpen(true)} className="btn-primary flex items-center gap-2 justify-center">
          <Plus size={16} /> Agregar cuenta
        </button>
      )}

      {open && (
        <div className="modal-overlay" onClick={resetAndClose}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{isEditMode ? 'Editar cuenta' : 'Nueva cuenta'}</h2>
              <button onClick={resetAndClose} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-secondary)' }}><X size={16} /></button>
            </div>
            <form onSubmit={submit} className="flex flex-col gap-4">
              <div>
                <label className="label">Nombre *</label>
                <input className="input" placeholder="Ej: Bancolombia ahorros" value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Tipo</label>
                <select className="input" value={form.tipo} onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))}>
                  {Object.entries(TIPO_CUENTA_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Banco / Entidad</label>
                <input className="input" placeholder="Ej: Bancolombia, Nequi, Daviplata..." value={form.banco} onChange={e => setForm(f => ({ ...f, banco: e.target.value }))} />
              </div>
              <div>
                <label className="label">{isEditMode ? 'Saldo actual' : 'Saldo inicial'}</label>
                <input className="input" type="number" placeholder="0" value={form.saldo} onChange={e => setForm(f => ({ ...f, saldo: e.target.value }))} />
              </div>
              <CompartirToggle
                espacioId={form.espacioId}
                visibilidad={form.visibilidad}
                onChange={(espacioId, visibilidad) => setForm(f => ({ ...f, espacioId, visibilidad }))}
              />
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Guardando...' : isEditMode ? 'Guardar cambios' : 'Crear cuenta'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
