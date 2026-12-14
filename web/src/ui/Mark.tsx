import { cx } from './cx'

type MarkSize = 's' | 'm' | 'l' | 'xl'

const sizes: Record<MarkSize, string> = {
  s: 'size-9 rounded-s text-[13px]',
  m: 'size-11 rounded-m text-sm',
  l: 'size-16 rounded-2xl text-xl',
  xl: 'size-22 rounded-3xl text-[28px]',
}

// A service's two letters on a light square (docs/design/mockup/web). Decorative: the service name is
// always written next to it.
const backgrounds = {
  glass: 'bg-glass',
  paper: 'bg-paper',
  violet: 'bg-violet',
  mint: 'bg-mint',
  yellow: 'bg-yellow',
  pink: 'bg-pink',
  blue: 'bg-blue',
} as const

type MarkProps = { letters: string; size?: MarkSize; background?: keyof typeof backgrounds; solid?: boolean; className?: string }

// `solid` is a paper square, for a mark on a pastel block.
export function Mark({ letters, size = 'm', background = 'glass', solid = false, className }: MarkProps) {
  return (
    <span
      aria-hidden="true"
      className={cx('flex flex-none items-center justify-center font-extrabold text-ink', sizes[size], backgrounds[solid ? 'paper' : background], className)}
    >
      {letters}
    </span>
  )
}
