import { useTranslation } from 'react-i18next'
import type { CatalogueEntry, CatalogueService } from '../api/about'
import type { NodeKind } from './builderState'

type CatalogueProps = {
  services: CatalogueService[]
  triggerTaken: boolean
  conditionTaken: boolean
  onAdd: (kind: NodeKind, service: string, entry: CatalogueEntry) => void
  onAddCondition: () => void
}

// Real buttons outside the canvas: every step can be added with Tab and Enter alone.
export function Catalogue({ services, triggerTaken, conditionTaken, onAdd, onAddCondition }: CatalogueProps) {
  const { t } = useTranslation()

  if (services.length === 0) return <p className="catalogue__note">{t('builder.catalogue.empty')}</p>

  return (
    <>
      {/* The condition belongs to no service: it gets its own section before them. */}
      <section className="catalogue__service" aria-labelledby="catalogue-logic">
        <h3 id="catalogue-logic">{t('builder.catalogue.logic')}</h3>
        {conditionTaken && (
          <p id="catalogue-condition-taken" className="catalogue__note">
            {t('builder.catalogue.conditionTaken')}
          </p>
        )}
        <button
          type="button"
          className="catalogue__entry catalogue__entry--condition"
          aria-disabled={conditionTaken || undefined}
          aria-describedby={conditionTaken ? 'catalogue-condition-taken' : undefined}
          onClick={onAddCondition}
        >
          <span className="catalogue__description">{t('builder.catalogue.addCondition')}</span>
          <span className="catalogue__name">{t('builder.catalogue.conditionHint')}</span>
        </button>
      </section>
      {triggerTaken && (
        <p id="catalogue-trigger-taken" className="catalogue__note">
          {t('builder.catalogue.triggerTaken')}
        </p>
      )}
      {services.map((service, index) => (
        <section key={service.name} className="catalogue__service" aria-labelledby={`catalogue-service-${index}`}>
          <h3 id={`catalogue-service-${index}`}>{service.name}</h3>
          <EntryList
            kind="trigger"
            title={t('builder.catalogue.triggers')}
            entries={service.actions}
            action={t('builder.catalogue.addTrigger')}
            // aria-disabled rather than disabled: the button stays in the Tab order and the note explains why.
            disabled={triggerTaken}
            onPick={(entry) => onAdd('trigger', service.name, entry)}
          />
          <EntryList
            kind="reaction"
            title={t('builder.catalogue.reactions')}
            entries={service.reactions}
            action={t('builder.catalogue.addReaction')}
            disabled={false}
            onPick={(entry) => onAdd('reaction', service.name, entry)}
          />
        </section>
      ))}
    </>
  )
}

type EntryListProps = {
  // Gives the entries the colour of the step they add: violet trigger, mint reaction (Blocs).
  kind: NodeKind
  title: string
  entries: CatalogueEntry[]
  action: string
  disabled: boolean
  onPick: (entry: CatalogueEntry) => void
}

function EntryList({ kind, title, entries, action, disabled, onPick }: EntryListProps) {
  if (entries.length === 0) return null

  return (
    <>
      <h4 className="catalogue__kind">{title}</h4>
      <ul className={`catalogue__list catalogue__list--${kind}`}>
        {entries.map((entry) => (
          <li key={entry.name}>
            <button
              type="button"
              className="catalogue__entry"
              aria-disabled={disabled || undefined}
              aria-describedby={disabled ? 'catalogue-trigger-taken' : undefined}
              onClick={() => onPick(entry)}
            >
              {/* Hidden prefix rather than aria-label: the name must contain all the visible text (WCAG 2.5.3). */}
              <span className="catalogue__description">
                <span className="visually-hidden">{action} </span>
                {entry.description}
              </span>
              <code className="catalogue__name">{entry.name}</code>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
