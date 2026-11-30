import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

const resources = {
  en: {
    translation: {
      title: 'Workflow builder (spike)',
      help: 'Tab to a node, Enter to select it, arrow keys to move it, Delete to remove it.',
      language: 'Language',
      selectedNode: 'Selected node',
      label: 'Label',
      noSelection: 'No node selected.',
      addNode: 'Add node',
      newNode: 'New node',
      connectNodes: 'Connect nodes',
      from: 'From',
      to: 'To',
      connect: 'Connect',
      flow: {
        nodeDescription:
          'Press Enter or Space to select a node. Use the arrow keys to move it. Press Delete to remove it and Escape to cancel.',
        edgeDescription: 'Press Enter or Space to select an edge. Press Delete to remove it and Escape to cancel.',
        moved: 'Moved selected node {{direction}}. New position, x: {{x}}, y: {{y}}',
        controls: 'Graph controls',
        zoomIn: 'Zoom in',
        zoomOut: 'Zoom out',
        fitView: 'Fit view',
        interactive: 'Toggle interactivity',
        handle: 'Connection handle',
        edgeLabel: 'Link from {{source}} to {{target}}',
      },
    },
  },
  fr: {
    translation: {
      title: 'Éditeur de workflow (spike)',
      help: 'Tab pour atteindre un nœud, Entrée pour le sélectionner, flèches pour le déplacer, Suppr pour le supprimer.',
      language: 'Langue',
      selectedNode: 'Nœud sélectionné',
      label: 'Libellé',
      noSelection: 'Aucun nœud sélectionné.',
      addNode: 'Ajouter un nœud',
      newNode: 'Nouveau nœud',
      connectNodes: 'Relier des nœuds',
      from: 'De',
      to: 'Vers',
      connect: 'Relier',
      flow: {
        nodeDescription:
          'Appuyez sur Entrée ou Espace pour sélectionner un nœud. Déplacez-le avec les flèches. Suppr pour le supprimer, Échap pour annuler.',
        edgeDescription: 'Appuyez sur Entrée ou Espace pour sélectionner un lien. Suppr pour le supprimer, Échap pour annuler.',
        moved: 'Nœud déplacé vers {{direction}}. Nouvelle position, x : {{x}}, y : {{y}}',
        controls: 'Contrôles du graphe',
        zoomIn: 'Zoom avant',
        zoomOut: 'Zoom arrière',
        fitView: 'Ajuster la vue',
        interactive: "Activer/désactiver l'interaction",
        handle: 'Point de connexion',
        edgeLabel: 'Lien de {{source}} vers {{target}}',
      },
    },
  },
}

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
})

export default i18n
