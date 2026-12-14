import { Outlet } from '@tanstack/react-router'

// Login, sign-up and the pages around them: no app navigation. Each page lays itself out with
// AuthPage (split with an illustration, or one centred column).
export function AuthLayout() {
  return (
    <main id="main" tabIndex={-1} className="min-h-svh focus:outline-none">
      <Outlet />
    </main>
  )
}
