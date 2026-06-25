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
    <div className="bg-purple-50 dark:bg-purple-950/50 rounded-xl p-3">
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={visibilidad === 'compartido'}
          onChange={e => onChange(espacioId, e.target.checked ? 'compartido' : 'privado')}
          className="w-4 h-4 rounded accent-purple-600"
        />
        <Users size={14} className="text-purple-600 dark:text-purple-400" />
        <span className="text-sm text-purple-700 dark:text-purple-300 font-medium">Compartir con un espacio</span>
      </label>
      {visibilidad === 'compartido' && (
        <select
          className="input mt-2 !bg-white dark:!"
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
