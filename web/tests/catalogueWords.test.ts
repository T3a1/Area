import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { normalizeServerAddress, serverHost } from '../src/api/serverAddress.ts'
import { localizeCatalogue, type CatalogueService } from '../src/lib/catalogue.ts'
import en from '../src/i18n/locales/en.json' with { type: 'json' }
import fr from '../src/i18n/locales/fr.json' with { type: 'json' }

describe('normalizeServerAddress', () => {
  it('keeps http(s) addresses without their trailing slashes', () => {
    assert.equal(normalizeServerAddress(' https://area.example.com/ '), 'https://area.example.com')
    assert.equal(normalizeServerAddress('http://192.168.1.20:8080'), 'http://192.168.1.20:8080')
    assert.equal(normalizeServerAddress('https://example.com/area/api//'), 'https://example.com/area/api')
  })

  it('refuses anything else', () => {
    for (const input of ['', 'area.example.com', 'ftp://example.com', 'https://example.com/?a=1', 'https://user:pw@example.com', 'javascript:alert(1)']) {
      assert.equal(normalizeServerAddress(input), null, input)
    }
  })
})

describe('serverHost', () => {
  it('shows the host of a full address, the page host for /api', () => {
    assert.equal(serverHost('https://area.example.com', 'http://localhost:8081'), 'area.example.com')
    assert.equal(serverHost('/api', 'http://localhost:8081'), 'localhost:8081')
  })
})

const catalogue: CatalogueService[] = [
  {
    name: 'github',
    displayName: 'GitHub',
    needsSubscription: true,
    actions: [
      {
        name: 'new_issue',
        displayName: 'New issue',
        description: 'A new issue is opened in a repository.',
        params: { type: 'object', required: ['repo'], properties: { repo: { type: 'string', description: 'Repository to watch' } } },
        output: { type: 'object', properties: { title: { type: 'string', description: 'Issue title' } } },
      },
    ],
    reactions: [
      { name: 'future', displayName: 'Future', description: 'Not known yet.', params: { type: 'object', properties: { x: { type: 'string' } } }, output: { type: 'object' } },
    ],
  },
]

// The lookup useCatalogueWords builds from i18next, on the raw locale file.
function wordsOf(locale: unknown) {
  return (key: string) => {
    const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], locale)
    return typeof value === 'string' ? value : undefined
  }
}

describe('localizeCatalogue', () => {
  it('rephrases the known nodes in the user language', () => {
    const [github] = localizeCatalogue(catalogue, wordsOf(fr))
    const action = github!.actions[0]!
    assert.equal(action.displayName, 'Une nouvelle issue est ouverte')
    assert.equal(action.params.properties?.repo?.title, 'Quel dépôt surveiller ?')
    assert.equal(action.output.properties?.title?.description, 'Le titre de l’issue')
    assert.deepEqual(action.params.required, ['repo'])
  })

  it('keeps the server words for unknown nodes', () => {
    const [github] = localizeCatalogue(catalogue, wordsOf(en))
    const reaction = github!.reactions[0]!
    assert.equal(reaction.displayName, 'Future')
    assert.equal(reaction.params.properties?.x?.title, undefined)
  })
})
