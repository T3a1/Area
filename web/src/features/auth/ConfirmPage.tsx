import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearch } from '@tanstack/react-router'
import { api } from '../../api/client'
import { Alert, Button, ButtonLink } from '../../ui'
import { AuthPage } from './AuthPage'
import { serverErrorKey, type ServerErrorKey } from './authErrors'

type State = { step: 'ready' | 'busy' | 'done' } | { step: 'error'; error: ServerErrorKey | 'tokenMissing' }

// Opened from the link in the confirmation mail: /confirm?token=…
export function ConfirmPage() {
  const { t } = useTranslation()
  const { token } = useSearch({ from: '/auth/confirm' })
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

  return (
    <AuthPage page="confirm">
      {state.step === 'done' ? (
        <>
          <Alert ref={resultRef} tone="success" heading={2} title={t('auth.confirm.doneTitle')}>
            <p>{t('auth.confirm.doneBody')}</p>
          </Alert>
          <ButtonLink to="/login" className="w-full">
            {t('auth.confirm.logInLink')}
          </ButtonLink>
        </>
      ) : state.step === 'error' ? (
        <>
          <Alert ref={resultRef}>
            <p>{t(`auth.errors.${state.error}`)}</p>
          </Alert>
          {state.error !== 'tokenMissing' && <Link to="/register">{t('auth.confirm.registerLink')}</Link>}
        </>
      ) : (
        <Button busy={state.step === 'busy'} className="w-full" onClick={() => void confirm()}>
          {t(state.step === 'busy' ? 'auth.confirm.busy' : 'auth.confirm.submit')}
        </Button>
      )}
    </AuthPage>
  )
}
