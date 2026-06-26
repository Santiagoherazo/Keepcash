import { createServerClient } from '@/lib/supabase-server'
import MovimientosClient from '@/components/ui/MovimientosClient'
import { Transaccion } from '@/types'
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns'
import { es } from 'date-fns/locale'

export default async function MovimientosPage({ searchParams }: { searchParams: { mes?: string; tipo?: string } }) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const offset = parseInt(searchParams.mes || '0')
  const tipoFilter = searchParams.tipo || 'todos'

  const date = subMonths(new Date(), offset)
  const from = format(startOfMonth(date), 'yyyy-MM-dd')
  const to = format(endOfMonth(date), 'yyyy-MM-dd')
  const mesLabel = format(date, 'MMMM yyyy', { locale: es })

  let query = supabase.from('transacciones')
    .select('*, categoria:categorias(*), cuenta:cuentas(nombre)')
    .eq('user_id', user.id).gte('fecha', from).lte('fecha', to)
    .order('fecha', { ascending: false })

  if (tipoFilter !== 'todos') query = query.eq('tipo', tipoFilter)

  const { data: txs } = await query

  return (
    <MovimientosClient
      userId={user.id}
      initialTxs={(txs || []) as Transaccion[]}
      offset={offset}
      tipoFilter={tipoFilter}
      mesLabel={mesLabel}
      rangeFrom={from}
      rangeTo={to}
    />
  )
}
