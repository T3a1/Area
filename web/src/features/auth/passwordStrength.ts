import { passwordMinLength } from './authErrors.ts'

// 0 to 4 bars under a new password (mockup 2). Advice only: the server checks the length alone.
export type Strength = 0 | 1 | 2 | 3 | 4

export function passwordStrength(password: string): Strength {
  if (password === '') return 0
  if (password.length < passwordMinLength) return 1
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(password)).length
  const score = 1 + (kinds >= 2 ? 1 : 0) + (kinds >= 3 ? 1 : 0) + (kinds === 4 || password.length >= 20 ? 1 : 0)
  return Math.min(score, 4) as Strength
}
