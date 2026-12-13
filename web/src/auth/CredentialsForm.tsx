import { useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  emailMaxLength,
  passwordMaxLength,
  validateCredentials,
  type FieldErrors,
  type ServerErrorKey,
} from './authErrors'

export type Credentials = { email: string; password: string }

type CredentialsFormProps = {
  mode: 'register' | 'login'
  // Resolves to the error to show, or null when the parent took over (redirect, success message).
  onSubmit: (credentials: Credentials) => Promise<ServerErrorKey | null>
}

// Email and password form shared by the register and login pages.
export function CredentialsForm({ mode, onSubmit }: CredentialsFormProps) {
  const { t } = useTranslation()
  const id = useId()
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<ServerErrorKey | null>(null)
  const [busy, setBusy] = useState(false)

  const newPassword = mode === 'register'
  const emailErrorId = `${id}-email-error`
  const passwordHintId = `${id}-password-hint`
  const passwordErrorId = `${id}-password-error`

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // aria-disabled keeps the button focusable, so a second Enter lands here.
    if (busy) return
    const email = emailRef.current?.value.trim() ?? ''
    const password = passwordRef.current?.value ?? ''
    const errors = validateCredentials(email, password, newPassword)
    setFieldErrors(errors)
    setServerError(null)
    if (errors.email) return emailRef.current?.focus()
    if (errors.password) return passwordRef.current?.focus()

    setBusy(true)
    const error = await onSubmit({ email, password })
    setBusy(false)
    if (error) {
      setServerError(error)
      // Wait for the alert to render before moving focus to it.
      requestAnimationFrame(() => alertRef.current?.focus())
    }
  }

  return (
    <form className="auth-form" noValidate onSubmit={handleSubmit}>
      {/* Always rendered: a live region added together with its text is not announced by every reader. */}
      <div ref={alertRef} className="auth-alert" role="alert" tabIndex={-1}>
        {serverError && t(`auth.errors.${serverError}`)}
      </div>

      <div className="auth-field">
        <label htmlFor={`${id}-email`}>{t('auth.email')}</label>
        <input
          ref={emailRef}
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete={newPassword ? 'email' : 'username'}
          maxLength={emailMaxLength}
          required
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? emailErrorId : undefined}
        />
        {fieldErrors.email && (
          <p id={emailErrorId} className="auth-field__error">
            {t(`auth.errors.${fieldErrors.email}`)}
          </p>
        )}
      </div>

      <div className="auth-field">
        <label htmlFor={`${id}-password`}>{t('auth.password')}</label>
        {newPassword && (
          <p id={passwordHintId} className="auth-field__hint">
            {t('auth.passwordHint')}
          </p>
        )}
        <input
          ref={passwordRef}
          id={`${id}-password`}
          name="password"
          type="password"
          autoComplete={newPassword ? 'new-password' : 'current-password'}
          maxLength={passwordMaxLength}
          required
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={
            [newPassword && passwordHintId, fieldErrors.password && passwordErrorId].filter(Boolean).join(' ') ||
            undefined
          }
        />
        {fieldErrors.password && (
          <p id={passwordErrorId} className="auth-field__error">
            {t(`auth.errors.${fieldErrors.password}`)}
          </p>
        )}
      </div>

      <button className="auth-form__submit" type="submit" aria-disabled={busy || undefined}>
        {t(busy ? `auth.${mode}.busy` : `auth.${mode}.submit`)}
      </button>
    </form>
  )
}
