import type { ReactNode } from 'react'
import './AppShell.css'

export type NavItem = {
  href: string
  label: string
}

// Temporary: plain links until the router (ADR-0013) replaces them with typed <Link>s.
const navItems: NavItem[] = [
  { href: '/', label: 'Home' },
  { href: '/services', label: 'Services' },
  { href: '/workflows', label: 'Workflows' },
  { href: '/runs', label: 'Runs' },
]

type AppShellProps = {
  currentPath: string
  children: ReactNode
}

export function AppShell({ currentPath, children }: AppShellProps) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-shell__sidebar">
        <a className="brand" href="/" aria-label="AREA home">
          <svg className="brand__mark" viewBox="0 0 32 16" aria-hidden="true">
            <circle cx="4" cy="8" r="3.5" className="brand__trigger" />
            <path d="M8 8 H24" className="brand__wire" />
            <circle cx="28" cy="8" r="3.5" className="brand__reaction" />
          </svg>
          <span className="brand__name">AREA</span>
        </a>
        <nav aria-label="Main">
          <ul className="nav">
            {navItems.map((item) => (
              <li key={item.href}>
                <a
                  className="nav__link"
                  href={item.href}
                  aria-current={item.href === currentPath ? 'page' : undefined}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <a className="app-shell__account" href="/login">
          Log in
        </a>
      </header>
      <main id="main" className="app-shell__main" tabIndex={-1}>
        {children}
      </main>
    </div>
  )
}
