import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import type { NodeProps } from '@xyflow/react'
import type { StepNode } from './builderState'
import { RemoveStepContext } from './removeStepContext'

export function StepNodeView({ id, data }: NodeProps<StepNode>) {
  const { t } = useTranslation()
  const remove = useContext(RemoveStepContext)

  return (
    <div className={`step step--${data.kind}`}>
      <span className="step__kind">{t(`builder.kind.${data.kind}`)}</span>
      <span className="step__title">{data.description}</span>
      <span className="step__meta">
        {data.service} · <code>{data.name}</code>
      </span>
      {/* nokey: Enter on the button must not also toggle the node's selection; nodrag: a click is not a drag. */}
      <button
        type="button"
        className="step__remove nokey nodrag"
        aria-label={t('builder.node.remove', { description: data.description })}
        onClick={() => remove(id)}
      >
        {t('builder.node.removeShort')}
      </button>
    </div>
  )
}
