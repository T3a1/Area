import { useTranslation } from 'react-i18next'
import { ButtonLink, PageHeader } from '../ui'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <main id="main" tabIndex={-1} className="flex flex-col items-start gap-6 p-6 lg:p-10 focus:outline-none">
      <PageHeader title={t('pages.notFound.title')} description={t('pages.notFound.description')} />
      <ButtonLink to="/workflows">{t('pages.notFound.homeLink')}</ButtonLink>
    </main>
  )
}
