'use client'
import { useState } from 'react'
import { Transaccion } from '@/types'
import { fmt } from '@/lib/utils'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase-client'
import { useToast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

interface Props {
  tx: Transaccion
  onDeleted?: (id: string) => void
  showActions?: boolean
}

export default function TransaccionItem({ tx, onDeleted, showActions = false }: Props) {
  const isIngreso = tx.tipo === 'ingreso'
  const [confirming, setConfirming] = useState(false)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const { showToast } = useToast()

  async function confirmDelete() {
    setLoading(true)
    const { error } = await supabase.from('transacciones').delete().eq('id', tx.id)
    setLoading(false)
    if (error) {
      showToast('error', 'No se pudo eliminar: ' + error.message)
      return
    }
    showToast('success', 'Movimiento eliminado')
    setConfirming(false)
    if (onDeleted) onDeleted(tx.id)
  }

  return (
    <div className="list-item group">
      {/* Icon */}
      <div
        className="icon-circle flex-shrink-0"
        style={{
          background: isIngreso ? 'rgba(16,185,129,0.12)' : 'rgba(244,63,94,0.1)',
          border: `1px solid ${isIngreso ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)'}`,
        }}
      >
        <span
          className="text-sm font-bold"
          style={{ color: isIngreso ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}
        >
          {isIngreso ? '↓' : '↑'}
        </span>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{tx.concepto}</p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
          {tx.categoria?.nombre || 'Sin categoría'}
          <span className="mx-1 opacity-40">·</span>
          {format(parseISO(tx.fecha), "d MMM", { locale: es })}
        </p>
      </div>

      {/* Amount */}
      <div className="text-right flex-shrink-0">
        <p
          className="text-sm font-bold"
          style={{ color: isIngreso ? 'var(--accent-emerald-light)' : '#FDA4AF' }}
        >
          {isIngreso ? '+' : '-'}{fmt(tx.monto)}
        </p>
        {tx.cuenta && (
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{tx.cuenta.nombre}</p>
        )}
      </div>

      {/* Delete */}
      {showActions && (
        <button
          onClick={() => setConfirming(true)}
          className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ml-1 opacity-0 group-hover:opacity-100 transition-all"
          style={{ color: 'var(--text-muted)' }}
          onMouseEnter={e => {
            e.currentTarget.style.background = 'rgba(244,63,94,0.12)'
            e.currentTarget.style.color = 'var(--accent-rose)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'transparent'
            e.currentTarget.style.color = 'var(--text-muted)'
          }}
          aria-label="Eliminar movimiento"
        >
          <Trash2 size={13} />
        </button>
      )}

      <ConfirmDialog
        open={confirming}
        title="Eliminar movimiento"
        message={`¿Eliminar "${tx.concepto}" por ${fmt(tx.monto)}?`}
        onConfirm={confirmDelete}
        onCancel={() => setConfirming(false)}
        loading={loading}
      />
    </div>
  )
}
