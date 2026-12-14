import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { Alert, Button, TextField } from '../../ui'
import { AuthPage } from './AuthPage'
import { emailMaxLength, validateCredentials } from './authErrors'

// The server has no password reset yet (no route in openapi.json): the page checks the address,
// then says so plainly and offers the other ways in, instead of pretending a mail was sent.
export function ForgotPasswordPage() {
  const { t } = useTranslation()
  const emailRef = useRef<HTMLInputElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | undefined>()
  const [sent, setSent] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors = validateCredentials(emailRef.current?.value ?? '', 'x', false)
    setError(errors.email && t(`auth.errors.${errors.email}`))
    if (errors.email) return emailRef.current?.focus()
    setSent(true)
    requestAnimationFrame(() => resultRef.current?.focus())
  }

  return (
    <AuthPage page="forgotPassword">
      {sent ? (
        <Alert ref={resultRef} tone="info" heading={2} title={t('auth.forgot.unavailableTitle')}>
          <p>{t('auth.forgot.unavailableBody')}</p>
        </Alert>
      ) : (
        <form className="flex flex-col gap-5" noValidate onSubmit={submit}>
          <TextField
            ref={emailRef}
            name="email"
            type="email"
            label={t('auth.email')}
            autoComplete="username"
            maxLength={emailMaxLength}
            required
            error={error}
          />
          <Button type="submit" className="w-full">
            {t('auth.forgot.submit')}
          </Button>
        </form>
      )}
      <p>
        <Link to="/login">{t('auth.forgot.backLink')}</Link>
      </p>
    </AuthPage>
  )
}
