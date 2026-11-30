import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ReactFlow,
  Background,
  Controls,
  addEdge,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import './App.css'

const initialNodes: Node[] = [
  { id: 'trigger', position: { x: 0, y: 0 }, data: { label: 'Trigger: new email' }, type: 'input' },
  { id: 'condition', position: { x: 0, y: 120 }, data: { label: 'Condition: subject contains "invoice"' } },
  { id: 'reaction', position: { x: 0, y: 240 }, data: { label: 'Reaction: post to Discord' }, type: 'output' },
]

const initialEdges: Edge[] = [
  { id: 'trigger-condition', source: 'trigger', target: 'condition' },
  { id: 'condition-reaction', source: 'condition', target: 'reaction' },
]

function App() {
  const { t, i18n } = useTranslation()
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)
  const [source, setSource] = useState('trigger')
  const [target, setTarget] = useState('reaction')

  const ariaLabelConfig = useMemo(
    () => ({
      'node.a11yDescription.default': t('flow.nodeDescription'),
      // React Flow 13.0.3 shows this key when the keyboard is enabled (inverted condition)
      'node.a11yDescription.keyboardDisabled': t('flow.nodeDescription'),
      'node.a11yDescription.ariaLiveMessage': ({ direction, x, y }: { direction: string; x: number; y: number }) =>
        t('flow.moved', { direction, x, y }),
      'edge.a11yDescription.default': t('flow.edgeDescription'),
      'controls.ariaLabel': t('flow.controls'),
      'controls.zoomIn.ariaLabel': t('flow.zoomIn'),
      'controls.zoomOut.ariaLabel': t('flow.zoomOut'),
      'controls.fitView.ariaLabel': t('flow.fitView'),
      'controls.interactive.ariaLabel': t('flow.interactive'),
      'handle.ariaLabel': t('flow.handle'),
    }),
    [t],
  )

  const selected = nodes.find((n) => n.selected)

  // The default edge aria-label is hard-coded English with node ids
  const labelOf = (id: string) => String(nodes.find((n) => n.id === id)?.data.label ?? id)
  const labelledEdges = edges.map((e) => ({
    ...e,
    ariaLabel: t('flow.edgeLabel', { source: labelOf(e.source), target: labelOf(e.target) }),
  }))

  function renameSelected(label: string) {
    if (!selected) return
    setNodes((ns) => ns.map((n) => (n.id === selected.id ? { ...n, data: { ...n.data, label } } : n)))
  }

  function connect(e: React.FormEvent) {
    e.preventDefault()
    if (source === target) return
    setEdges((es) => addEdge({ source, target, sourceHandle: null, targetHandle: null }, es))
  }

  function addNode() {
    const id = `node-${Date.now()}`
    setNodes((ns) => [
      ...ns.map((n) => ({ ...n, selected: false })),
      { id, position: { x: 250, y: 120 }, data: { label: t('newNode') }, selected: true },
    ])
  }

  return (
    <main className="app">
      <label>
        {t('language')}
        <select value={i18n.resolvedLanguage} onChange={(e) => i18n.changeLanguage(e.target.value)}>
          <option value="en">English</option>
          <option value="fr">Français</option>
        </select>
      </label>
      <h1>{t('title')}</h1>
      <p id="help">{t('help')}</p>

      <div className="layout">
        <div className="canvas" aria-describedby="help">
          <ReactFlow
            nodes={nodes}
            edges={labelledEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={(c) => setEdges((es) => addEdge(c, es))}
            deleteKeyCode={['Delete', 'Backspace']}
            ariaLabelConfig={ariaLabelConfig}
            fitView
          >
            <Background />
            <Controls />
          </ReactFlow>
        </div>

        <aside className="panel">
          <h2>{t('selectedNode')}</h2>
          {selected ? (
            <label>
              {t('label')}
              <input
                value={String(selected.data.label)}
                onChange={(e) => renameSelected(e.target.value)}
              />
            </label>
          ) : (
            <p>{t('noSelection')}</p>
          )}
          <button type="button" onClick={addNode}>{t('addNode')}</button>

          <h2>{t('connectNodes')}</h2>
          <form onSubmit={connect}>
            <label>
              {t('from')}
              <select value={source} onChange={(e) => setSource(e.target.value)}>
                {nodes.map((n) => <option key={n.id} value={n.id}>{String(n.data.label)}</option>)}
              </select>
            </label>
            <label>
              {t('to')}
              <select value={target} onChange={(e) => setTarget(e.target.value)}>
                {nodes.map((n) => <option key={n.id} value={n.id}>{String(n.data.label)}</option>)}
              </select>
            </label>
            <button type="submit">{t('connect')}</button>
          </form>
        </aside>
      </div>
    </main>
  )
}

export default App
