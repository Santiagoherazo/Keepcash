import { createServerClient } from '@/lib/supabase-server'
import PresupuestosClient from '@/components/ui/PresupuestosClient'
import type { Presupuesto, Categoria, Transaccion } from '@/types'

export default async function PresupuestosPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const ahora = new Date()
  const mes = ahora.getMonth() + 1
  const anio = ahora.getFullYear()

  // Renueva automáticamente los presupuestos fijos del mes anterior si no existen aún para este mes
  await supabase.rpc('renovar_presupuestos_fijos', { p_user_id: user.id, p_mes: mes, p_anio: anio })

  const from = `${anio}-${String(mes).padStart(2, '0')}-01`
  const to = new Date(anio, mes, 0).toISOString().split('T')[0]

  const [{ data: presupuestos }, { data: categorias }, { data: transacciones }] = await Promise.all([
    supabase.from('presupuestos').select('*, categoria:categorias(*)')
      .eq('user_id', user.id).eq('mes', mes).eq('anio', anio).eq('activo', true)
      .order('created_at'),
    supabase.from('categorias').select('*').eq('user_id', user.id).eq('tipo', 'egreso').order('nombre'),
    supabase.from('transacciones').select('categoria_id, monto')
      .eq('user_id', user.id).eq('tipo', 'egreso')
      .gte('fecha', from).lte('fecha', to),
  ])

  return (
    <PresupuestosClient
      userId={user.id}
      initialPresupuestos={(presupuestos || []) as Presupuesto[]}
      categorias={(categorias || []) as Categoria[]}
      transacciones={(transacciones || []) as Pick<Transaccion, 'categoria_id' | 'monto'>[]}
      mes={mes}
      anio={anio}
    />
  )
}
