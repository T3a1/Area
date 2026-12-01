<script lang="ts">
  import { SvelteFlow, Background, Controls, type Node, type Edge } from '@xyflow/svelte'
  import '@xyflow/svelte/dist/style.css'
  import { i18n, t, setLocale, type Locale, type MessageKey } from './lib/i18n.svelte'

  type Kind = 'trigger' | 'condition' | 'reaction'
  type FlowNode = Node<{ label: string; kind: Kind }>

  const nodeType: Record<Kind, string> = { trigger: 'input', condition: 'default', reaction: 'output' }

  function makeNode(id: string, kind: Kind, label: string, x: number, y: number): FlowNode {
    return { id, type: nodeType[kind], position: { x, y }, data: { label, kind }, ariaLabel: label }
  }

  let nodes = $state.raw<FlowNode[]>([
    makeNode('1', 'trigger', 'New GitHub issue', 0, 0),
    makeNode('2', 'condition', 'Label is "bug"', 0, 120),
    makeNode('3', 'reaction', 'Send Discord message', 0, 240),
  ])
  let edges = $state.raw<Edge[]>([])

  let nextId = 4
  let newKind = $state<Kind>('condition')
  let newLabel = $state('')
  let edgeFrom = $state('1')
  let edgeTo = $state('2')
  let edgeError = $state<MessageKey | null>(null)

  const nameOf = (id: string) => nodes.find((n) => n.id === id)?.data.label ?? id

  // Svelte Flow's default edge label is English and uses ids ("Edge from 1 to 2").
  function makeEdge(source: string, target: string): Edge {
    return { id: `e${source}-${target}`, source, target, ariaLabel: t('edgeLabel', { from: nameOf(source), to: nameOf(target) }) }
  }

  function relabelEdges() {
    edges = edges.map((e) => makeEdge(e.source, e.target))
  }

  edges = [makeEdge('1', '2'), makeEdge('2', '3')]

  function changeLocale(locale: Locale) {
    setLocale(locale)
    relabelEdges()
  }

  // Svelte Flow's a11y strings, rebuilt when the locale changes.
  let ariaLabelConfig = $derived({
    'node.a11yDescription.default': t('node.a11yDescription.default'),
    'node.a11yDescription.keyboardDisabled': t('node.a11yDescription.keyboardDisabled'),
    'node.a11yDescription.ariaLiveMessage': (p: { direction: string; x: number; y: number }) =>
      t('node.a11yDescription.ariaLiveMessage', p),
    'edge.a11yDescription.default': t('edge.a11yDescription.default'),
    'controls.ariaLabel': t('controls.ariaLabel'),
    'controls.zoomIn.ariaLabel': t('controls.zoomIn.ariaLabel'),
    'controls.zoomOut.ariaLabel': t('controls.zoomOut.ariaLabel'),
    'controls.fitView.ariaLabel': t('controls.fitView.ariaLabel'),
    'controls.interactive.ariaLabel': t('controls.interactive.ariaLabel'),
    'minimap.ariaLabel': t('minimap.ariaLabel'),
    'handle.ariaLabel': t('handle.ariaLabel'),
  })

  function rename(id: string, label: string) {
    nodes = nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, label }, ariaLabel: label } : n))
    relabelEdges()
  }

  function addNode(event: SubmitEvent) {
    event.preventDefault()
    const label = newLabel.trim() || t(newKind)
    const lowest = Math.max(0, ...nodes.map((n) => n.position.y))
    nodes = [...nodes, makeNode(String(nextId++), newKind, label, 200, lowest + 120)]
    newLabel = ''
  }

  function removeNode(id: string) {
    nodes = nodes.filter((n) => n.id !== id)
    edges = edges.filter((e) => e.source !== id && e.target !== id)
  }

  function addEdge(event: SubmitEvent) {
    event.preventDefault()
    if (edgeFrom === edgeTo) return void (edgeError = 'sameNode')
    if (edges.some((e) => e.source === edgeFrom && e.target === edgeTo)) return void (edgeError = 'duplicateEdge')
    edgeError = null
    edges = [...edges, makeEdge(edgeFrom, edgeTo)]
  }

  function removeEdge(id: string) {
    edges = edges.filter((e) => e.id !== id)
  }
</script>

<header>
  <h1>{t('title')}</h1>
  <label>
    {t('language')}
    <select value={i18n.locale} onchange={(e) => changeLocale(e.currentTarget.value as Locale)}>
      <option value="en">English</option>
      <option value="fr">Français</option>
    </select>
  </label>
</header>

<main>
  <section class="graph" aria-label={t('graph')}>
    <p class="help">{t('help')}</p>
    <div class="canvas">
      <!-- Default deleteKey is Backspace only, but the a11y text says "press delete". -->
      <SvelteFlow bind:nodes bind:edges fitView {ariaLabelConfig} deleteKey={['Delete', 'Backspace']}>
        <Background />
        <Controls />
      </SvelteFlow>
    </div>
  </section>

  <section class="editor" aria-labelledby="editor-title">
    <h2 id="editor-title">{t('editor')}</h2>

    <h3>{t('nodes')}</h3>
    <ul>
      {#each nodes as node (node.id)}
        <li>
          <label>
            <span>{t(node.data.kind)}</span>
            <input value={node.data.label} oninput={(e) => rename(node.id, e.currentTarget.value)} />
          </label>
          <button type="button" onclick={() => removeNode(node.id)}>
            <span aria-hidden="true">✕</span>
            <span class="sr-only">{t('removeNode', { name: node.data.label })}</span>
          </button>
        </li>
      {/each}
    </ul>
    <form onsubmit={addNode}>
      <label>
        {t('kind')}
        <select bind:value={newKind}>
          <option value="trigger">{t('trigger')}</option>
          <option value="condition">{t('condition')}</option>
          <option value="reaction">{t('reaction')}</option>
        </select>
      </label>
      <label>
        {t('label')}
        <input bind:value={newLabel} />
      </label>
      <button type="submit">{t('addNode')}</button>
    </form>

    <h3>{t('edges')}</h3>
    {#if edges.length === 0}
      <p>{t('noEdges')}</p>
    {:else}
      <ul>
        {#each edges as edge (edge.id)}
          <li>
            <span>{nameOf(edge.source)} → {nameOf(edge.target)}</span>
            <button type="button" onclick={() => removeEdge(edge.id)}>
              <span aria-hidden="true">✕</span>
              <span class="sr-only">{t('removeEdge', { from: nameOf(edge.source), to: nameOf(edge.target) })}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    <form onsubmit={addEdge}>
      <label>
        {t('from')}
        <select bind:value={edgeFrom}>
          {#each nodes as node (node.id)}<option value={node.id}>{node.data.label}</option>{/each}
        </select>
      </label>
      <label>
        {t('to')}
        <select bind:value={edgeTo}>
          {#each nodes as node (node.id)}<option value={node.id}>{node.data.label}</option>{/each}
        </select>
      </label>
      <button type="submit">{t('addEdge')}</button>
      <p role="alert" class="error">{edgeError ? t(edgeError) : ''}</p>
    </form>
  </section>
</main>
