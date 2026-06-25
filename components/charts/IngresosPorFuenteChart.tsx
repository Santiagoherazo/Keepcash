'use client'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { fmt } from '@/lib/utils'

interface Props { data: Array<{ fuente: string; total: number }> }

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: '#131C2E',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 10,
      padding: '6px 10px',
      fontSize: 12,
    }}>
      <p style={{ color: '#94A3B8', marginBottom: 2 }}>{label}</p>
      <p style={{ color: '#6EE7B7', fontWeight: 700 }}>{fmt(payload[0].value)}</p>
    </div>
  )
}

export default function IngresosPorFuenteChart({ data }: Props) {
  if (!data.length) return null
  return (
    <div className="card p-4">
      <p className="section-title mb-4">Por fuente de ingreso</p>
      <ResponsiveContainer width="100%" height={140}>
        <BarChart data={data} barSize={18}>
          <XAxis dataKey="fuente" tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
          <YAxis hide />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
          <Bar dataKey="total" fill="#10B981" radius={[6, 6, 2, 2]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
