import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import './auth.css'

type AuthPageProps = {
  page: 'login' | 'register' | 'confirm' | 'google'
  children: ReactNode
}

// Title, description and document title shared by the register, confirm, login and Google return screens.
export function AuthPage({ page, children }: AuthPageProps) {
  const { t } = useTranslation()
  const title = t(`pages.${page}.title`)

  useEffect(() => {
    document.title = t('app.documentTitle', { title })
  }, [t, title])

  return (
    <section className="auth" aria-labelledby="page-title">
      <h1 id="page-title">{title}</h1>
      <p className="auth__description">{t(`pages.${page}.description`)}</p>
      {children}
    </section>
  )
}
