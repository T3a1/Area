import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { api } from '../../api/client'
import { saveSession } from '../../api/session'
import { AuthPage } from './AuthPage'
import { serverErrorKey } from './authErrors'
import { CredentialsForm, type Credentials } from './CredentialsForm'
import { GoogleButton } from './GoogleButton'
import { safeRedirect } from './redirect'
import { ServerStatus } from './ServerStatus'

// Mockup 1. Microsoft and GitHub sign-in are in the mockup, not on the server: only Google is offered.
export function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { redirect } = useSearch({ from: '/auth/login' })

  async function logIn(body: Credentials) {
    try {
      const { data, response } = await api.POST('/auth/login', { body })
      if (!data) return serverErrorKey('login', response.status)
      saveSession(data)
      // Back to the page that asked for a login, or the workflows.
      await navigate({ href: safeRedirect(redirect), replace: true })
      return null
    } catch {
      return serverErrorKey('login', null)
    }
  }

  return (
    <AuthPage page="login" over={<ServerStatus />}>
      <CredentialsForm
        mode="login"
        onSubmit={logIn}
        passwordExtra={
          <Link to="/forgot-password" className="self-end max-w-lg type-caption font-bold">
            {t('auth.login.forgotLink')}
          </Link>
        }
      />
      <GoogleButton label="start" />
      <p className="text-center text-muted">
        {t('auth.login.noAccount')} <Link to="/register">{t('auth.login.registerLink')}</Link>
      </p>
    </AuthPage>
  )
}
