import { createServerClient } from '@/lib/supabase-server'
import { getRangeMes } from '@/lib/utils'
import IngresosClient from '@/components/ui/IngresosClient'
import { Transaccion } from '@/types'

export default async function IngresosPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { from, to } = getRangeMes()
  const { data: txs } = await supabase
    .from('transacciones').select('*, categoria:categorias(*), cuenta:cuentas(nombre)')
    .eq('user_id', user.id).eq('tipo', 'ingreso')
    .gte('fecha', from).lte('fecha', to)
    .order('fecha', { ascending: false })

  return <IngresosClient userId={user.id} initialTxs={(txs || []) as Transaccion[]} />
}
