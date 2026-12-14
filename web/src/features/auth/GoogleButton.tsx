import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { baseUrl } from '../../api/client'
import { Alert } from '../../ui'
import type { GoogleErrorKey } from './authErrors'
import { codeChallenge, googleReturnPath, googleStartUrl, randomValue, saveAttempt } from './googleSignIn'

// Leaves for Google through the server; GoogleReturnPage takes over when the browser comes back.
export function GoogleButton({ label }: { label: 'start' | 'signUp' }) {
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
      window.location.assign(googleStartUrl(baseUrl, window.location.origin + googleReturnPath, attempt.state, challenge))
    } catch {
      setBusy(false)
      setError('googleUnavailable')
      requestAnimationFrame(() => alertRef.current?.focus())
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-4 text-muted text-sm font-bold before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
        {t('auth.google.or')}
      </p>
      {error && <Alert ref={alertRef}>{t(`auth.errors.${error}`)}</Alert>}
      <button
        type="button"
        aria-disabled={busy || undefined}
        onClick={() => void start()}
        className="flex items-center gap-4 h-control-xl px-3.5 rounded-2xl bg-yellow text-ink font-bold cursor-pointer hover:bg-glass-strong hover:outline-2 hover:outline-ink aria-disabled:cursor-progress"
      >
        <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-s bg-paper text-[13px] font-extrabold">
          G
        </span>
        {t(busy ? 'auth.google.busy' : `auth.google.${label}`)}
      </button>
    </div>
  )
}
