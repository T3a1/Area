import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { NodeSchema } from '../api/about'
import { isFormField, isRequired, paramValue, type ParamInput, type ServiceStepData } from './builderState'
import { numberKeyPathExample } from './stepText'

type StepParamsFormProps = {
  id: string
  data: ServiceStepData
  onChange: (params: Record<string, ParamInput>) => void
}

// "channel_id" reads "Channel id": the schema has no display name for its fields (ADR-0011).
function fieldLabel(key: string): string {
  const words = key.replace(/[_-]+/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

// The selected step's parameters, generated from its schema in about.json and edited outside the canvas.
// Mount it with `key={id}`: what the user has left is remembered per step.
export function StepParamsForm({ id, data, onChange }: StepParamsFormProps) {
  const { t } = useTranslation()
  // An error shows once the user has left the field, not while they are still typing in it.
  const [left, setLeft] = useState<string[]>([])
  const fields = Object.entries(data.paramsSchema.properties ?? {})
  const titleId = `params-${id}-title`

  function set(key: string, value: ParamInput) {
    onChange({ ...data.params, [key]: value })
  }

  function leave(key: string) {
    if (!left.includes(key)) setLeft([...left, key])
  }

  function field(key: string, schema: NodeSchema) {
    const fieldId = `param-${id}-${key}`
    const hintId = `${fieldId}-hint`
    const errorId = `${fieldId}-error`
    const required = isRequired(data.paramsSchema, key)
    const label = (
      <label htmlFor={fieldId}>
        {fieldLabel(key)}
        {required && <span className="field__required"> {t('builder.params.required')}</span>}
      </label>
    )

    if (!isFormField(schema)) {
      return (
        <div className="field" key={key}>
          <p className="field__label">{fieldLabel(key)}</p>
          <p className="field__hint">{t('builder.params.unsupported')}</p>
        </div>
      )
    }

    const input = data.params[key]
    if (schema.type === 'boolean') {
      return (
        <div className="field field--checkbox" key={key}>
          <input
            id={fieldId}
            type="checkbox"
            checked={input === true}
            aria-describedby={schema.description ? hintId : undefined}
            onChange={(event) => set(key, event.target.checked)}
          />
          {label}
          {schema.description && (
            <p id={hintId} className="field__hint">
              {schema.description}
            </p>
          )}
        </div>
      )
    }

    const result = paramValue(schema, input, required)
    const error = left.includes(key) && 'error' in result ? result.error : null
    const numeric = schema.type === 'number' || schema.type === 'integer'
    const hint = [schema.description, numeric && t('builder.params.numberHint', { example: numberKeyPathExample })]
      .filter(Boolean)
      .join(' ')
    const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined
    const text = typeof input === 'string' ? input : ''
    const common = {
      id: fieldId,
      value: text,
      'aria-required': required || undefined,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': describedBy,
      onBlur: () => leave(key),
    }

    return (
      <div className="field" key={key}>
        {label}
        {schema.enum ? (
          <select {...common} onChange={(event) => set(key, event.target.value)}>
            <option value="">{t('builder.params.choose')}</option>
            {schema.enum.map((option) => (
              <option key={String(option)} value={String(option)}>
                {String(option)}
              </option>
            ))}
          </select>
        ) : (
          <input
            {...common}
            type="text"
            inputMode={numeric ? 'decimal' : undefined}
            spellCheck={false}
            onChange={(event) => set(key, event.target.value)}
          />
        )}
        {hint && (
          <p id={hintId} className="field__hint">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} className="field__error">
            {t(`builder.params.error.${error}`)}
          </p>
        )}
      </div>
    )
  }

  return (
    <section className="builder-panel" aria-labelledby={titleId}>
      <h3 id={titleId}>{t('builder.params.title', { description: data.description })}</h3>
      {fields.length === 0 ? (
        <p className="builder__help">{t('builder.params.empty')}</p>
      ) : (
        <>
          <p className="builder__help">{t('builder.params.help')}</p>
          {fields.map(([key, schema]) => field(key, schema))}
        </>
      )}
    </section>
  )
}
