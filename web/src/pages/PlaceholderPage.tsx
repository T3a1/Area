import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type en from '../i18n/locales/en.json'
import './PlaceholderPage.css'

type PlaceholderPageProps = {
  page: keyof typeof en.pages
  issue?: string
}

// Stands in for a screen until its own issue builds it.
export function PlaceholderPage({ page, issue }: PlaceholderPageProps) {
  const { t } = useTranslation()
  const title = t(`pages.${page}.title`)

  useEffect(() => {
    document.title = t('app.documentTitle', { title })
  }, [t, title])

  return (
    <section className="placeholder" aria-labelledby="page-title">
      <h1 id="page-title">{title}</h1>
      <p className="placeholder__description">{t(`pages.${page}.description`)}</p>
      {issue && <p className="placeholder__issue">{t('placeholder.builtIn', { issue })}</p>}
    </section>
  )
}
