import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { StepNode } from './builderState'
import { RemoveStepContext } from './removeStepContext'
import { describeStep } from './stepText'

export function StepNodeView({ id, data }: NodeProps<StepNode>) {
  const { t } = useTranslation()
  const remove = useContext(RemoveStepContext)
  const description = describeStep(t, data)

  return (
    <div className={`step step--${data.kind}`}>
      {/* Edges need handles to attach to; links are drawn from the side form, not by dragging. */}
      {data.kind !== 'trigger' && <Handle type="target" position={Position.Top} isConnectable={false} />}
      <span className="step__kind">{t(`builder.kind.${data.kind}`)}</span>
      <span className="step__title">{description}</span>
      {data.kind !== 'condition' && (
        <span className="step__meta">
          {data.service} · <code>{data.name}</code>
        </span>
      )}
      {/* nokey: Enter on the button must not also toggle the node's selection; nodrag: a click is not a drag. */}
      <button
        type="button"
        className="step__remove nokey nodrag"
        aria-label={t('builder.node.remove', { description })}
        onClick={() => remove(id)}
      >
        {t('builder.node.removeShort')}
      </button>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  )
}
