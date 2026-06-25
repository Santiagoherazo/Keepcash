'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase-client'
import { useToast } from '@/components/ui/Toast'

export default function AporteBtn({ metaId, aporteMensual, onAporte }: { metaId: string; aporteMensual: number; onAporte: (monto: number) => void }) {
  const [open, setOpen] = useState(false)
  const [monto, setMonto] = useState(String(aporteMensual))
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const { showToast } = useToast()

  async function aportar() {
    const montoNum = parseFloat(monto)
    if (!montoNum || montoNum <= 0) {
      showToast('error', 'Ingresa un monto válido')
      return
    }
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setLoading(false)
      showToast('error', 'Sesión expirada')
      return
    }
    const { error } = await supabase.from('aportes_meta').insert({
      user_id: user.id, meta_id: metaId, monto: montoNum, fecha: new Date().toISOString().split('T')[0]
    })
    setLoading(false)
    if (error) {
      showToast('error', 'No se pudo registrar el aporte: ' + error.message)
      return
    }
    showToast('success', 'Aporte registrado')
    onAporte(montoNum)
    setOpen(false)
    setMonto(String(aporteMensual))
  }

  if (!open) return (
    <button onClick={() => setOpen(true)} className="btn-secondary w-full text-blue-700">Registrar aporte</button>
  )

  return (
    <div className="flex gap-2">
      <input className="input flex-1" type="number" value={monto} onChange={e => setMonto(e.target.value)} placeholder="Monto" autoFocus />
      <button onClick={aportar} disabled={loading} className="btn-primary flex-shrink-0">{loading ? '...' : 'Aportar'}</button>
      <button onClick={() => setOpen(false)} className="btn-secondary flex-shrink-0">✕</button>
    </div>
  )
}
