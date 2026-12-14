import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CatalogueService } from '../../lib/catalogue'
import { serviceMark } from '../../lib/serviceMark'
import { servicePastel } from '../../lib/servicePastel'
import { controlClass, cx } from '../../ui'
import { Icon } from '../../ui/Icon'
import { pastelClass } from './pastel'

type ReactionDialogProps = {
  catalogue: CatalogueService[]
  // Services that need an account and have none yet: offered, marked "to connect".
  unconnected: ReadonlySet<string>
  onPick: (service: string, reaction: string) => void
  onClose: () => void
}

// "What should it do?" (mockup 9): a modal <dialog>, so focus stays in it and Escape closes it.
export function ReactionDialog({ catalogue, unconnected, onPick, onClose }: ReactionDialogProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const words = query.trim().toLowerCase()
  const choices = catalogue.flatMap((service) =>
    service.reactions
      .filter((reaction) => `${service.displayName} ${reaction.displayName} ${reaction.description}`.toLowerCase().includes(words))
      .map((reaction) => ({ service, reaction })),
  )

  return (
    <dialog
      ref={ref}
      aria-labelledby="reaction-dialog-title"
      onClose={onClose}
      className="m-auto w-[min(640px,calc(100vw-32px))] max-h-[calc(100svh-64px)] rounded-5xl bg-paper p-7 text-ink backdrop:bg-overlay"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="reaction-dialog-title" className="text-xl font-extrabold">
            {t('builder.reactions.dialogTitle')}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="flex size-11 items-center justify-center rounded-full bg-surface cursor-pointer hover:bg-line"
          >
            <Icon name="close" />
            <span className="sr-only">{t('common.close')}</span>
          </button>
        </div>
        <label htmlFor="reaction-search" className="sr-only">
          {t('builder.reactions.search')}
        </label>
        <input
          id="reaction-search"
          type="search"
          value={query}
          placeholder={t('builder.reactions.search')}
          onChange={(event) => setQuery(event.target.value)}
          className={controlClass}
        />
        {choices.length === 0 ? (
          <p className="text-muted">{t('builder.reactions.noMatch')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {choices.map(({ service, reaction }) => {
              const toConnect = unconnected.has(service.name)
              return (
                <li key={`${service.name}.${reaction.name}`}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick(service.name, reaction.name)
                      ref.current?.close()
                    }}
                    className={cx(
                      'flex w-full items-center gap-3.5 rounded-l px-4 py-2 min-h-15 text-left cursor-pointer hover:outline-2 hover:outline-ink',
                      toConnect ? 'bg-surface' : pastelClass[servicePastel(service.name)],
                    )}
                  >
                    <span aria-hidden="true" className="flex size-9 flex-none items-center justify-center rounded-s bg-paper text-[13px] font-extrabold">
                      {serviceMark(service.name, service.displayName)}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-extrabold">
                        {t('builder.stepName', { step: reaction.displayName, service: service.displayName })}
                      </span>
                      <span className="block type-caption text-secondary">{toConnect ? t('builder.reactions.connectFirst') : reaction.description}</span>
                    </span>
                    {toConnect && <span className="rounded-full bg-ink px-3.5 py-1 text-[13px] font-extrabold text-paper">{t('services.badge.toConnect')}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </dialog>
  )
}
