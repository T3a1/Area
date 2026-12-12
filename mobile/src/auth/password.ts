/** Shortest password the server accepts (`RegisterDto`). */
export const PASSWORD_MIN_LENGTH = 12;

/** Longest password the server accepts (`RegisterDto`). */
export const PASSWORD_MAX_LENGTH = 128;

/** Password strength, from 0 (empty or very weak) to 4 (excellent). */
export type PasswordStrength = 0 | 1 | 2 | 3 | 4;

/**
 * Scores a password for the strength meter. One point for each rule met:
 * minimum length, mixed case, a digit, a symbol or 16 characters or more.
 * Only a hint for the user: the server checks the length itself.
 *
 * @param password Password typed by the user.
 * @returns A score from 0 to 4.
 */
export function passwordStrength(password: string): PasswordStrength {
  let score = 0;
  if (password.length >= PASSWORD_MIN_LENGTH)
    score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password))
    score++;
  if (/\d/.test(password))
    score++;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 16)
    score++;
  return score as PasswordStrength;
}
