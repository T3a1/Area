import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CatalogueService } from '../../lib/catalogue'
import { serviceMark } from '../../lib/serviceMark'
import { servicePastel } from '../../lib/servicePastel'
import { cx } from '../../ui'
import { Icon } from '../../ui/Icon'
import { pastelClass } from './pastel'

type TriggerStepProps = {
  catalogue: CatalogueService[]
  selected: { service: string; action: string } | null
  onPick: (service: string, action: string) => void
}

// Step 1 (mockup 6): a service, then one of its actions. Picking the action goes to step 2.
export function TriggerStep({ catalogue, selected, onPick }: TriggerStepProps) {
  const { t } = useTranslation()
  const withActions = catalogue.filter((service) => service.actions.length > 0)
  const [serviceName, setServiceName] = useState(selected?.service ?? withActions[0]?.name ?? null)
  const service = withActions.find((candidate) => candidate.name === serviceName)

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label={t('builder.trigger.services')} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {withActions.map((candidate) => (
          <button
            key={candidate.name}
            type="button"
            aria-pressed={candidate.name === serviceName}
            onClick={() => setServiceName(candidate.name)}
            className={cx(
              'flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl text-ink cursor-pointer outline-offset-[-3px] hover:outline-2 hover:outline-ink aria-pressed:outline-3 aria-pressed:outline-ink',
              pastelClass[servicePastel(candidate.name)],
            )}
          >
            <span aria-hidden="true" className="text-lg font-extrabold">
              {serviceMark(candidate.name, candidate.displayName)}
            </span>
            <span className="text-sm font-extrabold">{candidate.displayName}</span>
          </button>
        ))}
      </div>

      {service && (
        <section aria-labelledby="actions-title" className="flex flex-col gap-3">
          <h2 id="actions-title" className="text-lg font-bold text-secondary">
            {t('builder.trigger.actionsOf', { service: service.displayName })}
          </h2>
          <ul className="flex flex-col gap-3">
            {service.actions.map((action) => (
              <li key={action.name}>
                <button
                  type="button"
                  onClick={() => onPick(service.name, action.name)}
                  aria-current={selected?.service === service.name && selected.action === action.name ? 'true' : undefined}
                  className="flex w-full items-center gap-4 rounded-3xl bg-surface px-6 py-4 text-left cursor-pointer hover:bg-line aria-[current]:outline-2 aria-[current]:outline-ink"
                >
                  <span className="flex-1">
                    <span className="block text-lg font-extrabold">{action.displayName}</span>
                    <span className="block type-body-s text-secondary">{action.description}</span>
                  </span>
                  <Icon name="next" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
