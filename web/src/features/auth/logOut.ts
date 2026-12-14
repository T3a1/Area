import { api } from '../../api/client'
import { clearSession, readSession } from '../../api/session'

// Ends the session on the server, then forgets it here; the router then sends the user to /login.
export async function logOut(): Promise<void> {
  const session = readSession()
  try {
    if (session) await api.POST('/auth/logout', { params: { header: { authorization: `Bearer ${session.token}` } } })
  } catch {
    // The token is dropped here anyway; the server lets it expire.
  }
  clearSession('loggedOut')
}
