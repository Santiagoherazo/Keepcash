'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase-client'
import { Plus, Users, Heart, Home, ChevronRight, KeyRound, X } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import Link from 'next/link'
import type { Espacio, TipoEspacio } from '@/types'

const TIPO_ICONS: Record<TipoEspacio, any> = { pareja: Heart, familia: Home, otro: Users }
const TIPO_LABELS: Record<TipoEspacio, string> = { pareja: 'Pareja', familia: 'Familia', otro: 'Otro' }
const ROL_LABELS: Record<string, string> = { admin: 'Administrador', miembro: 'Miembro', dependiente: 'Dependiente' }

export default function EspaciosClient({ initialEspacios }: { initialEspacios: (Espacio & { miRol: string })[] }) {
  const [espacios, setEspacios] = useState(initialEspacios)
  const [showCreate, setShowCreate] = useState(false)
  const [showJoin, setShowJoin] = useState(false)
  const [nombre, setNombre] = useState('')
  const [tipo, setTipo] = useState<TipoEspacio>('pareja')
  const [codigo, setCodigo] = useState('')
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const { showToast } = useToast()

  async function crearEspacio(e: React.FormEvent) {
    e.preventDefault()
    if (!nombre.trim()) {
      showToast('error', 'Ponle un nombre al espacio')
      return
    }
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setLoading(false)
      showToast('error', 'Sesión expirada')
      return
    }
    const { data, error } = await supabase.from('espacios').insert({
      nombre: nombre.trim(), tipo, admin_id: user.id,
    }).select().single()
    setLoading(false)
    if (error) {
      showToast('error', 'No se pudo crear el espacio: ' + error.message)
      return
    }
    showToast('success', 'Espacio creado')
    setEspacios(prev => [...prev, { ...(data as Espacio), miRol: 'admin' }])
    setNombre('')
    setShowCreate(false)
  }

  async function unirseConCodigo(e: React.FormEvent) {
    e.preventDefault()
    if (!codigo.trim()) {
      showToast('error', 'Ingresa el código de invitación')
      return
    }
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setLoading(false)
      showToast('error', 'Sesión expirada')
      return
    }

    const { data: invitacion, error: errInv } = await supabase
      .from('invitaciones_espacio').select('*, espacio:espacios(*)')
      .eq('codigo', codigo.trim().toLowerCase()).eq('usado', false).single()

    if (errInv || !invitacion) {
      setLoading(false)
      showToast('error', 'Código inválido o ya usado')
      return
    }

    if (new Date(invitacion.expira_at) < new Date()) {
      setLoading(false)
      showToast('error', 'Este código de invitación expiró')
      return
    }

    const { error: errMiembro } = await supabase.from('miembros_espacio').insert({
      espacio_id: invitacion.espacio_id, user_id: user.id, rol: invitacion.rol_propuesto,
    })
    if (errMiembro) {
      setLoading(false)
      showToast('error', 'No se pudo unir: ' + errMiembro.message)
      return
    }

    await supabase.from('invitaciones_espacio').update({ usado: true }).eq('id', invitacion.id)
    setLoading(false)
    showToast('success', `Te uniste a "${invitacion.espacio.nombre}"`)
    setEspacios(prev => [...prev, { ...(invitacion.espacio as Espacio), miRol: invitacion.rol_propuesto }])
    setCodigo('')
    setShowJoin(false)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="card p-5">
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Espacios compartidos</p>
        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Comparte gastos con tu pareja o gestiona las finanzas de tu familia.</p>
      </div>

      {espacios.length === 0 ? (
        <div className="card p-8 text-center">
          <Users size={32} className="mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Aún no perteneces a ningún espacio</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {espacios.map(e => {
            const Icon = TIPO_ICONS[e.tipo]
            return (
              <Link key={e.id} href={`/dashboard/espacios/${e.id}`} className="card p-4 flex items-center gap-3 hover:border-blue-300 border-blue-700 transition-colors">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(124,58,237,0.15)' }}>
                  <Icon size={18} style={{ color: '#A78BFA' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold  truncate">{e.nombre}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{TIPO_LABELS[e.tipo]} · {ROL_LABELS[e.miRol]}</p>
                </div>
                <ChevronRight size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              </Link>
            )
          })}
        </div>
      )}

      <div className="flex gap-2">
        <button onClick={() => setShowCreate(true)} className="btn-primary flex-1 flex items-center gap-2 justify-center">
          <Plus size={16} /> Crear espacio
        </button>
        <button onClick={() => setShowJoin(true)} className="btn-secondary flex-1 flex items-center gap-2 justify-center">
          <KeyRound size={16} /> Unirme con código
        </button>
      </div>

      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Nuevo espacio</h2>
              <button onClick={() => setShowCreate(false)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-secondary)' }}><X size={16} /></button>
            </div>
            <form onSubmit={crearEspacio} className="flex flex-col gap-4">
              <div>
                <label className="label">Nombre del espacio *</label>
                <input className="input" placeholder="Ej: Casa con Andrea, Familia Pérez" value={nombre} onChange={e => setNombre(e.target.value)} required />
              </div>
              <div>
                <label className="label">Tipo</label>
                <div className="flex gap-2">
                  {(Object.keys(TIPO_LABELS) as TipoEspacio[]).map(t => {
                    const Icon = TIPO_ICONS[t]
                    return (
                      <button key={t} type="button" onClick={() => setTipo(t)}
                        className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-xl text-xs font-medium transition-all ${tipo === t ? 'selected-type-btn' : 'bg-transparent'}`}>
                        <Icon size={18} />
                        {TIPO_LABELS[t]}
                      </button>
                    )
                  })}
                </div>
              </div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Quedarás como administrador. Podrás invitar a otras personas después.</p>
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Creando...' : 'Crear espacio'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showJoin && (
        <div className="modal-overlay" onClick={() => setShowJoin(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Unirme a un espacio</h2>
              <button onClick={() => setShowJoin(false)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-secondary)' }}><X size={16} /></button>
            </div>
            <form onSubmit={unirseConCodigo} className="flex flex-col gap-4">
              <div>
                <label className="label">Código de invitación *</label>
                <input className="input uppercase" placeholder="Ej: a1b2c3d4" value={codigo} onChange={e => setCodigo(e.target.value)} required />
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Uniendo...' : 'Unirme'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
