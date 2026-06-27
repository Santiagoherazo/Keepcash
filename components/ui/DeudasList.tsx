'use client'
import { useState } from 'react'
import { useRealtimeTable } from '@/lib/useRealtimeTable'
import { createClient } from '@/lib/supabase-client'
import { fmt, TIPO_DEUDA_LABELS } from '@/lib/utils'
import { Deuda } from '@/types'
import { Pencil, Trash2 } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import DeudaForm from '@/components/forms/DeudaForm'
import PagarDeudaBtn from '@/components/forms/PagarDeudaBtn'

export default function DeudasList({ userId, initialDeudas }: { userId: string; initialDeudas: Deuda[] }) {
  const [deudas, setDeudas] = useRealtimeTable<Deuda>('deudas', initialDeudas, {
    filter: `user_id=eq.${userId}`,
    orderBy: { column: 'created_at', ascending: false },
  })
  const [editing, setEditing] = useState<Deuda | null>(null)
  const [deleting, setDeleting] = useState<Deuda | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const supabase = createClient()
  const { showToast } = useToast()

  const totalPendiente = deudas.reduce((a, d) => a + d.saldo_pendiente, 0)
  const totalCuotas = deudas.reduce((a, d) => a + (d.valor_cuota_real || d.valor_cuota || 0) + (d.cuota_manejo || 0), 0)

  function handleCreated(nueva: Deuda) {
    setDeudas(prev => [nueva, ...prev])
  }

  function handleUpdated(actualizada: Deuda) {
    setDeudas(prev => prev.map(d => d.id === actualizada.id ? actualizada : d))
    setEditing(null)
  }

  function handlePaid(deudaId: string, cambios: Partial<Deuda>) {
    setDeudas(prev => prev.map(d => d.id === deudaId ? { ...d, ...cambios } : d))
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    const { error } = await supabase.from('deudas').update({ activa: false }).eq('id', deleting.id)
    setDeleteLoading(false)
    if (error) {
      showToast('error', 'No se pudo eliminar: ' + error.message)
      return
    }
    setDeudas(prev => prev.filter(d => d.id !== deleting.id))
    showToast('success', 'Deuda eliminada')
    setDeleting(null)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="hero-card p-5" style={{ background: 'linear-gradient(135deg, rgba(245,158,11,0.18) 0%, rgba(239,68,68,0.12) 100%)', border: '1px solid rgba(245,158,11,0.3)' }}>
        <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: 'rgba(252,211,77,0.7)', fontSize: '0.65rem', letterSpacing: '0.1em' }}>
          Total deuda pendiente
        </p>
        <p className="text-4xl font-black tracking-tighter mt-1" style={{ color: '#FCD34D', letterSpacing: '-0.04em' }}>{fmt(totalPendiente)}</p>
        <div className="flex gap-6 mt-4">
          <div>
            <p className="text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>Cuotas este mes</p>
            <p className="text-base font-bold mt-0.5" style={{ color: '#FDA4AF' }}>{fmt(totalCuotas)}</p>
          </div>
          <div>
            <p className="text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>Obligaciones</p>
            <p className="text-base font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>{deudas.length}</p>
          </div>
        </div>
      </div>

      {deudas.map(d => {
        const pct = d.saldo_inicial > 0 ? Math.round(((d.saldo_inicial - d.saldo_pendiente) / d.saldo_inicial) * 100) : 0
        const cuotasRestantes = d.cuotas_total - d.cuotas_pagadas
        const cuotaMostrar = d.valor_cuota_real || d.valor_cuota || 0
        const tieneCuotaManejo = (d.cuota_manejo || 0) > 0
        return (
          <div key={d.id} className="card p-4" style={{ borderLeft: '3px solid rgba(245,158,11,0.5)' }}>
            <div className="flex justify-between items-start mb-3">
              <div className="min-w-0">
                <p className="font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{d.nombre}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{TIPO_DEUDA_LABELS[d.tipo]} · paga día {d.dia_pago || '–'}</p>
              </div>
              <div className="flex items-start gap-1 flex-shrink-0">
                <div className="text-right mr-1">
                  <p className="text-lg font-bold" style={{ color: '#FCD34D' }}>{fmt(d.saldo_pendiente)}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>pendiente</p>
                </div>
                <button onClick={() => setEditing(d)} className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors" style={{ color: 'var(--text-muted)' }} aria-label="Editar deuda">
                  <Pencil size={14} />
                </button>
                <button onClick={() => setDeleting(d)} className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors" style={{ color: 'var(--text-muted)' }} aria-label="Eliminar deuda">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <div className="progress-track mb-2">
              <div className="progress-fill" style={{ width: `${pct}%`, background: '#F59E0B' }} />
            </div>
            <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>{pct}% pagado de {fmt(d.saldo_inicial)}</p>

            <div className="grid grid-cols-3 gap-2 text-center rounded-xl p-3 mb-2" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Cuota</p>
                <p className="text-sm font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>{cuotaMostrar ? fmt(cuotaMostrar) : '–'}</p>
              </div>
              <div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Tasa</p>
                <p className="text-sm font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>{d.tasa_mensual}% m.</p>
              </div>
              <div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Cuotas rest.</p>
                <p className="text-sm font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>{cuotasRestantes}</p>
              </div>
            </div>

            {d.valor_cuota_real && d.valor_cuota && Math.abs(d.valor_cuota_real - d.valor_cuota) > d.valor_cuota * 0.02 && (
              <p className="text-xs text-orange-600 mb-2">
                ℹ️ Cuota calculada: {fmt(d.valor_cuota)} · registraste {fmt(d.valor_cuota_real)}
              </p>
            )}

            {tieneCuotaManejo && (
              <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
                + Cuota de manejo: <strong>{fmt(d.cuota_manejo!)}</strong>/mes
              </p>
            )}

            <PagarDeudaBtn deuda={d} cuota={cuotaMostrar} onPaid={(cambios) => handlePaid(d.id, cambios)} />
          </div>
        )
      })}

      {deudas.length === 0 && (
        <div className="card p-8 text-center">
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No tienes deudas registradas</p>
        </div>
      )}

      <DeudaForm onCreated={handleCreated} />

      {editing && (
        <DeudaForm
          editingDeuda={editing}
          onUpdated={handleUpdated}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title="Eliminar deuda"
        message={`¿Seguro que quieres eliminar "${deleting?.nombre}"? El historial de pagos se conservará pero la deuda dejará de mostrarse.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
        loading={deleteLoading}
      />
    </div>
  )
}
