// Joins class names, skipping the falsy ones: cx('a', busy && 'b').
export function cx(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(' ')
}
