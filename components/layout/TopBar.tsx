'use client'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-client'
import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { LogOut, User, Sun, Moon, Monitor, Users, Sparkles } from 'lucide-react'
import { useTheme } from '@/components/ui/ThemeProvider'
import Link from 'next/link'

export default function TopBar() {
  const [nombre, setNombre] = useState('')
  const [showMenu, setShowMenu] = useState(false)
  const supabase = createClient()
  const router = useRouter()
  const { theme, setTheme } = useTheme()

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        supabase.from('perfiles').select('nombre').eq('id', data.user.id).single()
          .then(({ data: p }) => setNombre(p?.nombre || data.user.email || ''))
      }
    })
  }, [supabase])

  async function logout() {
    await supabase.auth.signOut()
    router.push('/auth')
  }

  const hoy = format(new Date(), "EEEE d 'de' MMMM", { locale: es })

  const THEME_OPTIONS: { value: 'light' | 'dark' | 'system'; label: string; icon: any }[] = [
    { value: 'light', label: 'Claro', icon: Sun },
    { value: 'dark', label: 'Oscuro', icon: Moon },
    { value: 'system', label: 'Auto', icon: Monitor },
  ]

  return (
    <header
      className="sticky top-0 z-40"
      style={{
        background: 'rgba(10,14,26,0.85)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #7C3AED, #4F46E5)' }}
          >
            <Sparkles size={14} className="text-white" />
          </div>
          <div>
            <p className="font-700 text-sm leading-none" style={{ color: 'var(--text-primary)', fontWeight: 700 }}>KeepCash</p>
            <p className="text-xs capitalize mt-0.5" style={{ color: 'var(--text-muted)' }}>{hoy}</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/espacios"
            className="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
            style={{ background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)' }}
            aria-label="Espacios compartidos"
          >
            <Users size={15} style={{ color: 'var(--accent-violet-light)' }} />
          </Link>

          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              <User size={15} style={{ color: 'var(--text-secondary)' }} />
            </button>

            {showMenu && (
              <div
                className="absolute right-0 top-12 rounded-2xl shadow-2xl p-1.5 w-56 z-50"
                style={{
                  background: '#131C2E',
                  border: '1px solid rgba(255,255,255,0.08)',
                  boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
                }}
              >
                {/* User info */}
                <div
                  className="px-3 py-2.5 mb-1 rounded-xl"
                  style={{ background: 'rgba(124,58,237,0.08)' }}
                >
                  <p className="text-xs font-medium" style={{ color: 'var(--accent-violet-light)' }}>Cuenta</p>
                  <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-secondary)' }}>{nombre}</p>
                </div>

                {/* Theme picker */}
                <div className="px-2 py-2 mb-1">
                  <p className="text-xs mb-2 px-1" style={{ color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', fontSize: '0.65rem' }}>Apariencia</p>
                  <div className="flex gap-1">
                    {THEME_OPTIONS.map(opt => {
                      const Icon = opt.icon
                      const active = theme === opt.value
                      return (
                        <button
                          key={opt.value}
                          onClick={() => setTheme(opt.value)}
                          className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl text-xs transition-all"
                          style={{
                            background: active ? 'rgba(124,58,237,0.2)' : 'rgba(255,255,255,0.04)',
                            color: active ? 'var(--accent-violet-light)' : 'var(--text-muted)',
                            border: active ? '1px solid rgba(124,58,237,0.3)' : '1px solid transparent',
                          }}
                        >
                          <Icon size={13} />
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', margin: '4px 8px' }} />

                <button
                  onClick={logout}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all"
                  style={{ color: '#F43F5E' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(244,63,94,0.08)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <LogOut size={14} />
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
