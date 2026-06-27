'use client'
import { useState } from 'react'
import { useRealtimeTable } from '@/lib/useRealtimeTable'
import { createClient } from '@/lib/supabase-client'
import { fmt, getPorcentaje, calcMesesParaMeta } from '@/lib/utils'
import { MetaAhorro } from '@/types'
import { Pencil, Trash2 } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import MetaForm from '@/components/forms/MetaForm'
import AporteBtn from '@/components/forms/AporteBtn'

export default function MetasList({ userId, initialMetas }: { userId: string; initialMetas: MetaAhorro[] }) {
  const [metas, setMetas] = useRealtimeTable<MetaAhorro>('metas_ahorro', initialMetas, {
    filter: `user_id=eq.${userId}`,
    orderBy: { column: 'created_at', ascending: false },
  })
  const [editing, setEditing] = useState<MetaAhorro | null>(null)
  const [deleting, setDeleting] = useState<MetaAhorro | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const supabase = createClient()
  const { showToast } = useToast()

  const totalMeta = metas.reduce((a, m) => a + m.monto_meta, 0)
  const totalActual = metas.reduce((a, m) => a + m.monto_actual, 0)

  function handleCreated(nueva: MetaAhorro) {
    setMetas(prev => [nueva, ...prev])
  }

  function handleUpdated(actualizada: MetaAhorro) {
    setMetas(prev => prev.map(m => m.id === actualizada.id ? { ...actualizada, monto_actual: prev.find(p => p.id === actualizada.id)?.monto_actual ?? actualizada.monto_actual } : m))
    setEditing(null)
  }

  function handleAporte(metaId: string, monto: number) {
    setMetas(prev => prev.map(m => m.id === metaId ? { ...m, monto_actual: m.monto_actual + monto } : m))
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    const { error } = await supabase.from('metas_ahorro').update({ activa: false }).eq('id', deleting.id)
    setDeleteLoading(false)
    if (error) {
      showToast('error', 'No se pudo eliminar: ' + error.message)
      return
    }
    setMetas(prev => prev.filter(m => m.id !== deleting.id))
    showToast('success', 'Meta eliminada')
    setDeleting(null)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="hero-card p-5" style={{ background: 'linear-gradient(135deg, rgba(124,58,237,0.2) 0%, rgba(6,182,212,0.12) 100%)', border: '1px solid rgba(124,58,237,0.3)' }}>
        <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: 'rgba(167,139,250,0.7)', fontSize: '0.65rem', letterSpacing: '0.1em' }}>
          Total en metas
        </p>
        <p className="text-4xl font-black tracking-tighter mt-1" style={{ color: 'var(--accent-violet-light)', letterSpacing: '-0.04em' }}>{fmt(totalActual)}</p>
        <div className="progress-track mt-4" style={{ background: 'rgba(255,255,255,0.1)' }}>
          <div className="progress-fill" style={{ width: `${getPorcentaje(totalActual, totalMeta)}%`, background: 'linear-gradient(90deg, #7C3AED, #A78BFA)', boxShadow: '0 0 8px rgba(167,139,250,0.5)' }} />
        </div>
        <p className="text-xs mt-2" style={{ color: 'rgba(255,255,255,0.4)' }}>de {fmt(totalMeta)} en {metas.length} metas activas</p>
      </div>

      {metas.map(m => {
        const pct = getPorcentaje(m.monto_actual, m.monto_meta)
        const meses = calcMesesParaMeta(m.monto_meta, m.monto_actual, m.aporte_mensual)
        return (
          <div key={m.id} className="card p-4">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0" style={{ background: m.color + '22' }}>
                  🎯
                </div>
                <div className="min-w-0">
                  <p className="font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{m.nombre}</p>
                  {m.descripcion && <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{m.descripcion}</p>}
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <p className="text-sm font-bold mr-1" style={{ color: m.color }}>{pct}%</p>
                <button onClick={() => setEditing(m)} className="w-7 h-7 rounded-lg flex items-center justify-center hover:opacity-80 transition-colors" style={{ color: 'var(--text-muted)' }} aria-label="Editar meta">
                  <Pencil size={14} />
                </button>
                <button onClick={() => setDeleting(m)} className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors" style={{ color: 'var(--text-muted)' }} aria-label="Eliminar meta">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <div className="flex justify-between text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
              <span>{fmt(m.monto_actual)}</span>
              <span>Meta: {fmt(m.monto_meta)}</span>
            </div>
            <div className="progress-track mb-3">
              <div className="progress-fill" style={{ width: `${pct}%`, background: m.color }} />
            </div>

            <div className="grid grid-cols-3 gap-2 bg-transparent/50 rounded-xl p-3 mb-3">
              <div className="text-center">
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Restante</p>
                <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{fmt(m.monto_meta - m.monto_actual)}</p>
              </div>
              <div className="text-center" style={{ borderLeft: '1px solid rgba(255,255,255,0.08)', borderRight: '1px solid rgba(255,255,255,0.08)' }}>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Aporte/mes</p>
                <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{fmt(m.aporte_mensual)}</p>
              </div>
              <div className="text-center">
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Plazo est.</p>
                <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{meses === 0 ? '¡Lista!' : meses ? `${meses}m` : '–'}</p>
              </div>
            </div>

            {pct < 100 && <AporteBtn metaId={m.id} aporteMensual={m.aporte_mensual} onAporte={(monto) => handleAporte(m.id, monto)} />}
            {pct >= 100 && <div className="text-center text-sm font-semibold py-2" style={{ color: 'var(--accent-emerald-light)' }}>🎉 ¡Meta alcanzada!</div>}
          </div>
        )
      })}

      {metas.length === 0 && (
        <div className="card p-10 text-center">
          <p className="text-2xl mb-2">🎯</p>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Crea tu primera meta de ahorro</p>
        </div>
      )}

      <MetaForm onCreated={handleCreated} />

      {editing && (
        <MetaForm
          editingMeta={editing}
          onUpdated={handleUpdated}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title="Eliminar meta"
        message={`¿Seguro que quieres eliminar "${deleting?.nombre}"? Esta acción no se puede deshacer.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
        loading={deleteLoading}
      />
    </div>
  )
}
