import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../api/client'
import { serverErrorKey, type ServerErrorKey } from './authErrors'
import { AuthPage } from './AuthPage'

type State = { step: 'ready' | 'busy' | 'done' } | { step: 'error'; error: ServerErrorKey | 'tokenMissing' }

// Opened from the link in the confirmation mail: /confirm?token=…
export function ConfirmPage() {
  const { t } = useTranslation()
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token'))
  const [state, setState] = useState<State>(token ? { step: 'ready' } : { step: 'error', error: 'tokenMissing' })
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (state.step === 'done' || state.step === 'error') resultRef.current?.focus()
  }, [state.step])

  // A button, not a request on page load: a mail scanner that opens the link must not use the
  // single-use token (ADR-0016).
  async function confirm() {
    if (!token || state.step === 'busy') return
    setState({ step: 'busy' })
    try {
      const { response } = await api.POST('/auth/confirm', { body: { token } })
      setState(response.ok ? { step: 'done' } : { step: 'error', error: serverErrorKey('confirm', response.status) })
    } catch {
      setState({ step: 'error', error: serverErrorKey('confirm', null) })
    }
  }

  if (state.step === 'done') {
    return (
      <AuthPage page="confirm">
        <div ref={resultRef} className="auth-notice" role="status" tabIndex={-1}>
          <h2>{t('auth.confirm.doneTitle')}</h2>
          <p>{t('auth.confirm.doneBody')}</p>
        </div>
        <a className="button button--primary" href="/login">
          {t('auth.confirm.logInLink')}
        </a>
      </AuthPage>
    )
  }

  const canRetry = state.step !== 'error' || state.error === 'network' || state.error === 'server'

  return (
    <AuthPage page="confirm">
      <div ref={resultRef} className="auth-alert" role="alert" tabIndex={-1}>
        {state.step === 'error' && t(`auth.errors.${state.error}`)}
      </div>
      {canRetry ? (
        <button className="button button--primary" type="button" aria-disabled={state.step === 'busy' || undefined} onClick={confirm}>
          {t(state.step === 'busy' ? 'auth.confirm.busy' : 'auth.confirm.submit')}
        </button>
      ) : (
        <p className="auth__switch">
          <a href="/register">{t('auth.confirm.registerLink')}</a>
        </p>
      )}
    </AuthPage>
  )
}
