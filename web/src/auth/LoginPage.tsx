import { useTranslation } from 'react-i18next'
import { api } from '../api/client'
import { saveSession } from '../api/session'
import { serverErrorKey } from './authErrors'
import { AuthPage } from './AuthPage'
import { CredentialsForm, type Credentials } from './CredentialsForm'
import { GoogleButton } from './GoogleButton'

// Where a logged-in user lands until the router (ADR-0013) can send them back to the page they asked for.
const afterLogin = '/workflows'

async function logIn(body: Credentials) {
  try {
    const { data, response } = await api.POST('/auth/login', { body })
    if (!data) return serverErrorKey('login', response.status)
    saveSession(data)
    window.location.assign(afterLogin)
    return null
  } catch {
    return serverErrorKey('login', null)
  }
}

export function LoginPage() {
  const { t } = useTranslation()

  return (
    <AuthPage page="login">
      <CredentialsForm mode="login" onSubmit={logIn} />
      <GoogleButton />
      <p className="auth__switch">
        {t('auth.login.noAccount')} <a href="/register">{t('auth.login.registerLink')}</a>
      </p>
    </AuthPage>
  )
}
