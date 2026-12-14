import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from '@tanstack/react-router'
import { api } from '../../api/client'
import { saveSession } from '../../api/session'
import { Alert, ButtonLink, Loading } from '../../ui'
import { AuthPage } from './AuthPage'
import type { GoogleErrorKey } from './authErrors'
import { readGoogleReturn, takeAttempt } from './googleSignIn'

// The return address given to GET /auth/google: /auth/google?state=…&code=… or &error=…
export function GoogleReturnPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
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
              void navigate({ to: '/', replace: true })
              return null
            },
            () => 'network',
          )
    void outcome.then((key) => key && setError(key))
  }, [navigate])

  useEffect(() => {
    if (error) alertRef.current?.focus()
  }, [error])

  return (
    <AuthPage page="google">
      {error ? (
        <>
          <Alert ref={alertRef}>{t(`auth.errors.${error}`)}</Alert>
          <ButtonLink to="/login" className="w-full">
            {t('auth.google.backLink')}
          </ButtonLink>
        </>
      ) : (
        <Loading label={t('auth.google.finishing')} />
      )}
    </AuthPage>
  )
}
