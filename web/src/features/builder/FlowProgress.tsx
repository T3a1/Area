import { useTranslation } from 'react-i18next'
import { cx } from '../../ui'
import { Icon } from '../../ui/Icon'

type FlowProgressProps = { step: 1 | 2 | 3; onBack: () => void; backLabel: string; close: boolean }

// Top of the flow (mockups 6 to 8): leave or go back, the three bars, "1/3".
export function FlowProgress({ step, onBack, backLabel, close }: FlowProgressProps) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={onBack}
        className="flex size-12 flex-none items-center justify-center rounded-full bg-surface cursor-pointer hover:bg-line"
      >
        <Icon name={close ? 'close' : 'back'} />
        <span className="sr-only">{backLabel}</span>
      </button>
      <div aria-hidden="true" className="grid flex-1 grid-cols-3 gap-2">
        {[1, 2, 3].map((bar) => (
          <span key={bar} className={cx('h-2 rounded-full', bar <= step ? 'bg-ink' : 'bg-track')} />
        ))}
      </div>
      <p className="text-sm font-extrabold text-secondary">
        <span aria-hidden="true">{step}/3</span>
        <span className="sr-only">{t('builder.progress', { step })}</span>
      </p>
    </div>
  )
}
