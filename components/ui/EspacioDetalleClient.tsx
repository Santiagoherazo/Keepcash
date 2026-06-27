'use client'
import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-client'
import { fmt } from '@/lib/utils'
import { useToast } from '@/components/ui/Toast'
import { UserPlus, Crown, User, Baby, Copy, X, Settings2, ArrowLeft, MoreVertical, Pencil, Trash2, Heart, Home, Users, Link2 } from 'lucide-react'
import { useEffect } from 'react'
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
  const [rolInvitado, setRolInvitado] = useState<RolEspacio>('miembro')
  const [codigoGenerado, setCodigoGenerado] = useState('')
  const [loadingCodigo, setLoadingCodigo] = useState(false)
  const [codigoEspacio, setCodigoEspacio] = useState('')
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

  // Al montar, cargar o generar el código permanente del espacio (para admin)
  useEffect(() => {
    if (!soyAdmin) return
    async function cargarCodigo() {
      // Buscar invitación activa más reciente para miembro
      const { data } = await supabase
        .from('invitaciones_espacio')
        .select('codigo')
        .eq('espacio_id', espacio.id)
        .eq('usado', false)
        .eq('rol_propuesto', 'miembro')
        .gt('expira_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (data?.codigo) {
        setCodigoEspacio(data.codigo)
      } else {
        // Si no hay ninguna vigente, crear una nueva
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return
        const { data: nueva } = await supabase.from('invitaciones_espacio').insert({
          espacio_id: espacio.id,
          correo_invitado: null,
          rol_propuesto: 'miembro',
          invitado_por: user.id,
        }).select('codigo').single()
        if (nueva) setCodigoEspacio(nueva.codigo)
      }
    }
    cargarCodigo()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [espacio.id, soyAdmin])

  async function generarCodigo(rol: RolEspacio) {
    setLoadingCodigo(true)
    setCodigoGenerado('')
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setLoadingCodigo(false)
      showToast('error', 'Sesión expirada')
      return
    }
    const { data, error } = await supabase.from('invitaciones_espacio').insert({
      espacio_id: espacio.id,
      correo_invitado: null,
      rol_propuesto: rol,
      invitado_por: user.id,
    }).select().single()
    setLoadingCodigo(false)
    if (error) {
      showToast('error', 'No se pudo generar el código: ' + error.message)
      return
    }
    setCodigoGenerado(data.codigo)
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
    setCodigoGenerado('')
    setRolInvitado('miembro')
  }

  async function abrirInvite() {
    setShowInvite(true)
    // Generar código automáticamente al abrir
    await generarCodigo('miembro')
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

      {/* Banner código de invitación — solo visible para el admin */}
      {soyAdmin && (
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-2xl"
          style={{
            background: 'linear-gradient(135deg, rgba(124,58,237,0.15), rgba(79,70,229,0.1))',
            border: '1px solid rgba(124,58,237,0.3)',
          }}
        >
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(124,58,237,0.2)' }}
          >
            <Link2 size={16} style={{ color: '#A78BFA' }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold" style={{ color: 'rgba(167,139,250,0.7)', letterSpacing: '0.05em' }}>
              CÓDIGO DE INVITACIÓN
            </p>
            <p
              className="text-xl font-black tracking-[0.18em] mt-0.5"
              style={{ color: '#C4B5FD', letterSpacing: '0.18em' }}
            >
              {codigoEspacio || '······'}
            </p>
          </div>
          <button
            onClick={() => {
              if (!codigoEspacio) return
              navigator.clipboard.writeText(codigoEspacio)
              showToast('success', 'Código copiado')
            }}
            disabled={!codigoEspacio}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl flex-shrink-0 transition-all active:scale-95"
            style={{
              background: 'linear-gradient(135deg, #7C3AED, #4F46E5)',
              boxShadow: '0 4px 12px rgba(124,58,237,0.35)',
              opacity: codigoEspacio ? 1 : 0.5,
            }}
          >
            <Copy size={13} className="text-white" />
            <span className="text-xs font-bold text-white">Copiar</span>
          </button>
        </div>
      )}

      <div className="card p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{nombreEspacio}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Dashboard compartido — solo lo que cada quien marcó como compartido</p>
          </div>
          {soyAdmin && (
            <div className="relative flex-shrink-0">
              <button onClick={() => setShowMenu(!showMenu)} className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ color: 'var(--text-muted)' }} aria-label="Opciones del espacio">
                <MoreVertical size={16} />
              </button>
              {showMenu && (
                <div className="absolute right-0 top-9 rounded-xl shadow-lg p-1 w-44 z-50" style={{ background: '#131C2E', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 16px 48px rgba(0,0,0,0.5)' }}>
                  <button onClick={abrirEditarEspacio} className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-all hover:opacity-80" style={{ color: 'var(--text-secondary)' }}>
                    <Pencil size={14} /> Editar espacio
                  </button>
                  <button onClick={() => { setShowDeleteEspacio(true); setShowMenu(false) }} className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-all" style={{ color: '#F43F5E' }}>
                    <Trash2 size={14} /> Eliminar espacio
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div className="rounded-xl p-3" style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}>
            <p className="text-xs font-medium" style={{ color: 'var(--accent-emerald)' }}>Ingresos</p>
            <p className="text-lg font-bold mt-0.5" style={{ color: 'var(--accent-emerald-light)' }}>{fmt(ingresosMes)}</p>
          </div>
          <div className="rounded-xl p-3" style={{ background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.2)' }}>
            <p className="text-xs font-medium" style={{ color: 'var(--accent-rose)' }}>Egresos</p>
            <p className="text-lg font-bold mt-0.5" style={{ color: '#FDA4AF' }}>{fmt(egresosMes)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="metric-card !p-3">
          <span className="metric-label text-[10px]">Cuentas</span>
        </div>
        <div className="metric-card !p-3">
          <span className="metric-label text-[10px]">Deudas</span>
          <span className="text-base font-bold" style={{ color: '#FCD34D' }}>{fmt(totalDeudas)}</span>
        </div>
        <div className="metric-card !p-3">
          <span className="metric-label text-[10px]">Ahorros</span>
          <span className="text-base font-bold" style={{ color: '#93C5FD' }}>{fmt(totalAhorros)}</span>
        </div>
      </div>

      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="section-title">Miembros</p>
          {soyAdmin && (
            <button onClick={abrirInvite} className="flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--accent-violet-light)' }}>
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
                    {m.perfil?.nombre || 'Usuario'} {m.user_id === miUserId && <span className="text-xs" style={{ color: 'var(--text-muted)' }}>(tú)</span>}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{ROL_LABELS[m.rol]}</p>
                </div>
                {m.rol === 'dependiente' && (
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Ingreso asignado</p>
                    <button
                      onClick={() => soyAdmin && abrirEditarIngreso(m)}
                      className={`text-sm font-semibold ${soyAdmin ? 'cursor-pointer' : ''}`} style={{ color: soyAdmin ? 'var(--accent-violet-light)' : 'var(--text-primary)' }}
                    >
                      {m.ingreso_asignado ? fmt(m.ingreso_asignado) : soyAdmin ? 'Asignar' : '–'}
                    </button>
                  </div>
                )}
                {m.rol === 'dependiente' && soyAdmin && (
                  <Link href={`/dashboard/espacios/${espacio.id}/dependiente/${m.user_id}`} className="w-7 h-7 rounded-lg flex items-center justify-center hover:opacity-80 flex-shrink-0 ml-1" style={{ color: 'var(--text-muted)' }} aria-label="Gestionar">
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
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t.categoria?.nombre || 'Sin categoría'}</p>
              </div>
              <p className="text-sm font-semibold flex-shrink-0" style={{ color: t.tipo === 'ingreso' ? 'var(--accent-emerald-light)' : '#FDA4AF' }}>
                {t.tipo === 'ingreso' ? '+' : '-'}{fmt(t.monto)}
              </p>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-center px-4" style={{ color: 'var(--text-muted)' }}>
        💡 Para que una cuenta, deuda o meta aparezca aquí, márcala como &ldquo;Compartida con el espacio&rdquo; al crearla o editarla.
      </p>

      {showInvite && (
        <div className="modal-overlay" onClick={cerrarInvite}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                Invitar a {nombreEspacio}
              </h2>
              <button
                onClick={cerrarInvite}
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-secondary)' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Código */}
            <div
              className="rounded-2xl p-4 text-center mb-4"
              style={{ background: 'rgba(124,58,237,0.14)', border: '1px solid rgba(124,58,237,0.35)' }}
            >
              <p className="text-xs font-semibold uppercase tracking-widest mb-2"
                style={{ color: 'rgba(167,139,250,0.75)', letterSpacing: '0.1em' }}>
                Código de invitación
              </p>
              {loadingCodigo ? (
                <div className="flex items-center justify-center gap-2 py-2">
                  <span className="w-5 h-5 rounded-full animate-spin"
                    style={{ border: '2px solid rgba(167,139,250,0.25)', borderTopColor: '#A78BFA' }} />
                  <span className="text-sm" style={{ color: 'var(--text-muted)' }}>Generando...</span>
                </div>
              ) : (
                <p className="text-3xl font-black mb-1" style={{ color: '#C4B5FD', letterSpacing: '0.2em' }}>
                  {codigoGenerado}
                </p>
              )}
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Válido por 7 días</p>
            </div>

            {/* Copiar */}
            <button
              onClick={copiarCodigo}
              disabled={!codigoGenerado}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl mb-5 font-semibold text-sm transition-all active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #7C3AED, #4F46E5)',
                color: '#fff',
                boxShadow: '0 4px 14px rgba(124,58,237,0.4)',
                opacity: codigoGenerado ? 1 : 0.5,
              }}
            >
              <Copy size={15} /> Copiar código
            </button>

            {/* Selector de rol */}
            <div className="mb-4">
              <p className="text-xs font-semibold uppercase tracking-widest mb-2"
                style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
                Rol del invitado
              </p>
              <div className="flex gap-2">
                {(['miembro', 'dependiente'] as RolEspacio[]).map(r => (
                  <button key={r} type="button"
                    onClick={async () => { setRolInvitado(r); await generarCodigo(r) }}
                    className="flex-1 py-2.5 rounded-xl text-xs font-semibold transition-all"
                    style={{
                      background: rolInvitado === r
                        ? 'linear-gradient(135deg, rgba(124,58,237,0.35), rgba(79,70,229,0.25))'
                        : 'rgba(255,255,255,0.05)',
                      border: rolInvitado === r
                        ? '1px solid rgba(124,58,237,0.6)'
                        : '1px solid rgba(255,255,255,0.08)',
                      color: rolInvitado === r ? '#C4B5FD' : 'var(--text-muted)',
                    }}
                  >
                    {ROL_LABELS[r]}
                  </button>
                ))}
              </div>
              <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
                {rolInvitado === 'miembro'
                  ? 'Comparte solo lo que cada quien marque como compartido (ej. pareja).'
                  : 'Tú podrás ver y editar todos sus movimientos (ej. hijo).'}
              </p>
            </div>

            <p className="text-xs text-center mb-4" style={{ color: 'var(--text-muted)' }}>
              Comparte por WhatsApp o donde prefieras. La persona debe ir a &ldquo;Espacios → Unirme con código&rdquo;.
            </p>

            <button onClick={cerrarInvite} className="btn-primary w-full">Listo</button>
          </div>
        </div>
      )}

      {showEditEspacio && (
        <div className="modal-overlay" onClick={() => setShowEditEspacio(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Editar espacio</h2>
              <button onClick={() => setShowEditEspacio(false)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-secondary)' }}><X size={16} /></button>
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
                        className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-xl text-xs font-medium transition-all ${tipoTmp === t ? 'selected-type-btn' : 'bg-transparent'}`}>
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
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Eliminar espacio</h2>
              <button onClick={() => setShowDeleteEspacio(false)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-secondary)' }}><X size={16} /></button>
            </div>
            <div className="flex flex-col gap-4">
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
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
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Ingreso de {editingIngreso.perfil?.nombre}</h2>
              <button onClick={() => setEditingIngreso(null)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-secondary)' }}><X size={16} /></button>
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
