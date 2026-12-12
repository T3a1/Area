/** Longest email the server accepts. */
export const EMAIL_MAX_LENGTH = 254;

/** Loose email check: the server validates the address itself. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+$/;

/**
 * Tells whether a string looks like an email address.
 *
 * @param email Address typed by the user, already trimmed.
 * @returns `true` if it has one `@` with text on both sides and no space.
 */
export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email);
}
