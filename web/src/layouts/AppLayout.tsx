import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useNavigate, useRouter } from '@tanstack/react-router'
import { api } from '../api/client'
import { onSessionChange, readSession } from '../api/session'
import lockupUrl from '../assets/area-lockup.svg'
import { load } from '../lib/apiErrors'
import { useLoaded } from '../lib/hooks'
import { accountInitials } from '../lib/serviceMark'
import { Icon, type IconName } from '../ui/Icon'
import { LanguageSwitch } from './LanguageSwitch'

const navItems: { to: '/workflows' | '/services' | '/runs' | '/settings'; labelKey: 'nav.workflows' | 'nav.services' | 'nav.runs' | 'nav.settings'; icon: IconName }[] = [
  { to: '/workflows', labelKey: 'nav.workflows', icon: 'workflows' },
  { to: '/services', labelKey: 'nav.services', icon: 'services' },
  { to: '/runs', labelKey: 'nav.runs', icon: 'history' },
  { to: '/settings', labelKey: 'nav.settings', icon: 'settings' },
]

// The pages behind login (docs/design/mockup/web): logo, the navigation pill, the language and the account.
export function AppLayout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const router = useRouter()
  const { state: me } = useLoaded(() => load(() => api.GET('/me')))
  const email = me.kind === 'ready' ? me.value.email : null

  // The session ended (logout in another tab, expired token seen by the API client): back to login.
  useEffect(
    () =>
      onSessionChange((change) => {
        if (readSession()) return
        const redirect = change === 'expired' ? router.state.location.href : undefined
        void navigate({ to: '/login', search: { redirect } })
      }),
    [navigate, router],
  )

  return (
    <div className="min-h-svh">
      <header className="mx-auto max-w-[1168px] px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <Link to="/workflows" aria-label={t('app.homeLink')}>
          {/* The link's label names it: the logo itself is decorative. */}
          <img src={lockupUrl} alt="" width="134" height="40" />
        </Link>
        <nav aria-label={t('app.mainNav')} className="order-last w-full md:order-none md:w-auto">
          <ul className="flex gap-1 p-1.5 rounded-full bg-surface overflow-x-auto">
            {navItems.map((item) => (
              <li key={item.to} className="flex-1 md:flex-none">
                <Link
                  to={item.to}
                  className="flex items-center justify-center gap-2.5 h-12 px-4 lg:px-5.5 rounded-full text-[15px] font-bold no-underline text-icon-idle hover:bg-line hover:text-ink data-[status=active]:bg-ink data-[status=active]:text-paper"
                >
                  <Icon name={item.icon} />
                  <span className="sr-only sm:not-sr-only">{t(item.labelKey)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-3">
          <LanguageSwitch short />
          <Link
            to="/settings"
            className="flex items-center justify-center size-12 rounded-full bg-ink text-paper text-sm font-extrabold no-underline hover:bg-secondary hover:text-paper"
          >
            <span aria-hidden="true">{email ? accountInitials(email) : '…'}</span>
            <span className="sr-only">{email ? t('app.account', { email }) : t('nav.settings')}</span>
          </Link>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-[1168px] px-6 pb-16 pt-4 focus:outline-none">
        <Outlet />
      </main>
    </div>
  )
}
