import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { controlClass, cx, FieldShell } from '../../ui'
import type { ParamValues } from './draft'
import { KeyPathPicker } from './KeyPathPicker'
import type { KeyPathSource } from './keyPaths'
import { humanize, paramFields, type ParamError, type ParamField } from './params'
import type { NodeSchema } from '../../lib/catalogue'

type ParamsFormProps = {
  stepId: string
  schema: NodeSchema
  values: ParamValues
  // Shown after a save attempt: before that, an empty required field is not yet a mistake.
  errors: Record<string, ParamError>
  serverErrors: Record<string, string[]>
  sources: KeyPathSource[]
  onChange: (values: ParamValues) => void
}

// One field per property of the `params` schema (ADR-0011). Required fields are marked and refused when empty.
export function ParamsForm({ stepId, schema, values, errors, serverErrors, sources, onChange }: ParamsFormProps) {
  const { t } = useTranslation()
  const fields = paramFields(schema)

  if (fields.length === 0) return <p className="type-caption text-muted">{t('builder.params.none')}</p>

  return (
    <div className="flex flex-col gap-4">
      {fields.map((field) => (
        <ParamInput
          key={field.name}
          id={`param-${stepId}-${field.name}`}
          field={field}
          value={values[field.name] ?? ''}
          error={[errors[field.name] && t(`builder.params.errors.${errors[field.name]}`), ...(serverErrors[field.name] ?? [])]
            .filter(Boolean)
            .join(' ')}
          sources={sources}
          onChange={(value) => onChange({ ...values, [field.name]: value })}
        />
      ))}
    </div>
  )
}

// Long text gets a text area: message bodies, descriptions, comments.
const longText = /^(body|content|message|text|description|comment)$/

type ParamInputProps = {
  id: string
  field: ParamField
  value: string
  error: string
  sources: KeyPathSource[]
  onChange: (value: string) => void
}

function ParamInput({ id, field, value, error, sources, onChange }: ParamInputProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  const label = field.title ?? humanize(field.name)
  const hint = [sentence(field.description), typeHint(t, field)].filter(Boolean).join(' ')
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  const common = {
    id,
    value,
    required: field.required,
    'aria-required': field.required || undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
    spellCheck: false,
  }

  let control
  if (field.enum || field.type === 'boolean') {
    const choices = field.enum?.map(String) ?? ['true', 'false']
    control = (
      <select {...common} className={controlClass} onChange={(event) => onChange(event.target.value)}>
        <option value="">{t('builder.params.choose')}</option>
        {choices.map((choice) => (
          <option key={choice} value={choice}>
            {field.type === 'boolean' ? t(`builder.params.${choice as 'true' | 'false'}`) : choice}
          </option>
        ))}
      </select>
    )
  } else if (longText.test(field.name) || field.type === 'array' || field.type === 'object') {
    control = <textarea ref={ref} {...common} rows={3} className={cx(controlClass, 'py-3')} onChange={(event) => onChange(event.target.value)} />
  } else {
    control = (
      <input
        ref={ref}
        {...common}
        type="text"
        inputMode={field.type === 'number' || field.type === 'integer' ? 'decimal' : undefined}
        className={controlClass}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  }

  return (
    <FieldShell id={id} label={label} hint={hint || undefined} error={error || undefined} required={field.required}>
      {control}
      {!field.enum && field.type !== 'boolean' && (
        <KeyPathPicker id={`${id}-data`} fieldLabel={label} sources={sources} target={ref} value={value} onInsert={onChange} />
      )}
    </FieldShell>
  )
}

// Schema descriptions often have no final full stop: add one before the next sentence.
function sentence(text: string | undefined): string {
  const trimmed = text?.trim() ?? ''
  return trimmed === '' || /[.!?:]$/.test(trimmed) ? trimmed : `${trimmed}.`
}

function typeHint(t: ReturnType<typeof useTranslation>['t'], field: ParamField): string {
  if (field.type === 'number' || field.type === 'integer') return t('builder.params.hint.number')
  if (field.type === 'array' || field.type === 'object') return t('builder.params.hint.json')
  return ''
}
