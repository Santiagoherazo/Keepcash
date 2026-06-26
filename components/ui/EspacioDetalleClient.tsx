'use client'
import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-client'
import { fmt } from '@/lib/utils'
import { useToast } from '@/components/ui/Toast'
import { UserPlus, Crown, User, Baby, Copy, X, Settings2, ArrowLeft, MoreVertical, Pencil, Trash2, Heart, Home, Users } from 'lucide-react'
import Link from 'next/link'
import type { Espacio, MiembroEspacio, Cuenta, Deuda, MetaAhorro, Transaccion, RolEspacio, TipoEspacio } from '@/types'

const ROL_ICONS: Record<RolEspacio, any> = { admin: Crown, miembro: User, dependiente: Baby }
const ROL_LABELS: Record<RolEspacio, string> = { admin: 'Administrador', miembro: 'Miembro', dependiente: 'Dependiente' }
const TIPO_ICONS: Record<TipoEspacio, any> = { pareja: Heart, familia: Home, otro: Users }
const TIPO_LABELS: Record<TipoEspacio, string> = { pareja: 'Pareja', familia: 'Familia', otro: 'Otro' }

interface Props {
  espacio: Espacio
  initialMiembros: MiembroEspacio[]
  soyAdmin: boolean
  miUserId: string
  deudasCompartidas: Deuda[]
  metasCompartidas: MetaAhorro[]
  transaccionesCompartidas: Transaccion[]
}

export default function EspacioDetalleClient({
  espacio, initialMiembros, soyAdmin, miUserId,
  deudasCompartidas, metasCompartidas, transaccionesCompartidas,
}: Props) {
  const [miembros, setMiembros] = useState(initialMiembros)
  const [nombreEspacio, setNombreEspacio] = useState(espacio.nombre)
  const [tipoEspacio, setTipoEspacio] = useState(espacio.tipo)
  const [showInvite, setShowInvite] = useState(false)
  const [correoInvitado, setCorreoInvitado] = useState('')
  const [rolInvitado, setRolInvitado] = useState<RolEspacio>('miembro')
  const [codigoGenerado, setCodigoGenerado] = useState('')
  const [loading, setLoading] = useState(false)
  const [editingIngreso, setEditingIngreso] = useState<MiembroEspacio | null>(null)
  const [ingresoTmp, setIngresoTmp] = useState('')
  const [showMenu, setShowMenu] = useState(false)
  const [showEditEspacio, setShowEditEspacio] = useState(false)
  const [showDeleteEspacio, setShowDeleteEspacio] = useState(false)
  const [nombreTmp, setNombreTmp] = useState(espacio.nombre)
  const [tipoTmp, setTipoTmp] = useState(espacio.tipo)
  const supabase = createClient()
  const { showToast } = useToast()
  const router = useRouter()

  const totalDeudas = useMemo(() => deudasCompartidas.reduce((a, d) => a + d.saldo_pendiente, 0), [deudasCompartidas])
  const totalAhorros = useMemo(() => metasCompartidas.reduce((a, m) => a + m.monto_actual, 0), [metasCompartidas])
  const ingresosMes = useMemo(() => transaccionesCompartidas.filter(t => t.tipo === 'ingreso').reduce((a, t) => a + t.monto, 0), [transaccionesCompartidas])
  const egresosMes = useMemo(() => transaccionesCompartidas.filter(t => t.tipo === 'egreso').reduce((a, t) => a + t.monto, 0), [transaccionesCompartidas])

  async function generarInvitacion(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setLoading(false)
      showToast('error', 'Sesión expirada')
      return
    }
    const { data, error } = await supabase.from('invitaciones_espacio').insert({
      espacio_id: espacio.id,
      correo_invitado: correoInvitado.trim() || null,
      rol_propuesto: rolInvitado,
      invitado_por: user.id,
    }).select().single()
    setLoading(false)
    if (error) {
      showToast('error', 'No se pudo generar la invitación: ' + error.message)
      return
    }
    setCodigoGenerado(data.codigo)
    showToast('success', 'Invitación generada')
  }

  function copiarCodigo() {
    navigator.clipboard.writeText(codigoGenerado)
    showToast('success', 'Código copiado')
  }

  function abrirEditarIngreso(m: MiembroEspacio) {
    setEditingIngreso(m)
    setIngresoTmp(m.ingreso_asignado ? String(m.ingreso_asignado) : '')
  }

  async function guardarIngreso() {
    if (!editingIngreso) return
    setLoading(true)
    const monto = parseFloat(ingresoTmp) || null
    const { error } = await supabase.from('miembros_espacio').update({ ingreso_asignado: monto }).eq('id', editingIngreso.id)
    setLoading(false)
    if (error) {
      showToast('error', 'No se pudo guardar: ' + error.message)
      return
    }
    setMiembros(prev => prev.map(m => m.id === editingIngreso.id ? { ...m, ingreso_asignado: monto || undefined } : m))
    showToast('success', 'Ingreso asignado actualizado')
    setEditingIngreso(null)
  }

  function cerrarInvite() {
    setShowInvite(false)
    setCorreoInvitado('')
    setCodigoGenerado('')
    setRolInvitado('miembro')
  }

  function abrirEditarEspacio() {
    setNombreTmp(nombreEspacio)
    setTipoTmp(tipoEspacio)
    setShowEditEspacio(true)
    setShowMenu(false)
  }

  async function guardarEspacio(e: React.FormEvent) {
    e.preventDefault()
    if (!nombreTmp.trim()) {
      showToast('error', 'Ponle un nombre al espacio')
      return
    }
    setLoading(true)
    const { error } = await supabase.from('espacios')
      .update({ nombre: nombreTmp.trim(), tipo: tipoTmp })
      .eq('id', espacio.id)
    setLoading(false)
    if (error) {
      showToast('error', 'No se pudo actualizar: ' + error.message)
      return
    }
    setNombreEspacio(nombreTmp.trim())
    setTipoEspacio(tipoTmp)
    showToast('success', 'Espacio actualizado')
    setShowEditEspacio(false)
  }

  async function eliminarEspacio() {
    setLoading(true)
    const { error } = await supabase.from('espacios').delete().eq('id', espacio.id)
    setLoading(false)
    if (error) {
      showToast('error', 'No se pudo eliminar: ' + error.message)
      return
    }
    showToast('success', 'Espacio eliminado')
    router.push('/dashboard/espacios')
  }

  return (
    <div className="flex flex-col gap-5">
      <Link href="/dashboard/espacios" className="flex items-center gap-1 text-sm  -mb-2">
        <ArrowLeft size={14} /> Espacios
      </Link>

      <div className="card p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-gray-400">{nombreEspacio}</p>
            <p className="text-xs text-gray-400 mt-0.5">Dashboard compartido — solo lo que cada quien marcó como compartido</p>
          </div>
          {soyAdmin && (
            <div className="relative flex-shrink-0">
              <button onClick={() => setShowMenu(!showMenu)} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:" aria-label="Opciones del espacio">
                <MoreVertical size={16} />
              </button>
              {showMenu && (
                <div className="absolute right-0 top-9  border  rounded-xl shadow-lg p-1 w-44 z-50">
                  <button onClick={abrirEditarEspacio} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover: rounded-lg transition-colors">
                    <Pencil size={14} /> Editar espacio
                  </button>
                  <button onClick={() => { setShowDeleteEspacio(true); setShowMenu(false) }} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950 rounded-lg transition-colors">
                    <Trash2 size={14} /> Eliminar espacio
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div className="bg-green-50 dark:bg-green-950 rounded-xl p-3">
            <p className="text-xs text-green-600 dark:text-green-400 font-medium">Ingresos</p>
            <p className="text-lg font-bold text-green-700 dark:text-green-400 mt-0.5">{fmt(ingresosMes)}</p>
          </div>
          <div className="bg-red-50 dark:bg-red-950 rounded-xl p-3">
            <p className="text-xs text-red-600 dark:text-red-400 font-medium">Egresos</p>
            <p className="text-lg font-bold text-red-700 dark:text-red-400 mt-0.5">{fmt(egresosMes)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="metric-card !p-3">
          <span className="metric-label text-[10px]">Cuentas</span>
        </div>
        <div className="metric-card !p-3">
          <span className="metric-label text-[10px]">Deudas</span>
          <span className="text-base font-bold text-amber-700 dark:text-amber-400">{fmt(totalDeudas)}</span>
        </div>
        <div className="metric-card !p-3">
          <span className="metric-label text-[10px]">Ahorros</span>
          <span className="text-base font-bold text-blue-700 dark:text-blue-400">{fmt(totalAhorros)}</span>
        </div>
      </div>

      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="section-title">Miembros</p>
          {soyAdmin && (
            <button onClick={() => setShowInvite(true)} className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 font-medium">
              <UserPlus size={14} /> Invitar
            </button>
          )}
        </div>
        <div className="flex flex-col gap-1">
          {miembros.map(m => {
            const Icon = ROL_ICONS[m.rol]
            return (
              <div key={m.id} className="list-item">
                <div className="icon-circle ">
                  <Icon size={16} className="" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium  truncate">
                    {m.perfil?.nombre || 'Usuario'} {m.user_id === miUserId && <span className="text-xs text-gray-400">(tú)</span>}
                  </p>
                  <p className="text-xs text-gray-400">{ROL_LABELS[m.rol]}</p>
                </div>
                {m.rol === 'dependiente' && (
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs text-gray-400">Ingreso asignado</p>
                    <button
                      onClick={() => soyAdmin && abrirEditarIngreso(m)}
                      className={`text-sm font-semibold  ${soyAdmin ? 'hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer' : ''}`}
                    >
                      {m.ingreso_asignado ? fmt(m.ingreso_asignado) : soyAdmin ? 'Asignar' : '–'}
                    </button>
                  </div>
                )}
                {m.rol === 'dependiente' && soyAdmin && (
                  <Link href={`/dashboard/espacios/${espacio.id}/dependiente/${m.user_id}`} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 flex-shrink-0 ml-1" aria-label="Gestionar">
                    <Settings2 size={14} />
                  </Link>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {transaccionesCompartidas.length > 0 && (
        <div className="card p-4">
          <p className="section-title mb-3">Últimos movimientos compartidos</p>
          {transaccionesCompartidas.slice(0, 8).map(t => (
            <div key={t.id} className="list-item">
              <div className="flex-1 min-w-0">
                <p className="text-sm  truncate">{t.concepto}</p>
                <p className="text-xs text-gray-400">{t.categoria?.nombre || 'Sin categoría'}</p>
              </div>
              <p className={`text-sm font-semibold flex-shrink-0 ${t.tipo === 'ingreso' ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                {t.tipo === 'ingreso' ? '+' : '-'}{fmt(t.monto)}
              </p>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-gray-400 text-center px-4">
        💡 Para que una cuenta, deuda o meta aparezca aquí, márcala como &ldquo;Compartida con el espacio&rdquo; al crearla o editarla.
      </p>

      {showInvite && (
        <div className="modal-overlay" onClick={cerrarInvite}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold ">Invitar a {nombreEspacio}</h2>
              <button onClick={cerrarInvite} className="w-8 h-8 rounded-full  text-gray-600 dark:text-gray-300 flex items-center justify-center"><X size={16} /></button>
            </div>

            {!codigoGenerado ? (
              <form onSubmit={generarInvitacion} className="flex flex-col gap-4">
                <div>
                  <label className="label">Rol</label>
                  <div className="flex gap-2">
                    {(['miembro', 'dependiente'] as RolEspacio[]).map(r => (
                      <button key={r} type="button" onClick={() => setRolInvitado(r)}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-medium transition-all ${rolInvitado === r ? 'bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 ring-2 ring-blue-200 dark:ring-blue-800' : 'bg-gray-50 dark:bg-white/5 text-gray-500 dark:text-gray-400'}`}>
                        {ROL_LABELS[r]}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-gray-400 mt-1.5">
                    {rolInvitado === 'miembro' ? 'Comparte solo lo que cada quien marque como compartido (ej. pareja).' : 'Tú podrás ver y editar todos sus movimientos (ej. hijo).'}
                  </p>
                </div>
                <div>
                  <label className="label">Correo (opcional)</label>
                  <input className="input" type="email" placeholder="Si lo dejas vacío, solo se genera un código" value={correoInvitado} onChange={e => setCorreoInvitado(e.target.value)} />
                </div>
                <button type="submit" className="btn-primary w-full" disabled={loading}>
                  {loading ? 'Generando...' : 'Generar invitación'}
                </button>
              </form>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="bg-blue-50 dark:bg-blue-950 rounded-xl p-4 text-center">
                  <p className="text-xs text-blue-600 dark:text-blue-400 mb-1">Código de invitación</p>
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-400 tracking-wider">{codigoGenerado}</p>
                  <p className="text-xs text-gray-400 mt-2">Válido por 7 días</p>
                </div>
                <button onClick={copiarCodigo} className="btn-secondary w-full flex items-center justify-center gap-2">
                  <Copy size={14} /> Copiar código
                </button>
                <p className="text-xs text-gray-400 text-center">
                  Comparte este código por WhatsApp o el medio que prefieras. La persona debe ir a &ldquo;Espacios → Unirme con código&rdquo; en su app.
                </p>
                <button onClick={cerrarInvite} className="btn-primary w-full">Listo</button>
              </div>
            )}
          </div>
        </div>
      )}

      {showEditEspacio && (
        <div className="modal-overlay" onClick={() => setShowEditEspacio(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold ">Editar espacio</h2>
              <button onClick={() => setShowEditEspacio(false)} className="w-8 h-8 rounded-full  text-gray-600 dark:text-gray-300 flex items-center justify-center"><X size={16} /></button>
            </div>
            <form onSubmit={guardarEspacio} className="flex flex-col gap-4">
              <div>
                <label className="label">Nombre del espacio *</label>
                <input className="input" placeholder="Ej: Casa con Andrea, Familia Pérez" value={nombreTmp} onChange={e => setNombreTmp(e.target.value)} required autoFocus />
              </div>
              <div>
                <label className="label">Tipo</label>
                <div className="flex gap-2">
                  {(Object.keys(TIPO_LABELS) as TipoEspacio[]).map(t => {
                    const Icon = TIPO_ICONS[t]
                    return (
                      <button key={t} type="button" onClick={() => setTipoTmp(t)}
                        className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-xl text-xs font-medium transition-all ${tipoTmp === t ? 'bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 ring-2 ring-blue-200 dark:ring-blue-800' : 'bg-gray-50 dark:bg-white/5 text-gray-500 dark:text-gray-400'}`}>
                        <Icon size={18} />
                        {TIPO_LABELS[t]}
                      </button>
                    )
                  })}
                </div>
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showDeleteEspacio && (
        <div className="modal-overlay" onClick={() => setShowDeleteEspacio(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold ">Eliminar espacio</h2>
              <button onClick={() => setShowDeleteEspacio(false)} className="w-8 h-8 rounded-full  text-gray-600 dark:text-gray-300 flex items-center justify-center"><X size={16} /></button>
            </div>
            <div className="flex flex-col gap-4">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Esto eliminará <strong>{nombreEspacio}</strong> para todos los miembros. Las cuentas, deudas y metas que marcaste como compartidas no se borran, solo dejan de estar vinculadas a este espacio. Esta acción no se puede deshacer.
              </p>
              <div className="flex gap-2">
                <button onClick={() => setShowDeleteEspacio(false)} className="btn-secondary flex-1">Cancelar</button>
                <button onClick={eliminarEspacio} className="btn-danger flex-1" disabled={loading}>
                  {loading ? 'Eliminando...' : 'Eliminar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingIngreso && (
        <div className="modal-overlay" onClick={() => setEditingIngreso(null)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold ">Ingreso de {editingIngreso.perfil?.nombre}</h2>
              <button onClick={() => setEditingIngreso(null)} className="w-8 h-8 rounded-full  text-gray-600 dark:text-gray-300 flex items-center justify-center"><X size={16} /></button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="label">Ingreso mensual asignado</label>
                <input className="input" type="number" placeholder="0" value={ingresoTmp} onChange={e => setIngresoTmp(e.target.value)} autoFocus />
              </div>
              <button onClick={guardarIngreso} className="btn-primary w-full" disabled={loading}>
                {loading ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
