'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase-client'
import { Plus, X, AlertCircle } from 'lucide-react'
import { calcCuota, fmt, TIPO_DEUDA_LABELS } from '@/lib/utils'
import { useToast } from '@/components/ui/Toast'
import CompartirToggle from '@/components/ui/CompartirToggle'
import type { Cuenta, Deuda, Visibilidad } from '@/types'

interface Props {
  onCreated?: (deuda: Deuda) => void
  editingDeuda?: Deuda
  onUpdated?: (deuda: Deuda) => void
  onClose?: () => void
}

const emptyForm = {
  nombre: '', entidad: '', tipo: 'credito_consumo',
  saldo: '', tasa: '', cuotas: '', cuotaReal: '', cuotaManejo: '',
  diaPago: '', cuentaId: '', notas: '', espacioId: '', visibilidad: 'privado' as Visibilidad
}

export default function DeudaForm({ onCreated, editingDeuda, onUpdated, onClose }: Props) {
  const isEditMode = !!editingDeuda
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
    if (editingDeuda) {
      setForm({
        nombre: editingDeuda.nombre,
        entidad: editingDeuda.entidad,
        tipo: editingDeuda.tipo,
        saldo: String(editingDeuda.saldo_pendiente),
        tasa: String(editingDeuda.tasa_mensual),
        cuotas: String(editingDeuda.cuotas_total - editingDeuda.cuotas_pagadas),
        cuotaReal: editingDeuda.valor_cuota_real ? String(editingDeuda.valor_cuota_real) : '',
        cuotaManejo: editingDeuda.cuota_manejo ? String(editingDeuda.cuota_manejo) : '',
        diaPago: editingDeuda.dia_pago ? String(editingDeuda.dia_pago) : '',
        cuentaId: editingDeuda.cuenta_debito_id || '',
        notas: editingDeuda.notas || '',
        espacioId: editingDeuda.espacio_id || '',
        visibilidad: editingDeuda.visibilidad || 'privado',
      })
      setOpen(true)
    }
  }, [editingDeuda])

  const cuotaCalculada = form.saldo && form.cuotas
    ? calcCuota(parseFloat(form.saldo), parseFloat(form.tasa) || 0, parseInt(form.cuotas))
    : 0

  const cuotaRealNum = parseFloat(form.cuotaReal) || 0
  const diferencia = cuotaRealNum > 0 ? cuotaRealNum - cuotaCalculada : 0
  const diferenciaSignificativa = Math.abs(diferencia) > cuotaCalculada * 0.05 && cuotaRealNum > 0

  function resetAndClose() {
    setForm(emptyForm)
    setOpen(false)
    if (onClose) onClose()
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.nombre.trim() || !form.entidad.trim() || !form.saldo) {
      showToast('error', 'Completa nombre, entidad y saldo')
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

    const saldoNum = parseFloat(form.saldo)
    const cuotasNum = parseInt(form.cuotas) || 1
    const cuotaFinal = cuotaRealNum > 0 ? cuotaRealNum : cuotaCalculada

    if (isEditMode && editingDeuda) {
      const payload = {
        nombre: form.nombre.trim(),
        entidad: form.entidad.trim(),
        tipo: form.tipo,
        tasa_mensual: parseFloat(form.tasa) || 0,
        valor_cuota: Math.round(cuotaCalculada),
        valor_cuota_real: cuotaRealNum > 0 ? cuotaRealNum : null,
        cuota_manejo: parseFloat(form.cuotaManejo) || 0,
        dia_pago: parseInt(form.diaPago) || null,
        cuenta_debito_id: form.cuentaId || null,
        notas: form.notas || null,
        espacio_id: form.visibilidad === 'compartido' ? form.espacioId : null,
        visibilidad: form.visibilidad,
      }
      const { data, error } = await supabase.from('deudas').update(payload).eq('id', editingDeuda.id).select().single()
      setLoading(false)
      if (error) {
        showToast('error', 'No se pudo actualizar: ' + error.message)
        return
      }
      showToast('success', 'Deuda actualizada')
      if (onUpdated && data) onUpdated(data as Deuda)
      resetAndClose()
    } else {
      const payload = {
        user_id: user.id,
        nombre: form.nombre.trim(),
        entidad: form.entidad.trim(),
        tipo: form.tipo,
        saldo_inicial: saldoNum,
        saldo_pendiente: saldoNum,
        tasa_mensual: parseFloat(form.tasa) || 0,
        cuotas_total: cuotasNum,
        cuotas_pagadas: 0,
        valor_cuota: Math.round(cuotaCalculada),
        valor_cuota_real: cuotaRealNum > 0 ? cuotaRealNum : null,
        cuota_manejo: parseFloat(form.cuotaManejo) || 0,
        dia_pago: parseInt(form.diaPago) || null,
        cuenta_debito_id: form.cuentaId || null,
        notas: form.notas || null,
        espacio_id: form.visibilidad === 'compartido' ? form.espacioId : null,
        visibilidad: form.visibilidad,
      }
      const { data, error } = await supabase.from('deudas').insert(payload).select().single()
      setLoading(false)
      if (error) {
        showToast('error', 'No se pudo crear la deuda: ' + error.message)
        return
      }
      showToast('success', 'Deuda creada')
      if (onCreated && data) onCreated(data as Deuda)
      resetAndClose()
    }
  }

  return (
    <>
      {!isEditMode && (
        <button onClick={() => setOpen(true)} className="btn-primary flex items-center gap-2 justify-center">
          <Plus size={16} /> Agregar deuda
        </button>
      )}

      {open && (
        <div className="modal-overlay" onClick={resetAndClose}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{isEditMode ? 'Editar deuda' : 'Nueva deuda'}</h2>
              <button onClick={resetAndClose} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-secondary)' }}><X size={16} /></button>
            </div>
            <form onSubmit={submit} className="flex flex-col gap-4">
              <div>
                <label className="label">Nombre *</label>
                <input className="input" placeholder="Ej: Tarjeta Bancolombia" value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Entidad *</label>
                  <input className="input" placeholder="Ej: Bancolombia" value={form.entidad} onChange={e => setForm(f => ({ ...f, entidad: e.target.value }))} required />
                </div>
                <div>
                  <label className="label">Tipo</label>
                  <select className="input" value={form.tipo} onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))}>
                    {Object.entries(TIPO_DEUDA_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">{isEditMode ? 'Saldo pendiente actual *' : 'Saldo / monto de la compra *'}</label>
                <input className="input" type="number" placeholder="0" value={form.saldo} onChange={e => setForm(f => ({ ...f, saldo: e.target.value }))} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Tasa mensual %</label>
                  <input className="input" type="number" step="0.01" placeholder="1.8" value={form.tasa} onChange={e => setForm(f => ({ ...f, tasa: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Cuotas {isEditMode ? 'restantes' : 'totales'}</label>
                  <input className="input" type="number" placeholder="12" value={form.cuotas} onChange={e => setForm(f => ({ ...f, cuotas: e.target.value }))} />
                </div>
              </div>

              {cuotaCalculada > 0 && (
                <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.25)' }}>
                  <p className="text-xs font-medium" style={{ color: '#F59E0B' }}>Cuota calculada por la app</p>
                  <p className="text-xl font-bold mt-0.5" style={{ color: '#FCD34D' }}>{fmt(cuotaCalculada)}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'rgba(245,158,11,0.7)' }}>Total estimado: {fmt(cuotaCalculada * parseInt(form.cuotas || '0'))}</p>
                </div>
              )}

              <div>
                <label className="label">Cuota real que te cobra el banco (opcional)</label>
                <input className="input" type="number" placeholder="Déjalo vacío para usar el cálculo de arriba" value={form.cuotaReal} onChange={e => setForm(f => ({ ...f, cuotaReal: e.target.value }))} />
              </div>

              {diferenciaSignificativa && (
                <div className="flex items-start gap-2 rounded-xl p-3" style={{ background: 'rgba(234,88,12,0.1)', border: '1px solid rgba(234,88,12,0.3)' }}>
                  <AlertCircle size={16} className="text-orange-600 flex-shrink-0 mt-0.5" />
                  <p className="text-xs" style={{ color: '#FB923C' }}>
                    Hay una diferencia de <strong>{fmt(Math.abs(diferencia))}</strong> entre lo que calculamos y lo que registraste.
                    Esto puede ser por seguros, cuota de manejo incluida en la cuota, u otros cargos del banco — es normal, solo es una referencia.
                  </p>
                </div>
              )}

              <div>
                <label className="label">Cuota de manejo mensual (opcional)</label>
                <input className="input" type="number" placeholder="0 si no cobra" value={form.cuotaManejo} onChange={e => setForm(f => ({ ...f, cuotaManejo: e.target.value }))} />
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Si tu tarjeta no cobra cuota de manejo, déjalo en 0 o vacío.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Día de pago</label>
                  <input className="input" type="number" min="1" max="31" placeholder="15" value={form.diaPago} onChange={e => setForm(f => ({ ...f, diaPago: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Cuenta débito</label>
                  <select className="input" value={form.cuentaId} onChange={e => setForm(f => ({ ...f, cuentaId: e.target.value }))}>
                    <option value="">Ninguna</option>
                    {cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Notas</label>
                <textarea className="input resize-none" rows={2} value={form.notas} onChange={e => setForm(f => ({ ...f, notas: e.target.value }))} />
              </div>
              <CompartirToggle
                espacioId={form.espacioId}
                visibilidad={form.visibilidad}
                onChange={(espacioId, visibilidad) => setForm(f => ({ ...f, espacioId, visibilidad }))}
              />
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Guardando...' : isEditMode ? 'Guardar cambios' : 'Guardar deuda'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
