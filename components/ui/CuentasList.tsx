'use client'
import { useState } from 'react'
import { useRealtimeTable } from '@/lib/useRealtimeTable'
import { createClient } from '@/lib/supabase-client'
import { fmt, TIPO_CUENTA_LABELS, CUENTA_COLORS } from '@/lib/utils'
import { Cuenta } from '@/types'
import { Landmark, CreditCard, PiggyBank, TrendingUp, Wallet, Building, Pencil, Trash2 } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import CuentaForm from '@/components/forms/CuentaForm'

const ICONS: Record<string, any> = {
  ahorros: PiggyBank, corriente: Building, tarjeta_credito: CreditCard,
  cdt: TrendingUp, efectivo: Wallet, inversion: TrendingUp,
}

export default function CuentasList({ userId, initialCuentas }: { userId: string; initialCuentas: Cuenta[] }) {
  const [cuentas, setCuentas] = useRealtimeTable<Cuenta>('cuentas', initialCuentas, {
    filter: `user_id=eq.${userId}`,
    orderBy: { column: 'nombre', ascending: true },
  })
  const [editing, setEditing] = useState<Cuenta | null>(null)
  const [deleting, setDeleting] = useState<Cuenta | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const supabase = createClient()
  const { showToast } = useToast()

  const patrimonio = cuentas.reduce((a, c) => a + c.saldo, 0)
  const byTipo = cuentas.reduce((acc, c) => {
    acc[c.tipo] = acc[c.tipo] || []
    acc[c.tipo].push(c)
    return acc
  }, {} as Record<string, Cuenta[]>)

  function handleCreated(nueva: Cuenta) { setCuentas(prev => [...prev, nueva]) }
  function handleUpdated(actualizada: Cuenta) {
    setCuentas(prev => prev.map(c => c.id === actualizada.id ? actualizada : c))
    setEditing(null)
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    const { error } = await supabase.from('cuentas').update({ activa: false }).eq('id', deleting.id)
    setDeleteLoading(false)
    if (error) { showToast('error', 'No se pudo eliminar: ' + error.message); return }
    setCuentas(prev => prev.filter(c => c.id !== deleting.id))
    showToast('success', 'Cuenta eliminada')
    setDeleting(null)
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Patrimonio Hero */}
      <div className="hero-card p-5">
        <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: 'rgba(167,139,250,0.7)', fontSize: '0.65rem', letterSpacing: '0.1em' }}>
          Patrimonio total
        </p>
        <p className="text-4xl font-black tracking-tighter mt-1" style={{ color: 'var(--text-primary)', letterSpacing: '-0.04em' }}>
          {fmt(patrimonio)}
        </p>
        <p className="text-xs mt-1.5" style={{ color: 'rgba(255,255,255,0.35)' }}>{cuentas.length} cuentas activas</p>
      </div>

      {Object.entries(byTipo).map(([tipo, lista]) => {
        const Icon = ICONS[tipo] || Landmark
        const color = CUENTA_COLORS[tipo] || '#888'
        const subtotal = lista.reduce((a, c) => a + c.saldo, 0)
        return (
          <div key={tipo} className="card p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: color + '22', border: `1px solid ${color}33` }}>
                  <Icon size={15} style={{ color }} />
                </div>
                <p className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>{TIPO_CUENTA_LABELS[tipo]}</p>
              </div>
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{fmt(subtotal)}</p>
            </div>

            {lista.map(c => (
              <div key={c.id} className="list-item group">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{c.nombre}</p>
                  {c.banco && <p className="text-xs truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>{c.banco}</p>}
                </div>
                <p
                  className="text-sm font-bold flex-shrink-0"
                  style={{ color: c.saldo >= 0 ? 'var(--text-primary)' : 'var(--accent-rose)' }}
                >
                  {fmt(c.saldo)}
                </p>
                <div className="flex gap-1 flex-shrink-0 ml-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => setEditing(c)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center transition-all"
                    style={{ color: 'var(--text-muted)' }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(124,58,237,0.15)'; e.currentTarget.style.color = 'var(--accent-violet-light)' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}
                    aria-label="Editar"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={() => setDeleting(c)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center transition-all"
                    style={{ color: 'var(--text-muted)' }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(244,63,94,0.12)'; e.currentTarget.style.color = 'var(--accent-rose)' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}
                    aria-label="Eliminar"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      })}

      {cuentas.length === 0 && (
        <div className="card p-10 text-center">
          <p className="text-2xl mb-2">🏦</p>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Agrega tu primera cuenta</p>
        </div>
      )}

      <CuentaForm onCreated={handleCreated} />

      {editing && (
        <CuentaForm editingCuenta={editing} onUpdated={handleUpdated} onClose={() => setEditing(null)} />
      )}

      <ConfirmDialog
        open={!!deleting}
        title="Eliminar cuenta"
        message={`¿Seguro que quieres eliminar "${deleting?.nombre}"? Esta acción no se puede deshacer.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
        loading={deleteLoading}
      />
    </div>
  )
}
