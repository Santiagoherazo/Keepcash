'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, TrendingDown, TrendingUp, CreditCard, PiggyBank, BarChart3, Wallet } from 'lucide-react'

const NAV = [
  { href: '/dashboard', icon: Home, label: 'Inicio' },
  { href: '/dashboard/cuentas', icon: Wallet, label: 'Cuentas' },
  { href: '/dashboard/ingresos', icon: TrendingUp, label: 'Ingresos' },
  { href: '/dashboard/egresos', icon: TrendingDown, label: 'Egresos' },
  { href: '/dashboard/deudas', icon: CreditCard, label: 'Deudas' },
  { href: '/dashboard/presupuestos', icon: BarChart3, label: 'Presupuesto' },
  { href: '/dashboard/ahorros', icon: PiggyBank, label: 'Metas' },
]

export default function MobileNav() {
  const path = usePathname()
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 safe-bottom"
      style={{
        background: 'rgba(10,14,26,0.92)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        borderTop: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      <div className="max-w-lg mx-auto flex">
        {NAV.map(({ href, icon: Icon, label }) => {
          const active = path === href
          return (
            <Link
              key={href}
              href={href}
              className="flex-1 flex flex-col items-center gap-1 py-3 px-0.5 text-[10px] font-semibold transition-all relative"
              style={{
                color: active ? 'var(--accent-violet-light)' : 'var(--text-muted)',
                letterSpacing: '0.02em',
              }}
            >
              {active && (
                <span
                  className="absolute top-0 left-1/2 -translate-x-1/2 rounded-full"
                  style={{
                    width: 28,
                    height: 2,
                    background: 'linear-gradient(90deg, #7C3AED, #A78BFA)',
                    boxShadow: '0 0 8px rgba(167,139,250,0.6)',
                  }}
                />
              )}
              <span
                className="flex items-center justify-center rounded-xl transition-all"
                style={{
                  width: 36,
                  height: 28,
                  background: active ? 'rgba(124,58,237,0.15)' : 'transparent',
                }}
              >
                <Icon size={17} strokeWidth={active ? 2.5 : 1.8} />
              </span>
              <span className="leading-none">{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
