import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { cx } from '../../ui'
import { insertAt, type KeyPathSource } from './keyPaths'

type KeyPathPickerProps = {
  id: string
  fieldLabel: string
  sources: KeyPathSource[]
  target: RefObject<HTMLInputElement | HTMLTextAreaElement | null>
  value: string
  onInsert: (value: string) => void
}

// "Insert data": a native select next to a field, so it works with the keyboard and screen readers.
// Picking a path writes `{{ trigger.title }}` where the cursor was, then gives focus back to the field.
export function KeyPathPicker({ id, fieldLabel, sources, target, value, onInsert }: KeyPathPickerProps) {
  const { t } = useTranslation()
  if (sources.length === 0) return null

  function pick(path: string) {
    if (!path) return
    const field = target.current
    const start = field?.selectionStart ?? value.length
    const end = field?.selectionEnd ?? value.length
    const next = insertAt(value, start, end, path)
    onInsert(next.value)
    requestAnimationFrame(() => {
      field?.focus()
      field?.setSelectionRange(next.cursor, next.cursor)
    })
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="sr-only">
        {t('builder.keyPath.label', { field: fieldLabel })}
      </label>
      <select
        id={id}
        value=""
        onChange={(event) => pick(event.target.value)}
        className={cx('self-start max-w-full min-h-control-s px-3 rounded-l border-2 border-line bg-paper type-caption font-bold cursor-pointer')}
      >
        <option value="">{t('builder.keyPath.insert')}</option>
        {sources.map((source) => (
          <optgroup key={source.id} label={source.label}>
            {source.paths.map((path) => (
              <option key={path.path} value={path.path}>
                {path.description ?? path.path}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  )
}
