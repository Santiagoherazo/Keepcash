'use client'
import { AlertTriangle, Loader2 } from 'lucide-react'

interface Props {
  open: boolean
  title: string
  message: string
  onConfirm: () => void
  onCancel: () => void
  loading?: boolean
}

export default function ConfirmDialog({ open, title, message, onConfirm, onCancel, loading }: Props) {
  if (!open) return null
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div
        className="absolute inset-0 flex items-center justify-center px-4"
        onClick={onCancel}
      >
        <div
          className="rounded-3xl p-6 w-full max-w-sm"
          style={{
            background: '#131C2E',
            border: '1px solid rgba(244,63,94,0.2)',
            boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
          }}
          onClick={e => e.stopPropagation()}
        >
          <div className="flex items-center gap-3 mb-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(244,63,94,0.12)' }}
            >
              <AlertTriangle size={18} style={{ color: 'var(--accent-rose)' }} />
            </div>
            <h3 className="font-bold" style={{ color: 'var(--text-primary)' }}>{title}</h3>
          </div>
          <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>{message}</p>
          <div className="flex gap-3">
            <button onClick={onCancel} className="btn-secondary flex-1">Cancelar</button>
            <button
              onClick={onConfirm}
              disabled={loading}
              className="btn-danger flex-1 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : null}
              Eliminar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
