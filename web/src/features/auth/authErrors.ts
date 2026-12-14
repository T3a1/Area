// Keys under `auth.errors` in the locale files: the screens never show the server's own text.

export type FieldErrorKey = 'emailRequired' | 'emailInvalid' | 'passwordRequired' | 'passwordTooShort' | 'passwordMismatch'

export type ServerErrorKey =
  | 'invalidRequest'
  | 'wrongCredentials'
  | 'notConfirmed'
  | 'tokenInvalid'
  | 'network'
  | 'server'

// `googleUnavailable`: the browser cannot compute the PKCE challenge (no Web Crypto, blocked storage).
export type GoogleErrorKey =
  | 'googleCancelled'
  | 'googleAccountExists'
  | 'googleEmailNotVerified'
  | 'googleExpired'
  | 'googleUnavailable'
  | 'network'
  | 'server'

export type AuthRequest ='register' | 'confirm' | 'login'

export type FieldErrors = {
  email?: FieldErrorKey
  password?: FieldErrorKey
  confirmation?: FieldErrorKey
}

// Same bounds as RegisterDto in the OpenAPI description.
export const passwordMinLength = 12
export const passwordMaxLength = 128
export const emailMaxLength = 254

// Checked before sending so the user gets a translated message next to the field.
// The login form does not check the length: older passwords stay accepted if the rule changes.
// `confirmation` is the second password field of the sign-up form.
export function validateCredentials(email: string, password: string, newPassword: boolean, confirmation?: string): FieldErrors {
  const errors: FieldErrors = {}
  const address = email.trim()
  if (address === '') errors.email = 'emailRequired'
  else if (!/^[^\s@]+@[^\s@]+$/.test(address)) errors.email = 'emailInvalid'
  if (password === '') errors.password = 'passwordRequired'
  else if (newPassword && password.length < passwordMinLength) errors.password = 'passwordTooShort'
  if (confirmation !== undefined && confirmation !== password) errors.confirmation = 'passwordMismatch'
  return errors
}

// `status` is null when the request never got an answer (offline, server down, CORS).
export function serverErrorKey(request: AuthRequest, status: number | null): ServerErrorKey {
  if (status === null) return 'network'
  if (status === 400) return request === 'confirm' ? 'tokenInvalid' : 'invalidRequest'
  if (status === 401 && request === 'login') return 'wrongCredentials'
  if (status === 403 && request === 'login') return 'notConfirmed'
  return 'server'
}
