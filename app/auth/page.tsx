'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase-client'
import { useRouter } from 'next/navigation'
import { Sparkles, Eye, EyeOff, Smartphone, Download } from 'lucide-react'

// URL fija del APK — siempre apunta al release "latest" de GitHub
// URL pública del APK en Supabase Storage (bucket: apk, archivo: keepcash.apk)
// El workflow de GitHub Actions sube el APK aquí en cada push a main
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const APK_URL = `${SUPABASE_URL}/storage/v1/object/public/apk/keepcash.apk`

export default function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nombre, setNombre] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const supabase = createClient()
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setMsg('')
    setLoading(true)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw new Error(error.message || 'Correo o contraseña incorrectos')
        router.push('/dashboard')
        router.refresh()
      } else {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { data: { nombre } }
        })
        if (error) throw new Error(error.message || 'Error al crear la cuenta')
        setMsg('Revisa tu correo para confirmar tu cuenta.')
      }
    } catch (err: any) {
      if (typeof err === 'string') {
        setError(err)
      } else if (err?.message && typeof err.message === 'string') {
        setError(err.message)
      } else {
        setError('Ocurrió un error. Intenta de nuevo.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 relative overflow-hidden"
      style={{ background: '#0A0E1A' }}
    >
      {/* Background orbs */}
      <div
        className="absolute rounded-full pointer-events-none"
        style={{
          width: 400, height: 400,
          top: '-15%', left: '-10%',
          background: 'radial-gradient(circle, rgba(124,58,237,0.18) 0%, transparent 70%)',
          filter: 'blur(40px)',
        }}
      />
      <div
        className="absolute rounded-full pointer-events-none"
        style={{
          width: 350, height: 350,
          bottom: '-10%', right: '-5%',
          background: 'radial-gradient(circle, rgba(16,185,129,0.1) 0%, transparent 70%)',
          filter: 'blur(40px)',
        }}
      />

      <div className="w-full max-w-sm relative z-10">
        {/* Logo */}
        <div className="text-center mb-8">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
            style={{
              background: 'linear-gradient(135deg, #7C3AED, #4F46E5, #0EA5E9)',
              boxShadow: '0 8px 32px rgba(124,58,237,0.5)',
            }}
          >
            <Sparkles size={28} className="text-white" />
          </div>
          <h1
            className="text-3xl font-black tracking-tight"
            style={{ color: 'var(--text-primary)', letterSpacing: '-0.04em' }}
          >
            KeepCash
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Tu asistente financiero personal
          </p>
        </div>

        {/* ── Banner de descarga APK ── */}
        <a
          href={APK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 w-full mb-5 px-4 py-3 rounded-2xl transition-all group"
          style={{
            background: 'linear-gradient(135deg, rgba(124,58,237,0.15), rgba(79,70,229,0.1))',
            border: '1px solid rgba(124,58,237,0.35)',
            textDecoration: 'none',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLAnchorElement).style.borderColor = 'rgba(124,58,237,0.7)'
            ;(e.currentTarget as HTMLAnchorElement).style.background =
              'linear-gradient(135deg, rgba(124,58,237,0.25), rgba(79,70,229,0.18))'
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLAnchorElement).style.borderColor = 'rgba(124,58,237,0.35)'
            ;(e.currentTarget as HTMLAnchorElement).style.background =
              'linear-gradient(135deg, rgba(124,58,237,0.15), rgba(79,70,229,0.1))'
          }}
        >
          {/* Ícono Android */}
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(124,58,237,0.25)' }}
          >
            <Smartphone size={18} style={{ color: '#A78BFA' }} />
          </div>

          {/* Texto */}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold leading-tight" style={{ color: '#C4B5FD' }}>
              Disponible para Android
            </p>
            <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
              Descarga la app · build más reciente
            </p>
          </div>

          {/* Botón descarga */}
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl flex-shrink-0 transition-all group-hover:scale-105"
            style={{
              background: 'linear-gradient(135deg, #7C3AED, #4F46E5)',
              boxShadow: '0 4px 12px rgba(124,58,237,0.4)',
            }}
          >
            <Download size={13} className="text-white" />
            <span className="text-xs font-bold text-white">APK</span>
          </div>
        </a>

        {/* Card de login/registro */}
        <div
          className="p-6 rounded-3xl"
          style={{
            background: 'rgba(17,24,39,0.8)',
            backdropFilter: 'blur(24px)',
            border: '1px solid rgba(255,255,255,0.07)',
            boxShadow: '0 24px 80px rgba(0,0,0,0.5)',
          }}
        >
          {/* Tab switcher */}
          <div
            className="flex p-1 rounded-2xl mb-6"
            style={{ background: 'rgba(255,255,255,0.04)' }}
          >
            {(['login', 'register'] as const).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all"
                style={{
                  background: mode === m ? 'var(--accent-violet)' : 'transparent',
                  color: mode === m ? 'white' : 'var(--text-muted)',
                  boxShadow: mode === m ? '0 4px 12px rgba(124,58,237,0.4)' : 'none',
                }}
              >
                {m === 'login' ? 'Iniciar sesión' : 'Registrarse'}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-4">
            {mode === 'register' && (
              <div>
                <label className="label">Nombre</label>
                <input
                  className="input"
                  placeholder="Tu nombre"
                  value={nombre}
                  onChange={e => setNombre(e.target.value)}
                  required
                />
              </div>
            )}
            <div>
              <label className="label">Correo electrónico</label>
              <input
                className="input"
                type="email"
                placeholder="correo@ejemplo.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label">Contraseña</label>
              <div className="relative">
                <input
                  className="input"
                  type={showPass ? 'text' : 'password'}
                  placeholder="Mínimo 6 caracteres"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  minLength={6}
                  required
                  style={{ paddingRight: '2.75rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div
                className="px-4 py-3 rounded-xl text-sm"
                style={{ background: 'rgba(244,63,94,0.1)', color: '#FDA4AF', border: '1px solid rgba(244,63,94,0.2)' }}
              >
                {typeof error === 'string' ? error : 'Ocurrió un error. Intenta de nuevo.'}
              </div>
            )}
            {msg && (
              <div
                className="px-4 py-3 rounded-xl text-sm"
                style={{ background: 'rgba(16,185,129,0.1)', color: 'var(--accent-emerald-light)', border: '1px solid rgba(16,185,129,0.2)' }}
              >
                {msg}
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={loading}
              className="btn-primary w-full mt-2"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {mode === 'login' ? 'Entrando...' : 'Creando cuenta...'}
                </span>
              ) : (
                mode === 'login' ? 'Entrar' : 'Crear cuenta'
              )}
            </button>
          </div>
        </div>

        <p className="text-center text-xs mt-6" style={{ color: 'var(--text-muted)' }}>
          Tus datos están protegidos con cifrado de extremo a extremo
        </p>
      </div>
    </div>
  )
}
