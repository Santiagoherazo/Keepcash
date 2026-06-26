import { createServerClient } from '@/lib/supabase-server'
import CuentasList from '@/components/ui/CuentasList'
import { Cuenta } from '@/types'

export default async function CuentasPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data } = await supabase.from('cuentas').select('*').eq('user_id', user.id).eq('activa', true).order('tipo')
  const cuentas = (data || []) as Cuenta[]

  return <CuentasList userId={user.id} initialCuentas={cuentas} />
}
