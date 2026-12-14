import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { components } from '../src/api/schema.d.ts'
import {
  addReaction,
  definitionToDraft,
  draftProblems,
  draftToDefinition,
  emptyDraft,
  keyPathSources,
  nextStepId,
  placeServerErrors,
  readComparison,
  removeReaction,
  setCondition,
  setTrigger,
  stepParamErrors,
  toCondition,
  triggerProblems,
  updateParams,
  type Draft,
} from '../src/features/builder/draft.ts'
import { insertAt, outputKeyPaths, placeholderLabel } from '../src/features/builder/keyPaths.ts'
import { fromParams, humanize, isSinglePlaceholder, paramErrors, paramFields, toParams } from '../src/features/builder/params.ts'
import { findEntry, toCatalogue, type NodeSchema } from '../src/lib/catalogue.ts'

// The about.json of the demo services, as GET /about.json returns it (ADR-0011 schemas).
const about: components['schemas']['AboutDto'] = {
  client: { host: '10.0.0.1' },
  server: {
    current_time: 1765000000,
    services: [
      {
        name: 'github',
        display_name: 'GitHub',
        icon_url: '/static/services/github.png',
        needs_subscription: true,
        actions: [
          {
            name: 'issue_opened',
            display_name: 'Issue opened',
            description: 'An issue is opened',
            params: { type: 'object', required: ['repo'], properties: { repo: { type: 'string' } } },
            output: {
              type: 'object',
              properties: {
                title: { type: 'string', description: 'Issue title' },
                number: { type: 'integer' },
                user: { type: 'object', properties: { login: { type: 'string' } } },
                labels: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        ],
        reactions: [
          {
            name: 'comment',
            display_name: 'Comment',
            description: 'Comments on an issue',
            params: {
              type: 'object',
              required: ['repo', 'issue', 'body'],
              properties: { repo: { type: 'string' }, issue: { type: 'integer' }, body: { type: 'string' } },
            },
            output: { type: 'object', properties: { url: { type: 'string' } } },
          },
        ],
      },
      {
        name: 'discord',
        display_name: 'Discord',
        icon_url: '/static/services/discord.png',
        needs_subscription: true,
        actions: [],
        reactions: [
          {
            name: 'post_message',
            display_name: 'Post a message',
            description: 'Posts a message in a channel',
            params: {
              type: 'object',
              required: ['channel', 'content'],
              properties: {
                channel: { type: 'string' },
                content: { type: 'string' },
                silent: { type: 'boolean' },
                tags: { type: 'array', items: { type: 'string' } },
              },
            },
            output: { type: 'object', properties: { id: { type: 'string' } } },
          },
        ],
      },
    ],
  },
}
const catalogue = toCatalogue(about)

describe('toCatalogue', () => {
  it('keeps the names, display names and schemas of each step', () => {
    assert.equal(catalogue[0].displayName, 'GitHub')
    assert.equal(catalogue[0].needsSubscription, true)
    const entry = findEntry(catalogue, 'trigger', 'github', 'issue_opened')
    assert.equal(entry?.displayName, 'Issue opened')
    assert.deepEqual(entry?.params.required, ['repo'])
    assert.equal(findEntry(catalogue, 'reaction', 'github', 'issue_opened'), undefined)
  })
})

describe('params', () => {
  const schema = findEntry(catalogue, 'reaction', 'discord', 'post_message')!.params

  it('lists one field per property, with the required ones marked', () => {
    assert.deepEqual(
      paramFields(schema).map((field) => [field.name, field.type, field.required]),
      [
        ['channel', 'string', true],
        ['content', 'string', true],
        ['silent', 'boolean', false],
        ['tags', 'array', false],
      ],
    )
  })

  it('refuses an empty required field and a value of the wrong type', () => {
    assert.deepEqual(paramErrors(schema, { channel: '  ', content: 'Hi', silent: 'maybe', tags: '[1' }), {
      channel: 'required',
      silent: 'boolean',
      tags: 'json',
    })
    const integer: NodeSchema = { type: 'object', properties: { issue: { type: 'integer' }, ratio: { type: 'number' } } }
    assert.deepEqual(paramErrors(integer, { issue: '4.5', ratio: 'abc' }), { issue: 'integer', ratio: 'number' })
  })

  it('accepts a single placeholder for any type: it keeps the type of what it reads (ADR-0011)', () => {
    const integer: NodeSchema = { type: 'object', properties: { issue: { type: 'integer' } } }
    assert.equal(isSinglePlaceholder('{{ trigger.number }}'), true)
    assert.equal(isSinglePlaceholder('#{{ trigger.number }}'), false)
    assert.deepEqual(paramErrors(integer, { issue: '{{ trigger.number }}' }), {})
    assert.deepEqual(toParams(integer, { issue: '{{ trigger.number }}' }), { issue: '{{ trigger.number }}' })
  })

  it('converts the text of each field to its JSON type and leaves out empty optional fields', () => {
    assert.deepEqual(toParams(schema, { channel: 'alerts', content: 'Bug: {{ trigger.title }}', silent: 'true', tags: '["a"]' }), {
      channel: 'alerts',
      content: 'Bug: {{ trigger.title }}',
      silent: true,
      tags: ['a'],
    })
    assert.deepEqual(toParams(schema, { channel: 'alerts', content: 'x', silent: '' }), { channel: 'alerts', content: 'x' })
  })

  it('reads saved params back into field text', () => {
    assert.deepEqual(fromParams({ channel: 'alerts', silent: false, tags: ['a'], issue: 3 }), {
      channel: 'alerts',
      silent: 'false',
      tags: '["a"]',
      issue: '3',
    })
  })

  it('turns a property name into a label', () => {
    assert.equal(humanize('channel_id'), 'Channel id')
    assert.equal(humanize('repoName'), 'Repo name')
  })
})

describe('key paths', () => {
  const output = findEntry(catalogue, 'trigger', 'github', 'issue_opened')!.output

  it('lists the trigger output fields, nested objects included', () => {
    assert.deepEqual(
      outputKeyPaths(output, 'trigger').map((path) => [path.path, path.type]),
      [
        ['trigger.title', 'string'],
        ['trigger.number', 'integer'],
        ['trigger.user', 'object'],
        ['trigger.user.login', 'string'],
        ['trigger.labels', 'array'],
      ],
    )
  })

  it('names a single placeholder by the description of the field it reads', () => {
    const paths = outputKeyPaths(output, 'trigger')
    assert.equal(placeholderLabel(paths, '{{ trigger.title }}'), 'Issue title')
    assert.equal(placeholderLabel(paths, 'Bug: {{ trigger.title }}'), undefined)
    assert.equal(placeholderLabel(paths, '{{ trigger.number }}'), undefined)
  })

  it('inserts the placeholder at the cursor, replacing the selection', () => {
    assert.deepEqual(insertAt('Bug: !', 5, 5, 'trigger.title'), { value: 'Bug: {{ trigger.title }}!', cursor: 24 })
    assert.deepEqual(insertAt('Bug: XXX', 5, 8, 'trigger.url'), { value: 'Bug: {{ trigger.url }}', cursor: 22 })
  })
})

const label = (_kind: 'trigger' | 'reaction', service: string, name: string) => `${service}.${name}`

// The demo workflow (#84, #239): a trigger, a condition, two reactions, and one when the condition is false.
function demoDraft(): Draft {
  let draft = setTrigger({ ...emptyDraft, name: '  Critical bugs  ' }, 'github', 'issue_opened')
  draft = updateParams(draft, 'trigger', { repo: 'area/app' })
  draft = setCondition(draft, { left: '{{ trigger.title }}', operator: 'contains', right: 'critical' })
  draft = addReaction(draft, 'then', 'discord', 'post_message').draft
  draft = updateParams(draft, 'post_message', { channel: 'alerts', content: 'Bug: {{ trigger.title }}' })
  draft = addReaction(draft, 'then', 'github', 'comment').draft
  draft = updateParams(draft, 'comment', { repo: 'area/app', issue: '{{ trigger.number }}', body: 'Posted as {{ post_message.id }}' })
  draft = addReaction(draft, 'else', 'github', 'comment').draft
  return updateParams(draft, 'comment_2', { repo: 'area/app', issue: '{{ trigger.number }}', body: 'Not critical' })
}

describe('draft', () => {
  it('gives each reaction a readable and unique id', () => {
    assert.equal(nextStepId([], 'post_message'), 'post_message')
    assert.equal(nextStepId(['post_message'], 'post_message'), 'post_message_2')
    assert.equal(nextStepId(['post_message', 'post_message_2'], 'post_message'), 'post_message_3')
    // The reserved ids and invalid names never come out.
    assert.equal(nextStepId([], 'trigger'), 'trigger_2')
    assert.equal(nextStepId([], 'Send-Mail!'), 'send_mail')
    assert.equal(nextStepId([], '2fa'), 'step_2fa')
  })

  it('keeps the trigger settings when the same trigger is picked again, and clears them for another', () => {
    const draft = updateParams(setTrigger(emptyDraft, 'github', 'issue_opened'), 'trigger', { repo: 'area/app' })
    assert.deepEqual(setTrigger(draft, 'github', 'issue_opened').trigger?.params, { repo: 'area/app' })
    assert.deepEqual(setTrigger(draft, 'timer', 'every').trigger, { service: 'timer', action: 'every', params: {} })
  })

  it('adds reactions to a branch and removes them from either branch', () => {
    const draft = demoDraft()
    assert.deepEqual(draft.then.map((step) => step.id), ['post_message', 'comment'])
    assert.deepEqual(draft.else.map((step) => step.id), ['comment_2'])
    const removed = removeReaction(removeReaction(draft, 'post_message'), 'comment_2')
    assert.deepEqual(removed.then.map((step) => step.id), ['comment'])
    assert.deepEqual(removed.else, [])
  })

  it('drops the "otherwise" reactions with the condition, and the right side for "exists"', () => {
    const draft = demoDraft()
    const without = setCondition(draft, null)
    assert.equal(without.condition, null)
    assert.deepEqual(without.else, [])
    assert.equal(without.then.length, 2)
    assert.deepEqual(setCondition(draft, { left: '{{ trigger.user }}', operator: 'exists', right: 'x' }).condition, {
      left: '{{ trigger.user }}',
      operator: 'exists',
      right: '',
    })
  })
})

describe('problems', () => {
  it('finds nothing to fix in the demo workflow', () => {
    assert.deepEqual(draftProblems(demoDraft(), catalogue), [])
  })

  it('lists what is missing in an empty draft', () => {
    assert.deepEqual(draftProblems(emptyDraft, catalogue), [{ kind: 'noName' }, { kind: 'noTrigger' }, { kind: 'noReaction' }])
  })

  it('checks the trigger settings and the condition before the reactions step', () => {
    let draft = setTrigger(emptyDraft, 'github', 'issue_opened')
    draft = setCondition(draft, { left: ' ', operator: 'equals', right: '' })
    const problems = triggerProblems(draft, catalogue)
    assert.deepEqual(problems, [{ kind: 'params', stepId: 'trigger', errors: { repo: 'required' } }, { kind: 'conditionUnset' }])
    assert.deepEqual(stepParamErrors(problems, 'trigger'), { repo: 'required' })
    assert.deepEqual(stepParamErrors(problems, 'post_message'), {})
  })

  it('reports a step the server no longer offers', () => {
    const draft = addReaction(demoDraft(), 'then', 'slack', 'post').draft
    assert.deepEqual(draftProblems(draft, catalogue), [{ kind: 'unknownStep', stepId: 'post' }])
  })
})

describe('conditions', () => {
  it('writes the ADR-0008 comparison, numbers for gt and lt, no right side for exists', () => {
    assert.deepEqual(toCondition({ left: ' {{ trigger.title }} ', operator: 'contains', right: 'critical' }), {
      left: '{{ trigger.title }}',
      operator: 'contains',
      right: 'critical',
    })
    assert.deepEqual(toCondition({ left: '{{ trigger.number }}', operator: 'gt', right: ' 10 ' }), { left: '{{ trigger.number }}', operator: 'gt', right: 10 })
    assert.deepEqual(toCondition({ left: '{{ trigger.user }}', operator: 'exists', right: 'x' }), { left: '{{ trigger.user }}', operator: 'exists' })
  })

  it('reads a saved comparison back, the first one of a group', () => {
    assert.deepEqual(readComparison({ left: '{{ trigger.number }}', operator: 'gt', right: 10 }), { left: '{{ trigger.number }}', operator: 'gt', right: '10' })
    assert.deepEqual(readComparison({ all: [{ left: 'a', operator: 'equals', right: 'b' }, { left: 'c', operator: 'exists' }] }), {
      left: 'a',
      operator: 'equals',
      right: 'b',
    })
    assert.deepEqual(readComparison('nonsense'), { left: '', operator: 'equals', right: '' })
  })
})

describe('draftToDefinition', () => {
  it('builds the ADR-0008 definition of the demo workflow', () => {
    const result = draftToDefinition(demoDraft(), catalogue)
    assert.ok('definition' in result)
    assert.deepEqual(result.definition, {
      version: 1,
      trigger: { id: 'trigger', service: 'github', action: 'issue_opened', params: { repo: 'area/app' } },
      condition: { left: '{{ trigger.title }}', operator: 'contains', right: 'critical' },
      then: [
        { id: 'post_message', service: 'discord', reaction: 'post_message', params: { channel: 'alerts', content: 'Bug: {{ trigger.title }}' } },
        { id: 'comment', service: 'github', reaction: 'comment', params: { repo: 'area/app', issue: '{{ trigger.number }}', body: 'Posted as {{ post_message.id }}' } },
      ],
      else: [{ id: 'comment_2', service: 'github', reaction: 'comment', params: { repo: 'area/app', issue: '{{ trigger.number }}', body: 'Not critical' } }],
    })
  })

  it('returns the problems instead of a definition', () => {
    const result = draftToDefinition({ ...demoDraft(), name: '' }, catalogue)
    assert.deepEqual(result, { problems: [{ kind: 'noName' }] })
  })

  it('reads a saved definition back into the same draft', () => {
    const draft = demoDraft()
    const result = draftToDefinition(draft, catalogue)
    assert.ok('definition' in result)
    const back = definitionToDraft(draft.name, result.definition)
    assert.deepEqual(back, draft)
  })
})

describe('keyPathSources', () => {
  it('offers the trigger and the earlier reactions of the same branch', () => {
    const draft = demoDraft()
    const ids = (stepId: string) => keyPathSources(draft, catalogue, stepId, label).map((source) => source.id)
    assert.deepEqual(ids('post_message'), ['trigger'])
    assert.deepEqual(ids('comment'), ['trigger', 'post_message'])
    // The "otherwise" branch never sees the "then" reactions: they did not run.
    assert.deepEqual(ids('comment_2'), ['trigger'])
    // The condition reads the trigger; the trigger reads nothing.
    assert.deepEqual(ids('condition'), ['trigger'])
    assert.deepEqual(ids('trigger'), [])
    assert.equal(keyPathSources(draft, catalogue, 'comment', label)[1].label, 'discord.post_message')
  })
})

describe('placeServerErrors', () => {
  const built = draftToDefinition(demoDraft(), catalogue)
  const definition = 'definition' in built ? built.definition : null

  it('puts each server error next to its step and field', () => {
    const placed = placeServerErrors(definition, [
      { path: 'definition.then.1.params.issue', message: 'must be an integer' },
      { path: 'definition.else.0.params.body', message: 'too long' },
      { path: 'definition.trigger.params.repo', message: 'unknown repository' },
      { path: 'definition.condition.left', message: 'unknown key path' },
      { path: 'name', message: 'already used' },
      { path: 'definition.then.7.params.x', message: 'no such step' },
      { path: 'definition.version', message: 'must be 1' },
    ])
    assert.deepEqual(placed.steps, {
      comment: [{ field: 'issue', message: 'must be an integer' }],
      comment_2: [{ field: 'body', message: 'too long' }],
      trigger: [{ field: 'repo', message: 'unknown repository' }],
      condition: [{ field: null, message: 'unknown key path' }],
    })
    assert.deepEqual(placed.name, ['already used'])
    assert.deepEqual(placed.general, ['no such step', 'must be 1'])
  })
})
