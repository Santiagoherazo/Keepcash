import { createServerClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import DependienteClient from '@/components/ui/DependienteClient'
import type { Transaccion, MiembroEspacio } from '@/types'

export default async function DependientePage({ params }: { params: { id: string; userId: string } }) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  // Confirma que quien entra es admin de este espacio
  const { data: miMembresia } = await supabase
    .from('miembros_espacio').select('*').eq('espacio_id', params.id).eq('user_id', user.id).single()
  if (!miMembresia || miMembresia.rol !== 'admin') redirect(`/dashboard/espacios/${params.id}`)

  // FIX: antes se hacía .select('*, perfil:perfiles(*)') aquí mismo. Ese join
  // anidado contra "perfiles" queda sujeto al RLS de esa tabla evaluado DENTRO
  // de esta query (mismo problema descrito en supabase/fix_perfiles_rls.sql),
  // y PostgREST descartaba la fila completa en vez de fallar con error: miembroDep
  // llegaba null y esta página redirigía siempre, aunque el dependiente existiera.
  // Solución: igual que en app/dashboard/espacios/[id]/page.tsx, separamos el
  // query a "perfiles" y lo combinamos en memoria.
  const { data: miembroDep } = await supabase
    .from('miembros_espacio').select('*')
    .eq('espacio_id', params.id).eq('user_id', params.userId).single()
  if (!miembroDep || miembroDep.rol !== 'dependiente') redirect(`/dashboard/espacios/${params.id}`)

  const { data: perfilDep } = await supabase
    .from('perfiles').select('id, nombre').eq('id', params.userId).single()

  const miembroConPerfil = {
    ...miembroDep,
    perfil: { nombre: perfilDep?.nombre || 'Usuario' },
  } as MiembroEspacio

  const { data: transacciones } = await supabase
    .from('transacciones').select('*, categoria:categorias(*)')
    .eq('user_id', params.userId)
    .order('fecha', { ascending: false })
    .limit(50)

  return (
    <DependienteClient
      espacioId={params.id}
      miembro={miembroConPerfil}
      initialTransacciones={(transacciones || []) as Transaccion[]}
    />
  )
}
