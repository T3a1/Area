// Minimal runtime i18n for the spike: two dictionaries and a reactive locale.
// Svelte Flow reads 'keyboardDisabled' when keyboard a11y is ON (its names are swapped),
// so that key holds the text that mentions the arrow keys.

export type Locale = 'en' | 'fr'

const messages = {
  en: {
    title: 'Workflow builder',
    language: 'Language',
    graph: 'Workflow graph',
    editor: 'Edit the workflow',
    nodes: 'Nodes',
    edges: 'Links',
    label: 'Label',
    kind: 'Kind',
    trigger: 'Trigger',
    condition: 'Condition',
    reaction: 'Reaction',
    addNode: 'Add node',
    removeNode: 'Remove node {name}',
    from: 'From',
    to: 'To',
    addEdge: 'Add link',
    removeEdge: 'Remove link {from} to {to}',
    edgeLabel: 'Link from {from} to {to}',
    noEdges: 'No links yet.',
    sameNode: 'A link needs two different nodes.',
    duplicateEdge: 'This link already exists.',
    help: 'Tab to a node, Enter to select it, arrow keys to move it, Delete to remove it. Use the form to rename, add and link nodes.',
    'node.a11yDescription.keyboardDisabled':
      'Press enter or space to select a node. You can then use the arrow keys to move the node around. Press delete to remove it and escape to cancel.',
    'node.a11yDescription.default':
      'Press enter or space to select a node. Press delete to remove it and escape to cancel.',
    'node.a11yDescription.ariaLiveMessage': 'Moved selected node {direction}. New position, x: {x}, y: {y}',
    'edge.a11yDescription.default':
      'Press enter or space to select a link. You can then press delete to remove it or escape to cancel.',
    'controls.ariaLabel': 'Control panel',
    'controls.zoomIn.ariaLabel': 'Zoom in',
    'controls.zoomOut.ariaLabel': 'Zoom out',
    'controls.fitView.ariaLabel': 'Fit view',
    'controls.interactive.ariaLabel': 'Toggle interactivity',
    'minimap.ariaLabel': 'Mini map',
    'handle.ariaLabel': 'Handle',
  },
  fr: {
    title: 'Éditeur de workflow',
    language: 'Langue',
    graph: 'Graphe du workflow',
    editor: 'Modifier le workflow',
    nodes: 'Nœuds',
    edges: 'Liens',
    label: 'Libellé',
    kind: 'Type',
    trigger: 'Déclencheur',
    condition: 'Condition',
    reaction: 'Réaction',
    addNode: 'Ajouter un nœud',
    removeNode: 'Supprimer le nœud {name}',
    from: 'De',
    to: 'Vers',
    addEdge: 'Ajouter un lien',
    removeEdge: 'Supprimer le lien {from} vers {to}',
    edgeLabel: 'Lien de {from} vers {to}',
    noEdges: 'Aucun lien pour l’instant.',
    sameNode: 'Un lien relie deux nœuds différents.',
    duplicateEdge: 'Ce lien existe déjà.',
    help: 'Tab pour atteindre un nœud, Entrée pour le sélectionner, flèches pour le déplacer, Suppr pour le supprimer. Le formulaire permet de renommer, ajouter et relier les nœuds.',
    'node.a11yDescription.keyboardDisabled':
      'Appuyez sur Entrée ou Espace pour sélectionner un nœud, puis sur les flèches pour le déplacer. Suppr pour le supprimer, Échap pour annuler.',
    'node.a11yDescription.default':
      'Appuyez sur Entrée ou Espace pour sélectionner un nœud. Suppr pour le supprimer, Échap pour annuler.',
    'node.a11yDescription.ariaLiveMessage': 'Nœud déplacé vers {direction}. Nouvelle position, x : {x}, y : {y}',
    'edge.a11yDescription.default':
      'Appuyez sur Entrée ou Espace pour sélectionner un lien, puis Suppr pour le supprimer ou Échap pour annuler.',
    'controls.ariaLabel': 'Panneau de contrôle',
    'controls.zoomIn.ariaLabel': 'Zoom avant',
    'controls.zoomOut.ariaLabel': 'Zoom arrière',
    'controls.fitView.ariaLabel': 'Ajuster la vue',
    'controls.interactive.ariaLabel': 'Activer ou désactiver l’interaction',
    'minimap.ariaLabel': 'Mini-carte',
    'handle.ariaLabel': 'Poignée',
  },
} satisfies Record<Locale, Record<string, string>>

export type MessageKey = keyof (typeof messages)['en']

export const i18n = $state({ locale: 'en' as Locale })

export function t(key: MessageKey, params: Record<string, string | number> = {}): string {
  const text: string = messages[i18n.locale][key]
  return text.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? `{${name}}`))
}

export function setLocale(locale: Locale) {
  i18n.locale = locale
  document.documentElement.lang = locale
}
