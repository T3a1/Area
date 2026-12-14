import type { ReactNode } from 'react'
import { Icon } from './Icon'

// The ink banner of the mockups (4, 15): what went wrong, and the one thing to do about it.
export function Banner({ children, action, live = true }: { children: ReactNode; action?: ReactNode; live?: boolean }) {
  return (
    <div role={live ? 'alert' : undefined} className="flex flex-wrap items-center gap-4 px-5.5 py-4 rounded-2xl bg-ink text-paper">
      <Icon name="alert" className="text-alert-icon size-6" />
      <p className="flex-1 min-w-48">{children}</p>
      {action}
    </div>
  )
}

// A text action on the ink banner: underlined, paper on ink.
export const bannerActionClass =
  'min-h-11 px-2 -mx-2 rounded-s text-sm font-bold underline text-paper bg-transparent cursor-pointer hover:text-paper hover:bg-secondary'
