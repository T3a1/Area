import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../api/client'
import { serverErrorKey } from './authErrors'
import { AuthPage } from './AuthPage'
import { CredentialsForm, type Credentials } from './CredentialsForm'
import { GoogleButton } from './GoogleButton'

export function RegisterPage() {
  const { t } = useTranslation()
  const [sentTo, setSentTo] = useState<string | null>(null)
  const sentRef = useRef<HTMLHeadingElement>(null)

  // The form is gone: move focus to the message that replaced it.
  useEffect(() => {
    if (sentTo) sentRef.current?.focus()
  }, [sentTo])

  async function register(body: Credentials) {
    try {
      const { response } = await api.POST('/auth/register', { body })
      if (!response.ok) return serverErrorKey('register', response.status)
      setSentTo(body.email)
      return null
    } catch {
      return serverErrorKey('register', null)
    }
  }

  return (
    <AuthPage page="register">
      {sentTo ? (
        <div className="auth-notice">
          <h2 ref={sentRef} tabIndex={-1}>
            {t('auth.register.sentTitle')}
          </h2>
          {/* The server answers the same for a taken address, so this must not claim a mail was sent. */}
          <p>{t('auth.register.sentBody', { email: sentTo })}</p>
        </div>
      ) : (
        <>
          <CredentialsForm mode="register" onSubmit={register} />
          <GoogleButton />
        </>
      )}
      <p className="auth__switch">
        {t('auth.register.haveAccount')} <a href="/login">{t('auth.register.logInLink')}</a>
      </p>
    </AuthPage>
  )
}
