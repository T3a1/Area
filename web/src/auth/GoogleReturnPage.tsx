import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../api/client'
import { saveSession } from '../api/session'
import type { GoogleErrorKey } from './authErrors'
import { AuthPage } from './AuthPage'
import { readGoogleReturn, takeAttempt } from './googleSignIn'

// Same landing page as the password login.
const afterLogin = '/workflows'

// The return address given to GET /auth/google: /auth/google?state=…&code=… or &error=…
export function GoogleReturnPage() {
  const { t } = useTranslation()
  const [error, setError] = useState<GoogleErrorKey | null>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const started = useRef(false)

  useEffect(() => {
    // The attempt is single use: StrictMode's second effect run must not see it gone.
    if (started.current) return
    started.current = true
    const result = readGoogleReturn(new URLSearchParams(window.location.search), takeAttempt())
    // The code must not stay in the address bar or the history.
    window.history.replaceState(null, '', window.location.pathname)

    const outcome: Promise<GoogleErrorKey | null> =
      'error' in result
        ? Promise.resolve(result.error)
        : api.POST('/auth/google/session', { body: result }).then(
            ({ data, response }) => {
              if (!data) return response.status === 400 ? 'googleExpired' : 'server'
              saveSession(data)
              window.location.replace(afterLogin)
              return null
            },
            () => 'network',
          )
    void outcome.then((key) => key && setError(key))
  }, [])

  useEffect(() => {
    if (error) alertRef.current?.focus()
  }, [error])

  return (
    <AuthPage page="google">
      <div ref={alertRef} className="auth-alert" role="alert" tabIndex={-1}>
        {error && t(`auth.errors.${error}`)}
      </div>
      {error ? (
        <a className="button button--primary" href="/login">
          {t('auth.google.backLink')}
        </a>
      ) : (
        <p role="status">{t('auth.google.finishing')}</p>
      )}
    </AuthPage>
  )
}
