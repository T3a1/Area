import type { ReactNode } from 'react'
import { cx } from './cx'

type SwitchProps = { checked: boolean; busy?: boolean; onChange: () => void; children: ReactNode; hideLabel?: boolean; big?: boolean }

// Blocs switch: ink track when on, control-off when off. `hideLabel` keeps the label for screen
// readers only, where the card around the switch already says what it turns on (mockup 4).
export function Switch({ checked, busy = false, onChange, children, hideLabel = false, big = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-disabled={busy || undefined}
      onClick={busy ? undefined : onChange}
      className="inline-flex items-center gap-3 min-h-11 rounded-full type-label cursor-pointer aria-disabled:cursor-progress"
    >
      <span
        aria-hidden="true"
        className={cx('relative inline-block rounded-full transition-colors', big ? 'w-14 h-8' : 'w-12 h-7', checked ? 'bg-ink' : 'bg-control-off')}
      >
        <span
          className={cx(
            'absolute top-[3px] rounded-full bg-paper transition-[left]',
            big ? 'size-6.5' : 'size-5.5',
            checked ? (big ? 'left-[27px]' : 'left-[23px]') : 'left-[3px]',
          )}
        />
      </span>
      <span className={cx(hideLabel && 'sr-only')}>{children}</span>
    </button>
  )
}
