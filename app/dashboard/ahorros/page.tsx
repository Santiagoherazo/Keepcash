import { createServerClient } from '@/lib/supabase-server'
import MetasList from '@/components/ui/MetasList'
import { MetaAhorro } from '@/types'

export default async function AhorrosPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data } = await supabase.from('metas_ahorro').select('*, cuenta:cuentas(nombre)')
    .eq('user_id', user.id).eq('activa', true).order('created_at', { ascending: false })

  const metas = (data || []) as MetaAhorro[]

  return <MetasList userId={user.id} initialMetas={metas} />
}
