// Where to go after logging in: only a path of this site, never another origin (open redirect).
export function safeRedirect(redirect: string | undefined, fallback = '/workflows'): string {
  if (!redirect || !redirect.startsWith('/') || redirect.startsWith('//') || redirect.startsWith('/\\')) return fallback
  // The login pages themselves would loop.
  if (/^\/(login|register|auth\/google)(\/|\?|$)/.test(redirect)) return fallback
  return redirect
}
