import { useTranslation } from 'react-i18next'
import { operators, type Comparison, type Operator } from './builderState'
import { keyPathExample } from './stepText'

type ConditionFormProps = {
  comparison: Comparison
  onChange: (comparison: Comparison) => void
}

// The condition's parameters (ADR-0008): edited here, outside the canvas, with plain form fields.
export function ConditionForm({ comparison, onChange }: ConditionFormProps) {
  const { t } = useTranslation()
  const hasRight = comparison.operator !== 'exists'

  return (
    <section className="builder-panel" aria-labelledby="condition-title">
      <h3 id="condition-title">{t('builder.condition.title')}</h3>
      <p className="builder__help">{t('builder.condition.help')}</p>

      <div className="field">
        <label htmlFor="condition-left">{t('builder.condition.left')}</label>
        <input
          id="condition-left"
          type="text"
          value={comparison.left}
          aria-describedby="condition-key-path"
          spellCheck={false}
          onChange={(event) => onChange({ ...comparison, left: event.target.value })}
        />
        <p id="condition-key-path" className="field__hint">
          {t('builder.condition.keyPathHint', { example: keyPathExample })}
        </p>
      </div>

      <div className="field">
        <label htmlFor="condition-operator">{t('builder.condition.operatorLabel')}</label>
        <select
          id="condition-operator"
          value={comparison.operator}
          onChange={(event) => onChange({ ...comparison, operator: event.target.value as Operator })}
        >
          {operators.map((operator) => (
            <option key={operator} value={operator}>
              {t(`builder.condition.operator.${operator}`)}
            </option>
          ))}
        </select>
      </div>

      {/* `exists` compares with nothing: the field goes away rather than sit there disabled. */}
      {hasRight && (
        <div className="field">
          <label htmlFor="condition-right">{t('builder.condition.right')}</label>
          <input
            id="condition-right"
            type="text"
            value={comparison.right}
            aria-describedby="condition-key-path"
            spellCheck={false}
            onChange={(event) => onChange({ ...comparison, right: event.target.value })}
          />
        </div>
      )}
    </section>
  )
}
