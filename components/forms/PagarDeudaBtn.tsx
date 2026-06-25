'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase-client'
import { fmt } from '@/lib/utils'
import { useToast } from '@/components/ui/Toast'
import type { Deuda } from '@/types'

interface Props {
  deuda: Deuda
  cuota: number
  onPaid: (deudaActualizada: Partial<Deuda>) => void
}

export default function PagarDeudaBtn({ deuda, cuota, onPaid }: Props) {
  const [open, setOpen] = useState(false)
  const [tipoPago, setTipoPago] = useState<'cuota' | 'abono_capital'>('cuota')
  const [monto, setMonto] = useState(String(cuota))
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const { showToast } = useToast()

  function openDialog(tipo: 'cuota' | 'abono_capital') {
    setTipoPago(tipo)
    setMonto(tipo === 'cuota' ? String(cuota) : '')
    setOpen(true)
  }

  async function pagar() {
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
    const { error } = await supabase.from('pagos_deuda').insert({
      user_id: user.id,
      deuda_id: deuda.id,
      monto: montoNum,
      tipo_pago: tipoPago,
      fecha: new Date().toISOString().split('T')[0],
    })
    setLoading(false)
    if (error) {
      showToast('error', 'No se pudo registrar el pago: ' + error.message)
      return
    }

    const nuevoSaldo = Math.max(0, deuda.saldo_pendiente - montoNum)
    const nuevasCuotasPagadas = tipoPago === 'cuota'
      ? Math.min(deuda.cuotas_total, deuda.cuotas_pagadas + 1)
      : deuda.cuotas_pagadas

    showToast('success', tipoPago === 'cuota' ? 'Cuota registrada' : 'Abono a capital registrado')
    onPaid({ saldo_pendiente: nuevoSaldo, cuotas_pagadas: nuevasCuotasPagadas })
    setOpen(false)
    setMonto(String(cuota))
  }

  if (!open) return (
    <div className="flex gap-2">
      <button onClick={() => openDialog('cuota')} className="btn-secondary flex-1 text-amber-700">
        Registrar cuota
      </button>
      <button onClick={() => openDialog('abono_capital')} className="btn-secondary flex-1 text-blue-700">
        Abono a capital
      </button>
    </div>
  )

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-gray-500 font-medium">
        {tipoPago === 'cuota' ? 'Registrando pago de cuota' : 'Registrando abono a capital (no cuenta como cuota)'}
      </p>
      <div className="flex gap-2">
        <input className="input flex-1" type="number" value={monto} onChange={e => setMonto(e.target.value)} placeholder="Monto" autoFocus />
        <button onClick={pagar} disabled={loading} className="btn-primary flex-shrink-0">{loading ? '...' : 'Confirmar'}</button>
        <button onClick={() => setOpen(false)} className="btn-secondary flex-shrink-0">✕</button>
      </div>
    </div>
  )
}
