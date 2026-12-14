import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, TextField, cx } from '../../ui'
import {
  emailMaxLength,
  passwordMaxLength,
  validateCredentials,
  type FieldErrors,
  type ServerErrorKey,
} from './authErrors'
import { passwordStrength } from './passwordStrength'

export type Credentials = { email: string; password: string }

type CredentialsFormProps = {
  mode: 'register' | 'login'
  // Resolves to the error to show, or null when the parent took over (redirect, success message).
  onSubmit: (credentials: Credentials) => Promise<ServerErrorKey | null>
  // Under the password field, e.g. the "Forgot your password?" link.
  passwordExtra?: ReactNode
  initialEmail?: string
}

const barColours = ['', 'bg-danger', 'bg-strength-medium', 'bg-accent', 'bg-accent']

// Email and password form shared by the register and login pages; sign-up adds the strength bars
// and a second password field (mockup 2).
export function CredentialsForm({ mode, onSubmit, passwordExtra, initialEmail }: CredentialsFormProps) {
  const { t } = useTranslation()
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const confirmationRef = useRef<HTMLInputElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<ServerErrorKey | null>(null)
  const [busy, setBusy] = useState(false)
  const [password, setPassword] = useState('')
  const newPassword = mode === 'register'
  const strength = passwordStrength(password)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const email = emailRef.current?.value.trim() ?? ''
    const errors = validateCredentials(email, password, newPassword, newPassword ? (confirmationRef.current?.value ?? '') : undefined)
    setFieldErrors(errors)
    setServerError(null)
    if (errors.email) return emailRef.current?.focus()
    if (errors.password) return passwordRef.current?.focus()
    if (errors.confirmation) return confirmationRef.current?.focus()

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
    <form className="flex flex-col gap-4.5" noValidate onSubmit={handleSubmit}>
      {serverError && <Alert ref={alertRef}>{t(`auth.errors.${serverError}`)}</Alert>}

      <TextField
        ref={emailRef}
        name="email"
        type="email"
        label={t('auth.email')}
        placeholder={t('auth.emailPlaceholder')}
        defaultValue={initialEmail}
        autoComplete={newPassword ? 'email' : 'username'}
        maxLength={emailMaxLength}
        required
        error={fieldErrors.email && t(`auth.errors.${fieldErrors.email}`)}
      />
      <div className="flex flex-col gap-2">
        <TextField
          ref={passwordRef}
          name="password"
          type="password"
          label={t('auth.password')}
          hint={newPassword ? t('auth.passwordHint') : undefined}
          autoComplete={newPassword ? 'new-password' : 'current-password'}
          maxLength={passwordMaxLength}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password && t(`auth.errors.${fieldErrors.password}`)}
        />
        {newPassword && password !== '' && (
          <div className="flex flex-col gap-1.5 max-w-lg">
            <div aria-hidden="true" className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((bar) => (
                <span key={bar} className={cx('h-1.5 rounded-full', bar <= strength ? barColours[strength] : 'bg-line')} />
              ))}
            </div>
            <p className="type-caption text-muted" aria-live="polite">
              {t(`auth.strength.${strength as 1 | 2 | 3 | 4}`)}
            </p>
          </div>
        )}
        {passwordExtra}
      </div>
      {newPassword && (
        <TextField
          ref={confirmationRef}
          name="confirmation"
          type="password"
          label={t('auth.confirmPassword')}
          autoComplete="new-password"
          maxLength={passwordMaxLength}
          required
          error={fieldErrors.confirmation && t(`auth.errors.${fieldErrors.confirmation}`)}
        />
      )}

      <Button type="submit" busy={busy} className="w-full max-w-lg">
        {t(busy ? `auth.${mode}.busy` : `auth.${mode}.submit`)}
      </Button>
    </form>
  )
}
