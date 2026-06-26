import { createServerClient } from '@/lib/supabase-server'
import { getRangeMes } from '@/lib/utils'
import DashboardClient from '@/components/ui/DashboardClient'
import { Transaccion, Presupuesto } from '@/types'

export default async function DashboardPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { from, to } = getRangeMes()
  const mes = new Date().getMonth() + 1
  const anio = new Date().getFullYear()

  const [
    { data: transacciones },
    { data: cuentas },
    { data: deudas },
    { data: metas },
    { data: presupuestos },
  ] = await Promise.all([
    supabase.from('transacciones').select('*, categoria:categorias(*), cuenta:cuentas(nombre)')
      .eq('user_id', user.id).gte('fecha', from).lte('fecha', to)
      .order('fecha', { ascending: false }),
    supabase.from('cuentas').select('*').eq('user_id', user.id).eq('activa', true),
    supabase.from('deudas').select('*').eq('user_id', user.id).eq('activa', true),
    supabase.from('metas_ahorro').select('*').eq('user_id', user.id).eq('activa', true),
    supabase.from('presupuestos').select('*, categoria:categorias(*)')
      .eq('user_id', user.id).eq('mes', mes).eq('anio', anio).eq('activo', true),
  ])

  const { data: historial } = await supabase.rpc('resumen_mensual', { p_user_id: user.id, p_meses: 6 })

  return (
    <DashboardClient
      userId={user.id}
      initialTransacciones={(transacciones || []) as Transaccion[]}
      cuentas={cuentas || []}
      deudas={deudas || []}
      metas={metas || []}
      historial={historial || []}
      presupuestos={(presupuestos || []) as Presupuesto[]}
    />
  )
}
