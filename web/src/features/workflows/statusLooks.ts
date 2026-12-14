import type { IconName } from '../../ui/Icon'

// Colour, icon and word together: a state is never shown by colour alone (docs/design, section 3).
export const statusLooks = {
  succeeded: { tile: 'bg-mint text-success', word: 'text-success', icon: 'check' },
  failed: { tile: 'bg-pink text-danger', word: 'text-danger', icon: 'alert' },
  running: { tile: 'bg-yellow text-warning', word: 'text-warning', icon: 'retry' },
  skipped: { tile: 'bg-surface text-muted', word: 'text-muted', icon: 'skip' },
} as const satisfies Record<string, { tile: string; word: string; icon: IconName }>
