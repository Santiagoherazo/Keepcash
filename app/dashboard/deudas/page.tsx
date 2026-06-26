import { createServerClient } from '@/lib/supabase-server'
import DeudasList from '@/components/ui/DeudasList'
import { Deuda } from '@/types'

export default async function DeudasPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data } = await supabase.from('deudas').select('*, cuenta_debito:cuentas(nombre)')
    .eq('user_id', user.id).eq('activa', true).order('created_at', { ascending: false })

  const deudas = (data || []) as Deuda[]

  return <DeudasList userId={user.id} initialDeudas={deudas} />
}
