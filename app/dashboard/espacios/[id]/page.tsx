import { createServerClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import EspacioDetalleClient from '@/components/ui/EspacioDetalleClient'
import type { Espacio, MiembroEspacio, Deuda, MetaAhorro, Transaccion } from '@/types'

export default async function EspacioDetallePage({ params }: { params: { id: string } }) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: espacio } = await supabase
    .from('espacios').select('*').eq('id', params.id).single()
  if (!espacio) redirect('/dashboard/espacios')

  // soyAdmin: calculado directamente desde admin_id en espacios
  // NO depende del join con perfiles ni con miembros_espacio
  const soyAdmin = espacio.admin_id === user.id

  // Miembros: query sin join a perfiles para evitar fallo silencioso de RLS
  const { data: miembros } = await supabase
    .from('miembros_espacio')
    .select('*')
    .eq('espacio_id', params.id)
    .order('created_at')

  // Perfiles: query separada para los user_ids de los miembros
  const userIds = (miembros || []).map((m: any) => m.user_id)
  const { data: perfiles } = userIds.length > 0
    ? await supabase.from('perfiles').select('id, nombre').in('id', userIds)
    : { data: [] }

  // Combinamos manualmente sin depender del join de Supabase
  const perfilMap: Record<string, string> = {}
  ;(perfiles || []).forEach((p: any) => { perfilMap[p.id] = p.nombre })

  const miembrosConPerfil = (miembros || []).map((m: any) => ({
    ...m,
    perfil: { nombre: perfilMap[m.user_id] || 'Usuario' }
  })) as MiembroEspacio[]

  const [{ data: deudas }, { data: metas }, { data: transacciones }] = await Promise.all([
    supabase.from('deudas').select('*')
      .eq('espacio_id', params.id).eq('visibilidad', 'compartido').eq('activa', true),
    supabase.from('metas_ahorro').select('*')
      .eq('espacio_id', params.id).eq('visibilidad', 'compartido').eq('activa', true),
    supabase.from('transacciones').select('*, categoria:categorias(*)')
      .eq('espacio_id', params.id).eq('visibilidad', 'compartido')
      .order('fecha', { ascending: false }).limit(20),
  ])

  return (
    <EspacioDetalleClient
      espacio={espacio as Espacio}
      initialMiembros={miembrosConPerfil}
      soyAdmin={soyAdmin}
      miUserId={user.id}
      deudasCompartidas={(deudas || []) as Deuda[]}
      metasCompartidas={(metas || []) as MetaAhorro[]}
      transaccionesCompartidas={(transacciones || []) as Transaccion[]}
    />
  )
}
