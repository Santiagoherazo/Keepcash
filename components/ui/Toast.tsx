'use client'
import { createContext, useContext, useState, useCallback, ReactNode } from 'react'
import { CheckCircle2, XCircle, Info, X } from 'lucide-react'

type ToastType = 'success' | 'error' | 'info'
interface ToastMsg { id: number; type: ToastType; message: string }

const ToastCtx = createContext<{ showToast: (type: ToastType, message: string) => void }>({ showToast: () => {} })

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMsg[]>([])

  const showToast = useCallback((type: ToastType, message: string) => {
    const id = Date.now()
    setToasts(prev => [...prev, { id, type, message }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500)
  }, [])

  const iconMap = {
    success: <CheckCircle2 size={15} style={{ color: 'var(--accent-emerald)' }} />,
    error: <XCircle size={15} style={{ color: 'var(--accent-rose)' }} />,
    info: <Info size={15} style={{ color: 'var(--accent-violet-light)' }} />,
  }

  const bgMap = {
    success: 'rgba(16,185,129,0.12)',
    error: 'rgba(244,63,94,0.12)',
    info: 'rgba(124,58,237,0.12)',
  }

  const borderMap = {
    success: 'rgba(16,185,129,0.25)',
    error: 'rgba(244,63,94,0.25)',
    info: 'rgba(124,58,237,0.25)',
  }

  return (
    <ToastCtx.Provider value={{ showToast }}>
      {children}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 w-full max-w-sm px-4 pointer-events-none">
        {toasts.map(t => (
          <div
            key={t.id}
            className="animate-toast-in flex items-center gap-3 px-4 py-3 rounded-2xl pointer-events-auto"
            style={{
              background: bgMap[t.type],
              backdropFilter: 'blur(16px)',
              border: `1px solid ${borderMap[t.type]}`,
              boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
            }}
          >
            {iconMap[t.type]}
            <span className="flex-1 text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t.message}</span>
            <button
              onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}
              style={{ color: 'var(--text-muted)' }}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export function useToast() { return useContext(ToastCtx) }
