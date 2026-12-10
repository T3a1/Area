import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Background,
  Controls,
  ReactFlow,
  useReactFlow,
  type NodeChangeset,
  type NodeTypes,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { StepNode } from './builderState'
import { RemoveStepContext } from './removeStepContext'
import { StepNodeView } from './StepNodeView'

const nodeTypes: NodeTypes = { step: StepNodeView }

// Delete is what React Flow's own description announces, but its default is Backspace only (ADR-0005).
const deleteKeys = ['Delete', 'Backspace']

type BuilderCanvasProps = {
  nodes: StepNode[]
  onNodesChange: (update: (nodes: StepNode[]) => StepNode[]) => void
  onRemove: (ids: string[]) => void
}

export function BuilderCanvas({ nodes, onNodesChange, onRemove }: BuilderCanvasProps) {
  const { t } = useTranslation()

  const ariaLabelConfig = useMemo(() => {
    const nodeDescription = t('builder.flow.nodeDescription')
    return {
      'node.a11yDescription.default': nodeDescription,
      // React Flow 13.0.3 shows this key when the keyboard is enabled (inverted condition, ADR-0005).
      'node.a11yDescription.keyboardDisabled': nodeDescription,
      'node.a11yDescription.ariaLiveMessage': ({ direction, x, y }: { direction: string; x: number; y: number }) =>
        t('builder.flow.moved', { direction: t(`builder.flow.direction.${direction as 'up'}`), x, y }),
      'edge.a11yDescription.default': t('builder.flow.edgeDescription'),
      'controls.ariaLabel': t('builder.flow.controls'),
      'controls.zoomIn.ariaLabel': t('builder.flow.zoomIn'),
      'controls.zoomOut.ariaLabel': t('builder.flow.zoomOut'),
      'controls.fitView.ariaLabel': t('builder.flow.fitView'),
      'controls.interactive.ariaLabel': t('builder.flow.interactive'),
      'minimap.ariaLabel': t('builder.flow.minimap'),
      'handle.ariaLabel': t('builder.flow.handle'),
    }
  }, [t])

  // Each node is named by its role and step, not by its internal id.
  const labelledNodes: StepNode[] = nodes.map((node) => ({
    ...node,
    ariaLabel: t('builder.node.label', {
      kind: t(`builder.kind.${node.data.kind}`),
      description: node.data.description,
      service: node.data.service,
    }),
  }))

  function handleNodesChange(changes: NodeChangeset<StepNode>) {
    // Removals go through onRemove so the page can announce them and move focus.
    const removed = changes.getByType('remove')
    for (const change of removed) changes.remove(change)
    if (!changes.isEmpty()) onNodesChange((current) => changes.applyTo(current))
    if (removed.length > 0) onRemove(removed.map((change) => change.id))
  }

  return (
    <RemoveStepContext.Provider value={(id) => onRemove([id])}>
      <div className="builder-canvas">
        <ReactFlow
          nodes={labelledNodes}
          edges={[]}
          nodeTypes={nodeTypes}
          onNodesChange={handleNodesChange}
          deleteKeyCode={deleteKeys}
          nodesConnectable={false}
          ariaLabelConfig={ariaLabelConfig}
          fitView
          fitViewOptions={{ maxZoom: 1 }}
        >
          <Background />
          <Controls showInteractive={false} />
          <FitOnCountChange count={nodes.length} />
        </ReactFlow>
      </div>
    </RemoveStepContext.Provider>
  )
}

// Keeps a newly added step in view; moving a step does not change the count, so it never fights the user.
function FitOnCountChange({ count }: { count: number }) {
  const { fitView } = useReactFlow()

  useEffect(() => {
    if (count > 0) void fitView({ maxZoom: 1, duration: 0 })
  }, [count, fitView])

  return null
}
