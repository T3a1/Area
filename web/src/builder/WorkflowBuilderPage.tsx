import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ReactFlowProvider } from '@xyflow/react'
import { loadCatalogue, type CatalogueEntry, type CatalogueService } from '../api/about'
import {
  addStep,
  connect,
  disconnect,
  emptyComparison,
  hasCondition,
  hasTrigger,
  linksWithout,
  removeStep,
  updateCondition,
  updateParams,
  type Comparison,
  type Link,
  type LinkError,
  type NodeKind,
  type ParamInput,
  type StepNode,
} from './builderState'
import { BuilderCanvas } from './BuilderCanvas'
import { Catalogue } from './Catalogue'
import { ConditionForm } from './ConditionForm'
import { LinkForm } from './LinkForm'
import { StepParamsForm } from './StepParamsForm'
import { describeStep, stepLabel } from './stepText'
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
  const [name, setName] = useState('')
  const [nameLeft, setNameLeft] = useState(false)
  const [nodes, setNodes] = useState<StepNode[]>([])
  const [links, setLinks] = useState<Link[]>([])
  const [announcement, setAnnouncement] = useState('')
  const canvasHeading = useRef<HTMLHeadingElement>(null)
  const linksHeading = useRef<HTMLHeadingElement>(null)
  const condition = nodes.find((node) => node.data.kind === 'condition')
  // The form follows the selected step; with several selected, the first one.
  const configured = nodes.find((node) => node.selected && node.data.kind !== 'condition')
  // POST /workflows needs a name (CreateWorkflowDto.name): said once the user has left the field empty.
  const nameError = nameLeft && name.trim() === ''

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
    setNodes(
      addStep(nodes, {
        kind,
        service,
        name: entry.name,
        description: entry.description,
        paramsSchema: entry.params,
        params: {},
      }),
    )
    setAnnouncement(t('builder.announce.added', { kind: t(`builder.kind.${kind}`), description: entry.description }))
  }

  function addCondition() {
    if (hasCondition(nodes)) {
      setAnnouncement(t('builder.catalogue.conditionTaken'))
      return
    }
    setNodes(addStep(nodes, { kind: 'condition', comparison: emptyComparison }))
    setAnnouncement(t('builder.announce.conditionAdded'))
  }

  function changeCondition(comparison: Comparison) {
    setNodes((current) => updateCondition(current, comparison))
  }

  function changeParams(id: string, params: Record<string, ParamInput>) {
    setNodes((current) => updateParams(current, id, params))
  }

  function remove(ids: string[]) {
    const removed = nodes.filter((node) => ids.includes(node.id))
    if (removed.length === 0) return
    setNodes(ids.reduce(removeStep, nodes))
    setLinks((current) => linksWithout(current, ids))
    setAnnouncement(
      removed.map((node) => t('builder.announce.removed', { description: describeStep(t, node.data) })).join(' '),
    )
    // The focused node is gone: put focus on the canvas heading rather than lose it to <body>.
    canvasHeading.current?.focus()
  }

  function nameOf(id: string): string {
    const node = nodes.find((other) => other.id === id)
    return node ? stepLabel(t, node.data) : id
  }

  function link(source: string, target: string) {
    setLinks(connect(links, source, target))
    setAnnouncement(t('builder.announce.linked', { source: nameOf(source), target: nameOf(target) }))
  }

  function refuseLink(error: LinkError) {
    setAnnouncement(t(`builder.links.error.${error}`))
  }

  // From the canvas focus goes back to its heading, as for steps; from the list, to the list heading.
  function unlink(ids: string[], focus: 'canvas' | 'list') {
    const removed = links.filter((other) => ids.includes(other.id))
    if (removed.length === 0) return
    setLinks(ids.reduce(disconnect, links))
    setAnnouncement(
      removed
        .map((other) => t('builder.announce.unlinked', { source: nameOf(other.source), target: nameOf(other.target) }))
        .join(' '),
    )
    const heading = focus === 'canvas' ? canvasHeading : linksHeading
    heading.current?.focus()
  }

  return (
    <section className="builder" aria-labelledby="page-title">
      <header className="builder__header">
        <h1 id="page-title">{title}</h1>
        <p className="builder__description">{t('pages.workflowBuilder.description')}</p>
        <div className="field">
          <label htmlFor="workflow-name">
            {t('builder.name.label')}
            <span className="field__required"> {t('builder.params.required')}</span>
          </label>
          <input
            id="workflow-name"
            type="text"
            value={name}
            autoComplete="off"
            aria-required
            aria-invalid={nameError || undefined}
            aria-describedby={nameError ? 'workflow-name-error' : undefined}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => setNameLeft(true)}
          />
          {nameError && (
            <p id="workflow-name-error" className="field__error">
              {t('builder.name.required')}
            </p>
          )}
        </div>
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
            <div className="alert" role="alert">
              <p>{t('builder.catalogue.error')}</p>
              <button type="button" className="button button--secondary" onClick={retry}>
                {t('builder.catalogue.retry')}
              </button>
            </div>
          )}
          {catalogue.status === 'ready' && (
            <Catalogue
              services={catalogue.services}
              triggerTaken={hasTrigger(nodes)}
              conditionTaken={condition !== undefined}
              onAdd={add}
              onAddCondition={addCondition}
            />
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
            <BuilderCanvas
              nodes={nodes}
              links={links}
              onNodesChange={setNodes}
              onLinksChange={setLinks}
              onRemove={remove}
              onDisconnect={(ids) => unlink(ids, 'canvas')}
            />
          </ReactFlowProvider>
          {configured && configured.data.kind !== 'condition' && (
            <StepParamsForm
              key={configured.id}
              id={configured.id}
              data={configured.data}
              onChange={(params) => changeParams(configured.id, params)}
            />
          )}
          {condition?.data.kind === 'condition' && (
            <ConditionForm comparison={condition.data.comparison} onChange={changeCondition} />
          )}
          {nodes.length >= 2 && (
            <LinkForm
              nodes={nodes}
              links={links}
              headingRef={linksHeading}
              onConnect={link}
              onRefused={refuseLink}
              onDisconnect={(id) => unlink([id], 'list')}
            />
          )}
        </section>
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </p>
    </section>
  )
}
