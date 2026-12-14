import { cx } from './cx'

// Class names of the Blocs controls, for elements that cannot use the components (router links, cards in lists).

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'

// Blocs buttons: primary is ink and 56 high, secondary a 2px ink outline and 52 high.
const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'min-h-control-xl px-6 rounded-2xl bg-ink text-paper hover:bg-secondary hover:text-paper',
  secondary: 'min-h-control-l px-5 rounded-xl border-2 border-ink bg-paper text-ink hover:bg-surface hover:text-ink',
  ghost: 'min-h-control-s px-3 rounded-l bg-transparent text-ink hover:bg-surface hover:text-ink',
  soft: 'min-h-control-m px-5.5 rounded-full bg-surface text-ink text-[15px] hover:bg-line hover:text-ink',
  danger: 'min-h-control-l px-5 rounded-xl border-2 border-danger bg-paper text-danger hover:bg-pink hover:text-danger',
}

export function buttonClass(variant: ButtonVariant = 'primary', className?: string): string {
  return cx(
    'inline-flex items-center justify-center gap-2 type-button no-underline cursor-pointer select-none',
    'aria-disabled:cursor-progress aria-disabled:opacity-80',
    buttonVariants[variant],
    className,
  )
}

// Blocs text field: 52 high, 2px ink border, radius 16; red border when invalid.
export const controlClass =
  'w-full min-h-control-l px-4 rounded-l border-2 border-ink bg-paper text-ink type-body placeholder:text-control-off aria-invalid:border-danger'

export type Pastel = 'violet' | 'mint' | 'yellow' | 'pink' | 'blue'
export type CardTone = Pastel | 'surface' | 'paper'

const cardTones: Record<CardTone, string> = {
  violet: 'bg-violet',
  mint: 'bg-mint',
  yellow: 'bg-yellow',
  pink: 'bg-pink',
  blue: 'bg-blue',
  surface: 'bg-surface',
  paper: 'bg-paper border-2 border-line',
}

// Blocs card: a big rounded block, no shadow, no border; the pastel says what it is.
export function cardClass(tone: CardTone = 'surface', className?: string): string {
  return cx('rounded-4xl p-5 text-ink', cardTones[tone], className)
}

// The ids of a field's hint and error, for aria-describedby.
export function describedBy(id: string, hint: unknown, error: unknown): string | undefined {
  return [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined
}
