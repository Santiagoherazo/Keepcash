import { createServerClient } from '@/lib/supabase-server'
import EspaciosClient from '@/components/ui/EspaciosClient'
import type { Espacio, MiembroEspacio } from '@/types'

export default async function EspaciosPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: membresias } = await supabase
    .from('miembros_espacio')
    .select('*, espacio:espacios(*)')
    .eq('user_id', user.id)

  const espacios = (membresias || [])
    .map((m: any) => ({ ...m.espacio, miRol: m.rol }))
    .filter(Boolean) as (Espacio & { miRol: string })[]

  return <EspaciosClient initialEspacios={espacios} />
}
