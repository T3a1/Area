import { useEffect, useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { api } from '../../api/client'
import { useDocumentTitle } from '../../lib/hooks'
import { Button, ButtonLink } from '../../ui'
import { AuthPage } from './AuthPage'
import { serverErrorKey } from './authErrors'
import { CredentialsForm, type Credentials } from './CredentialsForm'
import { GoogleButton } from './GoogleButton'

// Mockup 2, then mockup 3 once the form is sent. There is no user name on the server yet.
export function RegisterPage() {
  const { t } = useTranslation()
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [lastEmail, setLastEmail] = useState<string | undefined>()

  async function register(body: Credentials) {
    try {
      const { response } = await api.POST('/auth/register', { body })
      if (!response.ok) return serverErrorKey('register', response.status)
      setSentTo(body.email)
      setLastEmail(body.email)
      return null
    } catch {
      return serverErrorKey('register', null)
    }
  }

  if (sentTo) return <MailSent email={sentTo} onChangeAddress={() => setSentTo(null)} />

  return (
    <AuthPage page="register">
      <CredentialsForm mode="register" onSubmit={register} initialEmail={lastEmail} />
      <GoogleButton label="signUp" />
      <p className="text-center text-muted">
        {t('auth.register.haveAccount')} <Link to="/login">{t('auth.register.logInLink')}</Link>
      </p>
    </AuthPage>
  )
}

// Mockup 3. The server answers the same for a taken address, so this must not claim a mail was sent.
function MailSent({ email, onChangeAddress }: { email: string; onChangeAddress: () => void }) {
  const { t } = useTranslation()
  const headingRef = useRef<HTMLHeadingElement>(null)
  useDocumentTitle(t('auth.register.sentTitle'))

  // The form is gone: move focus to the message that replaced it.
  useEffect(() => headingRef.current?.focus(), [])

  return (
    <div className="flex justify-center px-6 py-12">
      <section aria-labelledby="sent-title" className="flex w-full max-w-[592px] flex-col gap-6">
        <div aria-hidden="true" className="relative h-75 overflow-hidden rounded-5xl bg-yellow">
          <span className="absolute left-9 top-9 size-21 rounded-3xl bg-violet" />
          <span className="absolute bottom-9 right-12 size-24 rounded-full bg-mint" />
          <span className="absolute left-1/2 top-1/2 flex h-23 w-33 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-3xl border-[6px] border-ink bg-paper">
            <span className="mt-[-28px] size-12 rotate-45 border-b-[6px] border-r-[6px] border-ink" />
          </span>
        </div>
        <h1 id="sent-title" ref={headingRef} tabIndex={-1} className="type-screen-title focus:outline-none">
          {t('auth.register.sentTitle')}
        </h1>
        <p className="text-secondary">
          <Trans i18nKey="auth.register.sentBody" values={{ email }} components={{ strong: <strong className="text-ink" /> }} />
        </p>
        <ButtonLink to="/login" className="w-full">
          {t('auth.register.confirmedLink')}
        </ButtonLink>
        <Button variant="ghost" className="self-center underline" onClick={onChangeAddress}>
          {t('auth.register.changeAddress')}
        </Button>
      </section>
    </div>
  )
}
