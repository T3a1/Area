import { useState, type FormEvent, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { checkLink, type Link, type LinkError, type StepNode } from './builderState'
import { stepLabel } from './stepText'

type LinkFormProps = {
  nodes: StepNode[]
  links: Link[]
  headingRef: RefObject<HTMLHeadingElement | null>
  onConnect: (source: string, target: string) => void
  onRefused: (error: LinkError) => void
  onDisconnect: (id: string) => void
}

// React Flow can only draw an edge with the mouse (ADR-0005): this form links two steps from the keyboard.
export function LinkForm({ nodes, links, headingRef, onConnect, onRefused, onDisconnect }: LinkFormProps) {
  const { t } = useTranslation()
  const [source, setSource] = useState('')
  const [target, setTarget] = useState('')
  const [error, setError] = useState<LinkError | null>(null)
  const labelOf = new Map(nodes.map((node) => [node.id, stepLabel(t, node.data)]))

  // A removed step falls back to the first one, so the select always shows what Connect will use.
  const sourceId = labelOf.has(source) ? source : (nodes[0]?.id ?? '')
  const targetId = labelOf.has(target) ? target : (nodes[1]?.id ?? nodes[0]?.id ?? '')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const refused = checkLink(nodes, links, sourceId, targetId)
    setError(refused)
    if (refused) onRefused(refused)
    else onConnect(sourceId, targetId)
  }

  const options = nodes.map((node) => (
    <option key={node.id} value={node.id}>
      {labelOf.get(node.id)}
    </option>
  ))

  return (
    <section className="builder-panel" aria-labelledby="links-title">
      <h3 id="links-title" ref={headingRef} tabIndex={-1}>
        {t('builder.links.title')}
      </h3>
      <p className="builder__help">{t('builder.links.help')}</p>

      <form className="link-form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="link-source">{t('builder.links.source')}</label>
          <select
            id="link-source"
            value={sourceId}
            onChange={(event) => {
              setSource(event.target.value)
              setError(null)
            }}
          >
            {options}
          </select>
        </div>
        <div className="field">
          <label htmlFor="link-target">{t('builder.links.target')}</label>
          <select
            id="link-target"
            value={targetId}
            aria-describedby={error ? 'link-error' : undefined}
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setTarget(event.target.value)
              setError(null)
            }}
          >
            {options}
          </select>
        </div>
        {error && (
          <p id="link-error" className="field__error">
            {t(`builder.links.error.${error}`)}
          </p>
        )}
        <button type="submit" className="button button--secondary">
          {t('builder.links.connect')}
        </button>
      </form>

      {links.length === 0 ? (
        <p className="builder__help">{t('builder.links.empty')}</p>
      ) : (
        <ul className="link-list">
          {links.map((link) => {
            const name = t('builder.links.label', { source: labelOf.get(link.source), target: labelOf.get(link.target) })
            return (
              <li key={link.id} className="link-list__item">
                <span>{name}</span>
                <button
                  type="button"
                  className="step__remove"
                  aria-label={t('builder.links.remove', { link: name })}
                  onClick={() => onDisconnect(link.id)}
                >
                  {t('builder.node.removeShort')}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
