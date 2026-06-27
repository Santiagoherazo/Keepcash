'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-client'
import { Users } from 'lucide-react'
import type { Espacio, Visibilidad } from '@/types'

interface Props {
  espacioId: string
  visibilidad: Visibilidad
  onChange: (espacioId: string, visibilidad: Visibilidad) => void
}

export default function CompartirToggle({ espacioId, visibilidad, onChange }: Props) {
  const [espacios, setEspacios] = useState<Espacio[]>([])
  const [loaded, setLoaded] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    supabase.from('miembros_espacio').select('espacio:espacios(*)').then(({ data }) => {
      const lista = (data || []).map((m: any) => m.espacio).filter(Boolean)
      setEspacios(lista)
      setLoaded(true)
    })
  }, [supabase])

  if (loaded && espacios.length === 0) return null

  return (
    <div className="rounded-xl p-3" style={{ background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)' }}>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={visibilidad === 'compartido'}
          onChange={e => onChange(espacioId, e.target.checked ? 'compartido' : 'privado')}
          className="w-4 h-4 rounded accent-purple-600"
        />
        <Users size={14} style={{ color: '#A78BFA' }} />
        <span className="text-sm font-medium" style={{ color: '#C4B5FD' }}>Compartir con un espacio</span>
      </label>
      {visibilidad === 'compartido' && (
        <select
          className="input mt-2"
          value={espacioId}
          onChange={e => onChange(e.target.value, 'compartido')}
        >
          <option value="">Selecciona un espacio</option>
          {espacios.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
      )}
    </div>
  )
}
