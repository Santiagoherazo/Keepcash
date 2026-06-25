'use client'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { fmt } from '@/lib/utils'

interface Props {
  historial: Array<{ mes: string; ingresos: number; egresos: number }>
  gastos: Array<{ nombre: string; color: string; total: number }>
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: '#131C2E',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 12,
      padding: '8px 12px',
      fontSize: 12,
      boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
    }}>
      <p style={{ color: '#94A3B8', marginBottom: 4, fontWeight: 600 }}>{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.fill, fontWeight: 700 }}>
          {p.dataKey === 'ingresos' ? 'Ingresos' : 'Egresos'}: {fmt(p.value)}
        </p>
      ))}
    </div>
  )
}

export default function ResumenCharts({ historial, gastos }: Props) {
  const totalGastos = gastos.reduce((a, g) => a + g.total, 0)
  const gastosConPct = gastos.map(g => ({ ...g, pct: totalGastos > 0 ? Math.round((g.total / totalGastos) * 100) : 0 }))

  return (
    <div className="flex flex-col gap-4">
      {historial.length > 0 && (
        <div className="card p-4">
          <div className="flex items-center justify-between mb-4">
            <p className="section-title">Últimos 6 meses</p>
            <div className="flex gap-3">
              <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#10B981' }}></span>
                Ingresos
              </span>
              <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: '#F43F5E' }}></span>
                Egresos
              </span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={150}>
            <BarChart data={historial} barGap={3} barSize={14}>
              <XAxis
                dataKey="mes"
                tick={{ fontSize: 10, fill: '#475569', fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis hide />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)', radius: 8 }} />
              <Bar dataKey="ingresos" fill="#10B981" radius={[6, 6, 2, 2]} />
              <Bar dataKey="egresos" fill="#F43F5E" radius={[6, 6, 2, 2]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {gastosConPct.length > 0 && (
        <div className="card p-4">
          <p className="section-title mb-4">Gastos por categoría</p>
          <div className="flex gap-4 items-center">
            <PieChart width={100} height={100}>
              <Pie
                data={gastosConPct}
                dataKey="total"
                cx={46}
                cy={46}
                innerRadius={26}
                outerRadius={46}
                paddingAngle={3}
                strokeWidth={0}
              >
                {gastosConPct.map((g, i) => <Cell key={i} fill={g.color} />)}
              </Pie>
            </PieChart>
            <div className="flex-1 flex flex-col gap-2">
              {gastosConPct.slice(0, 5).map((g, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: g.color }}></span>
                  <span className="text-xs flex-1 truncate" style={{ color: 'var(--text-secondary)' }}>{g.nombre}</span>
                  <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{g.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
