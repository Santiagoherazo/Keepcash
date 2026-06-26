import { createServerClient } from '@/lib/supabase-server'
import { getRangeMes } from '@/lib/utils'
import EgresosClient from '@/components/ui/EgresosClient'
import { Transaccion } from '@/types'

export default async function EgresosPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { from, to } = getRangeMes()
  const { data: txs } = await supabase
    .from('transacciones').select('*, categoria:categorias(*), cuenta:cuentas(nombre)')
    .eq('user_id', user.id).eq('tipo', 'egreso')
    .gte('fecha', from).lte('fecha', to)
    .order('fecha', { ascending: false })

  return <EgresosClient userId={user.id} initialTxs={(txs || []) as Transaccion[]} />
}
