import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { entryName, serviceName, type CatalogueService } from '../../lib/catalogue'
import { useDateFormat } from '../../lib/hooks'
import { cx } from '../../ui'
import { Icon } from '../../ui/Icon'
import { statusLooks } from './statusLooks'
import type { Run } from './workflowState'

type RunRowProps = { run: Run; title: ReactNode; subtitle: ReactNode; when: string; catalogue: CatalogueService[] }

// One run in a list (mockups 5 and 12): opens with Enter or Space on its details, step by step.
export function RunRow({ run, title, subtitle, when, catalogue }: RunRowProps) {
  const { t } = useTranslation()
  const formatDate = useDateFormat()
  const look = statusLooks[run.status]

  return (
    <li className="border-b border-line-soft">
      <details>
        <summary
          id={`run-${run.id}`}
          className="flex items-center gap-4 min-h-18 px-2 py-3 cursor-pointer list-none rounded-l hover:bg-surface [&::-webkit-details-marker]:hidden"
        >
          <span aria-hidden="true" className={cx('flex size-11 flex-none items-center justify-center rounded-m', look.tile)}>
            <Icon name={look.icon} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[15px] leading-[21px] font-bold truncate">{title}</span>
            <span className="block text-[13px] leading-[18px] text-muted truncate">{subtitle}</span>
          </span>
          <span className="text-right text-[15px] font-bold">
            <time dateTime={run.startedAt}>{when}</time>
            <span className={cx('block text-[13px] leading-[18px] font-extrabold', look.word)}>{t(`status.${run.status}`)}</span>
          </span>
        </summary>
        <div className="flex flex-col gap-3 pb-5 pl-17 pr-2">
          <p className="type-body-s text-secondary">
            <time dateTime={run.startedAt}>{formatDate(run.startedAt)}</time>
            {run.branch && <> · {t(`runs.branch.${run.branch}`)}</>}
            {!run.finishedAt && <> · {t('runs.stillRunning')}</>}
          </p>
          {run.error && (
            <p className="type-body-s">
              {t('runs.error')} <code className="break-all">{run.error}</code>
            </p>
          )}
          {run.steps.length === 0 ? (
            <p className="type-body-s text-muted">{t('runs.noSteps')}</p>
          ) : (
            <ol aria-label={t('runs.steps')} className="flex flex-col gap-2">
              {run.steps.map((step, index) => {
                const stepLook = statusLooks[step.status]
                return (
                  <li key={step.id} className="flex items-start gap-3 p-3 rounded-xl bg-surface">
                    <span aria-hidden="true" className={cx('flex size-8 flex-none items-center justify-center rounded-s', stepLook.tile)}>
                      <Icon name={stepLook.icon} className="size-4" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold">
                        {index + 1} · {serviceName(catalogue, step.service)} · {entryName(catalogue, 'reaction', step.service, step.reaction)}
                      </span>
                      <span className={cx('block type-caption font-bold', stepLook.word)}>{t(`status.${step.status}`)}</span>
                      {step.error && (
                        <span className="block type-caption">
                          {t('runs.error')} <code className="break-all">{step.error}</code>
                        </span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </details>
    </li>
  )
}
