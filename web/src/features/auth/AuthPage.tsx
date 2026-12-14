import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import lockupUrl from '../../assets/area-lockup.svg'
import { LanguageSwitch } from '../../layouts/LanguageSwitch'
import { useDocumentTitle } from '../../lib/hooks'
import type { Pastel } from '../../ui'
import { AuthArt } from './AuthArt'

type Page = 'login' | 'register' | 'confirm' | 'google' | 'forgotPassword'

// The art panel of the split pages; the other pages are one centred column.
type ArtPage = 'login' | 'register' | 'forgotPassword'
const arts: Record<ArtPage, Pastel> = { login: 'violet', register: 'mint', forgotPassword: 'yellow' }
const isArtPage = (page: Page): page is ArtPage => page in arts

type AuthPageProps = { page: Page; over?: ReactNode; children: ReactNode }

// Logo, h1 and document title of the auth pages (mockups 1 to 3). `over` goes above the title.
export function AuthPage({ page, over, children }: AuthPageProps) {
  const { t } = useTranslation()
  const title = t(`pages.${page}.title`)
  useDocumentTitle(title)

  const column = (
    <section aria-labelledby="page-title" className="flex w-full max-w-[448px] flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <Link to="/login" aria-label={t('app.homeLink')}>
          <img src={lockupUrl} alt="" width="160" height="48" />
        </Link>
        <LanguageSwitch short />
      </div>
      {over}
      <h1 id="page-title" className="type-screen-title">
        {title}
      </h1>
      {page !== 'login' && page !== 'register' && <p className="text-muted">{t(`pages.${page}.description`)}</p>}
      {children}
    </section>
  )

  if (!isArtPage(page)) return <div className="flex justify-center px-6 py-12">{column}</div>
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex justify-center px-6 py-12 lg:items-center">{column}</div>
      <div className="hidden p-6 lg:flex lg:pl-0">
        <AuthArt tone={arts[page]} title={t(`auth.art.${page}.title`)} body={t(`auth.art.${page}.body`)} />
      </div>
    </div>
  )
}
