import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ReactFlowProvider } from '@xyflow/react'
import { loadCatalogue, type CatalogueEntry, type CatalogueService } from '../api/about'
import { addStep, hasTrigger, removeStep, type NodeKind, type StepNode } from './builderState'
import { BuilderCanvas } from './BuilderCanvas'
import { Catalogue } from './Catalogue'
import './WorkflowBuilderPage.css'

const apiUrl: string = import.meta.env.VITE_API_URL ?? ''

type CatalogueState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; services: CatalogueService[] }

export function WorkflowBuilderPage() {
  const { t } = useTranslation()
  const title = t('pages.workflowBuilder.title')
  const [catalogue, setCatalogue] = useState<CatalogueState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [nodes, setNodes] = useState<StepNode[]>([])
  const [announcement, setAnnouncement] = useState('')
  const canvasHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = t('app.documentTitle', { title })
  }, [t, title])

  useEffect(() => {
    const controller = new AbortController()
    loadCatalogue(apiUrl, controller.signal).then(
      (services) => setCatalogue({ status: 'ready', services }),
      () => {
        if (!controller.signal.aborted) setCatalogue({ status: 'error' })
      },
    )
    return () => controller.abort()
  }, [attempt])

  function retry() {
    setCatalogue({ status: 'loading' })
    setAttempt((count) => count + 1)
  }

  function add(kind: NodeKind, service: string, entry: CatalogueEntry) {
    if (kind === 'trigger' && hasTrigger(nodes)) {
      setAnnouncement(t('builder.catalogue.triggerTaken'))
      return
    }
    setNodes(addStep(nodes, { kind, service, name: entry.name, description: entry.description }))
    setAnnouncement(t('builder.announce.added', { kind: t(`builder.kind.${kind}`), description: entry.description }))
  }

  function remove(ids: string[]) {
    const removed = nodes.filter((node) => ids.includes(node.id))
    if (removed.length === 0) return
    setNodes(ids.reduce(removeStep, nodes))
    setAnnouncement(
      removed.map((node) => t('builder.announce.removed', { description: node.data.description })).join(' '),
    )
    // The focused node is gone: put focus on the canvas heading rather than lose it to <body>.
    canvasHeading.current?.focus()
  }

  return (
    <section className="builder" aria-labelledby="page-title">
      <header className="builder__header">
        <h1 id="page-title">{title}</h1>
        <p className="builder__description">{t('pages.workflowBuilder.description')}</p>
      </header>

      <div className="builder__layout">
        <aside className="builder__catalogue" aria-labelledby="catalogue-title">
          <h2 id="catalogue-title">{t('builder.catalogue.title')}</h2>
          {catalogue.status === 'loading' && (
            <p className="catalogue__note" role="status">
              {t('builder.catalogue.loading')}
            </p>
          )}
          {catalogue.status === 'error' && (
            <div className="catalogue__error" role="alert">
              <p>{t('builder.catalogue.error')}</p>
              <button type="button" className="builder__button" onClick={retry}>
                {t('builder.catalogue.retry')}
              </button>
            </div>
          )}
          {catalogue.status === 'ready' && (
            <Catalogue services={catalogue.services} triggerTaken={hasTrigger(nodes)} onAdd={add} />
          )}
        </aside>

        <section className="builder__workflow" aria-labelledby="canvas-title">
          <h2 id="canvas-title" ref={canvasHeading} tabIndex={-1}>
            {t('builder.canvas.title')}
          </h2>
          <p className="builder__help">
            {nodes.length === 0 ? t('builder.canvas.empty') : t('builder.canvas.help')}
          </p>
          <ReactFlowProvider>
            <BuilderCanvas nodes={nodes} onNodesChange={setNodes} onRemove={remove} />
          </ReactFlowProvider>
        </section>
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </p>
    </section>
  )
}
