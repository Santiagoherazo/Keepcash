'use client'
import { useState, useMemo } from 'react'
import { fmt, fmtCompact } from '@/lib/utils'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import ResumenCharts from '@/components/charts/ResumenCharts'
import TransaccionItem from '@/components/ui/TransaccionItem'
import QuickAdd from '@/components/forms/QuickAdd'
import { AlertTriangle, BarChart3, ArrowUpRight, Wallet, Target, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import { useAndroidWidget } from '@/lib/useAndroidWidget'
import type { Transaccion, Cuenta, Deuda, MetaAhorro, Presupuesto } from '@/types'

interface Props {
  initialTransacciones: Transaccion[]
  cuentas: Cuenta[]
  deudas: Deuda[]
  metas: MetaAhorro[]
  historial: Array<{ mes: string; ingresos: number; egresos: number }>
  presupuestos: Presupuesto[]
}

export default function DashboardClient({ initialTransacciones, cuentas, deudas, metas, historial, presupuestos }: Props) {
  const [txs, setTxs] = useState<Transaccion[]>(initialTransacciones)

  function handleSaved(tx: Transaccion) { setTxs(prev => [tx, ...prev]) }
  function handleDeleted(id: string) { setTxs(prev => prev.filter(t => t.id !== id)) }

  const ingresos = useMemo(() => txs.filter(t => t.tipo === 'ingreso').reduce((a, t) => a + t.monto, 0), [txs])
  const egresos = useMemo(() => txs.filter(t => t.tipo === 'egreso').reduce((a, t) => a + t.monto, 0), [txs])
  const balance = ingresos - egresos
  const patrimonio = cuentas.reduce((a, c) => a + c.saldo, 0)
  const totalDeudas = deudas.reduce((a, d) => a + d.saldo_pendiente, 0)
  const cuotasMes = deudas.reduce((a, d) => a + (d.valor_cuota_real || d.valor_cuota || 0) + (d.cuota_manejo || 0), 0)
  const totalAhorros = metas.reduce((a, m) => a + m.monto_actual, 0)
  const tasaAhorro = ingresos > 0 ? Math.round(((ingresos - egresos) / ingresos) * 100) : 0
  const mesActual = format(new Date(), 'MMMM yyyy', { locale: es })

  useAndroidWidget({ balance, ingresos, egresos })

  const gastosArr = useMemo(() => {
    const gastosCat: Record<string, { nombre: string; color: string; total: number }> = {}
    txs.filter(t => t.tipo === 'egreso').forEach(t => {
      const key = t.categoria_id || 'sin'
      if (!gastosCat[key]) gastosCat[key] = { nombre: t.categoria?.nombre || 'Sin categoría', color: t.categoria?.color || '#888', total: 0 }
      gastosCat[key].total += t.monto
    })
    return Object.values(gastosCat).sort((a, b) => b.total - a.total).slice(0, 8)
  }, [txs])

  const gastoPorCategoria = useMemo(() => {
    const map: Record<string, number> = {}
    txs.filter(t => t.tipo === 'egreso').forEach(t => {
      if (t.categoria_id) map[t.categoria_id] = (map[t.categoria_id] || 0) + t.monto
    })
    return map
  }, [txs])

  const presupuestosEnRiesgo = presupuestos.filter(p => {
    const gastado = gastoPorCategoria[p.categoria_id] || 0
    return p.monto > 0 && gastado / p.monto >= 0.9
  })

  const balancePositivo = balance >= 0

  return (
    <div className="flex flex-col gap-4">

      {/* === HERO BALANCE CARD === */}
      <div className="hero-card p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs font-600 uppercase tracking-widest capitalize mb-0.5" style={{ color: 'rgba(167,139,250,0.7)', fontSize: '0.65rem', fontWeight: 600, letterSpacing: '0.1em' }}>
              {mesActual}
            </p>
            <p className="text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>Balance del mes</p>
          </div>
          <div className="text-right">
            <p className="text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>Patrimonio neto</p>
            <p className="text-base font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>{fmtCompact(patrimonio - totalDeudas)}</p>
          </div>
        </div>

        <p
          className="text-4xl font-black tracking-tighter mb-4"
          style={{
            color: balancePositivo ? 'var(--accent-emerald-light)' : '#FDA4AF',
            letterSpacing: '-0.04em',
          }}
        >
          {balancePositivo ? '+' : ''}{fmt(balance)}
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div
            className="rounded-2xl p-3.5"
            style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.2)' }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <TrendingUp size={11} style={{ color: 'var(--accent-emerald)' }} />
              <p className="text-xs font-semibold" style={{ color: 'var(--accent-emerald)', letterSpacing: '0.03em' }}>Ingresos</p>
            </div>
            <p className="text-lg font-bold tracking-tight" style={{ color: 'var(--accent-emerald-light)' }}>{fmt(ingresos)}</p>
          </div>
          <div
            className="rounded-2xl p-3.5"
            style={{ background: 'rgba(244,63,94,0.12)', border: '1px solid rgba(244,63,94,0.2)' }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <TrendingUp size={11} style={{ color: 'var(--accent-rose)', transform: 'rotate(180deg)' }} />
              <p className="text-xs font-semibold" style={{ color: 'var(--accent-rose)', letterSpacing: '0.03em' }}>Egresos</p>
            </div>
            <p className="text-lg font-bold tracking-tight" style={{ color: '#FDA4AF' }}>{fmt(egresos)}</p>
          </div>
        </div>
      </div>

      {/* === BENTO METRICS GRID === */}
      <div className="grid grid-cols-2 gap-3">
        <div className="metric-card">
          <div className="flex items-center justify-between mb-1">
            <span className="metric-label">Cuentas</span>
            <Wallet size={13} style={{ color: 'var(--accent-cyan)' }} />
          </div>
          <span className="metric-value" style={{ color: 'var(--accent-cyan)' }}>{fmtCompact(patrimonio)}</span>
          <span className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{cuentas.length} activas</span>
        </div>

        <div className="metric-card">
          <div className="flex items-center justify-between mb-1">
            <span className="metric-label">Deudas</span>
            <CreditCardIcon />
          </div>
          <span className="metric-value" style={{ color: 'var(--accent-amber)' }}>{fmtCompact(totalDeudas)}</span>
          <span className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{fmt(cuotasMes)}/mes</span>
        </div>

        <div className="metric-card">
          <div className="flex items-center justify-between mb-1">
            <span className="metric-label">Ahorros</span>
            <Target size={13} style={{ color: 'var(--accent-violet-light)' }} />
          </div>
          <span className="metric-value" style={{ color: 'var(--accent-violet-light)' }}>{fmtCompact(totalAhorros)}</span>
          <span className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{metas.length} metas</span>
        </div>

        <div className="metric-card">
          <div className="flex items-center justify-between mb-1">
            <span className="metric-label">Tasa ahorro</span>
            <span
              className="text-xs font-bold rounded-full px-1.5 py-0.5"
              style={{
                background: tasaAhorro >= 20 ? 'rgba(16,185,129,0.2)' : tasaAhorro >= 0 ? 'rgba(245,158,11,0.2)' : 'rgba(244,63,94,0.2)',
                color: tasaAhorro >= 20 ? 'var(--accent-emerald)' : tasaAhorro >= 0 ? 'var(--accent-amber)' : 'var(--accent-rose)',
              }}
            >
              {tasaAhorro >= 20 ? '🎯' : tasaAhorro >= 0 ? '📊' : '⚠️'}
            </span>
          </div>
          <span
            className="metric-value"
            style={{ color: tasaAhorro >= 20 ? 'var(--accent-emerald-light)' : tasaAhorro >= 0 ? '#FCD34D' : '#FDA4AF' }}
          >
            {tasaAhorro}%
          </span>
          <span className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>del ingreso</span>
        </div>
      </div>

      {/* === PRESUPUESTOS === */}
      {presupuestos.length > 0 && (
        <Link href="/dashboard/presupuestos" className="card p-4 block" style={{ textDecoration: 'none' }}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: 'rgba(124,58,237,0.2)' }}>
                <BarChart3 size={13} style={{ color: 'var(--accent-violet-light)' }} />
              </div>
              <p className="section-title">Presupuestos</p>
            </div>
            <div className="flex items-center gap-2">
              {presupuestosEnRiesgo.length > 0 && (
                <div
                  className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold"
                  style={{ background: 'rgba(245,158,11,0.15)', color: 'var(--accent-amber)' }}
                >
                  <AlertTriangle size={10} />
                  {presupuestosEnRiesgo.length} en riesgo
                </div>
              )}
              <ArrowUpRight size={13} style={{ color: 'var(--text-muted)' }} />
            </div>
          </div>
          <div className="flex flex-col gap-3">
            {presupuestos.slice(0, 3).map(p => {
              const gastado = gastoPorCategoria[p.categoria_id] || 0
              const pct = p.monto > 0 ? Math.min(100, (gastado / p.monto) * 100) : 0
              const color = pct >= 100 ? '#F43F5E' : pct >= 70 ? '#F59E0B' : '#10B981'
              return (
                <div key={p.id}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>{p.categoria?.nombre}</span>
                    <span style={{ color: 'var(--text-muted)' }}>{fmt(gastado)} / {fmt(p.monto)}</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: color, boxShadow: `0 0 6px ${color}60` }} />
                  </div>
                </div>
              )
            })}
            {presupuestos.length > 3 && (
              <p className="text-xs text-center font-medium" style={{ color: 'var(--accent-violet-light)' }}>
                Ver todos ({presupuestos.length}) →
              </p>
            )}
          </div>
        </Link>
      )}

      {/* === CHARTS === */}
      <ResumenCharts historial={historial} gastos={gastosArr} />

      {/* === QUICK ADD === */}
      <QuickAdd onSaved={handleSaved} />

      {/* === RECENT TRANSACTIONS === */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-4">
          <p className="section-title">Últimos movimientos</p>
          <a
            href="/dashboard/movimientos"
            className="text-xs font-semibold transition-colors"
            style={{ color: 'var(--accent-violet-light)' }}
          >
            Ver todos →
          </a>
        </div>
        {txs.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-2xl mb-2">💸</p>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No hay movimientos este mes</p>
          </div>
        ) : (
          <div>
            {txs.slice(0, 8).map(t => <TransaccionItem key={t.id} tx={t} onDeleted={handleDeleted} showActions />)}
          </div>
        )}
      </div>
    </div>
  )
}

// Mini inline icon to avoid import issues
function CreditCardIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>
    </svg>
  )
}
