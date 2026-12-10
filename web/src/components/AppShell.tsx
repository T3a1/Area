import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LanguageSwitch } from './LanguageSwitch'
import './AppShell.css'

export type NavItem = {
  href: string
  labelKey: 'nav.home' | 'nav.services' | 'nav.workflows' | 'nav.runs'
}

// Temporary: plain links until the router (ADR-0013) replaces them with typed <Link>s.
const navItems: NavItem[] = [
  { href: '/', labelKey: 'nav.home' },
  { href: '/services', labelKey: 'nav.services' },
  { href: '/workflows', labelKey: 'nav.workflows' },
  { href: '/runs', labelKey: 'nav.runs' },
]

type AppShellProps = {
  currentPath: string
  children: ReactNode
}

export function AppShell({ currentPath, children }: AppShellProps) {
  const { t } = useTranslation()

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        {t('app.skipToContent')}
      </a>
      <header className="app-shell__sidebar">
        <a className="brand" href="/" aria-label={t('app.homeLink')}>
          <svg className="brand__mark" viewBox="0 0 32 16" aria-hidden="true">
            <circle cx="4" cy="8" r="3.5" className="brand__trigger" />
            <path d="M8 8 H24" className="brand__wire" />
            <circle cx="28" cy="8" r="3.5" className="brand__reaction" />
          </svg>
          <span className="brand__name">AREA</span>
        </a>
        <nav aria-label={t('app.mainNav')}>
          <ul className="nav">
            {navItems.map((item) => (
              <li key={item.href}>
                <a
                  className="nav__link"
                  href={item.href}
                  aria-current={item.href === currentPath ? 'page' : undefined}
                >
                  {t(item.labelKey)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <a className="app-shell__account" href="/login">
          {t('app.logIn')}
        </a>
        <LanguageSwitch />
      </header>
      <main id="main" className="app-shell__main" tabIndex={-1}>
        {children}
      </main>
    </div>
  )
}
