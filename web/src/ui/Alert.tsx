import { forwardRef, type ReactNode } from 'react'
import { cx } from './cx'

type Tone = 'danger' | 'success' | 'info'

// Blocs blocks: pink for an error, mint for a success, surface for information. Ink text on all of them.
const tones: Record<Tone, string> = { danger: 'bg-pink', success: 'bg-mint', info: 'bg-surface' }

// `heading` makes the title a real heading (h2 / h3) when the block replaces a form or a page part.
type AlertProps = { tone?: Tone; title?: ReactNode; heading?: 2 | 3; children?: ReactNode; className?: string; live?: boolean }

// `live` adds role="alert" (danger) or role="status": use it when the block appears after an action.
export const Alert = forwardRef<HTMLDivElement, AlertProps>(function Alert(
  { tone = 'danger', title, heading, children, className, live = true },
  ref,
) {
  const role = live ? (tone === 'danger' ? 'alert' : 'status') : undefined
  const Title = heading === 2 ? 'h2' : heading === 3 ? 'h3' : 'p'
  return (
    <div ref={ref} role={role} tabIndex={-1} className={cx('flex flex-col items-start gap-2 p-4 rounded-2xl text-ink', tones[tone], className)}>
      {title && <Title className="type-row-title">{title}</Title>}
      {children}
    </div>
  )
})

// Always in the page: a live region added together with its text is not announced by every reader.
export function LiveRegion({ message, assertive = false }: { message: string; assertive?: boolean }) {
  return (
    <p className="sr-only" role={assertive ? 'alert' : 'status'} aria-live={assertive ? 'assertive' : 'polite'}>
      {message}
    </p>
  )
}

export function Loading({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-3 text-muted">
      <span aria-hidden="true" className="size-4 rounded-full border-2 border-line border-t-ink animate-spin" />
      {label}
    </p>
  )
}
