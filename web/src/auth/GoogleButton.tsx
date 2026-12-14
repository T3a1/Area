import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { baseUrl } from '../api/client'
import type { GoogleErrorKey } from './authErrors'
import { codeChallenge, googleReturnPath, googleStartUrl, randomValue, saveAttempt } from './googleSignIn'

// Leaves for Google through the server; GoogleReturnPage takes over when the browser comes back.
export function GoogleButton() {
  const { t } = useTranslation()
  const alertRef = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<GoogleErrorKey | null>(null)

  async function start() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const attempt = { state: randomValue(), codeVerifier: randomValue() }
      const challenge = await codeChallenge(attempt.codeVerifier)
      saveAttempt(attempt)
      // A full page load: Google needs the whole window, not a fetch.
      window.location.assign(
        googleStartUrl(baseUrl, window.location.origin + googleReturnPath, attempt.state, challenge),
      )
    } catch {
      setBusy(false)
      setError('googleUnavailable')
      requestAnimationFrame(() => alertRef.current?.focus())
    }
  }

  return (
    <div className="auth-google">
      <p className="auth-google__or">{t('auth.google.or')}</p>
      <div ref={alertRef} className="auth-alert" role="alert" tabIndex={-1}>
        {error && t(`auth.errors.${error}`)}
      </div>
      <button className="button button--secondary" type="button" aria-disabled={busy || undefined} onClick={start}>
        {t(busy ? 'auth.google.busy' : 'auth.google.start')}
      </button>
    </div>
  )
}
