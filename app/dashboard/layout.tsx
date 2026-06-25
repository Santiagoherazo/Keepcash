import { createServerClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import MobileNav from '@/components/layout/MobileNav'
import TopBar from '@/components/layout/TopBar'
import { ToastProvider } from '@/components/ui/Toast'
import { ThemeProvider } from '@/components/ui/ThemeProvider'

// Todas las rutas bajo /dashboard dependen de la cookie de sesión (createServerClient),
// así que nunca pueden pre-renderizarse como estáticas. Esto evita que Next.js lo intente
// en cada build y elimina el ruido de "Dynamic server usage" en los logs — no cambia el
// comportamiento en runtime, solo le dice a Next.js de antemano que no lo intente.
export const dynamic = 'force-dynamic'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/auth')

  const { data: perfil } = await supabase.from('perfiles').select('tema').eq('id', session.user.id).single()

  return (
    <ThemeProvider initialTheme={perfil?.tema || 'dark'}>
      <ToastProvider>
        <div className="min-h-screen" style={{ background: 'var(--bg-base)' }}>
          <TopBar />
          <main className="pb-24 pt-4 px-4 max-w-lg mx-auto">
            {children}
          </main>
          <MobileNav />
        </div>
      </ToastProvider>
    </ThemeProvider>
  )
}
