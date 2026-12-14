import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useRouterState } from '@tanstack/react-router'

// Around every page: the skip link, and focus moved to the new page after each navigation so
// keyboard and screen reader users start reading it from the top (the browser no longer reloads).
export function RootLayout() {
  const { t } = useTranslation()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  // The path focus was last moved for: the first load (and StrictMode's second effect run) moves nothing.
  const previous = useRef(pathname)

  useEffect(() => {
    if (previous.current === pathname) return
    previous.current = pathname
    document.getElementById('main')?.focus()
  }, [pathname])

  return (
    <>
      {/* Focus is moved by hand: the router handles the #main address change itself and would not move it. */}
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('main')?.focus()
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-l focus:bg-ink focus:text-paper"
      >
        {t('app.skipToContent')}
      </a>
      <Outlet />
    </>
  )
}
