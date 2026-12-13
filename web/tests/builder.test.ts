import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseAbout } from '../src/api/about.ts'
import {
  addStep,
  checkLink,
  connect,
  disconnect,
  emptyComparison,
  hasCondition,
  hasTrigger,
  linksWithout,
  nextStepId,
  removeStep,
  updateCondition,
  type StepData,
  type StepNode,
} from '../src/builder/builderState.ts'

const trigger: StepData = { kind: 'trigger', service: 'github', name: 'issue_opened', description: 'An issue is opened' }
const post: StepData = { kind: 'reaction', service: 'discord', name: 'post_message', description: 'Post a message' }
const condition: StepData = { kind: 'condition', comparison: emptyComparison }

describe('parseAbout', () => {
  it('keeps the services with their actions and reactions', () => {
    const about = {
      client: { host: '10.0.0.1' },
      server: {
        current_time: 1765000000,
        services: [
          {
            name: 'github',
            actions: [{ name: 'issue_opened', description: 'An issue is opened', extra: true }],
            reactions: [],
          },
        ],
      },
    }
    assert.deepEqual(parseAbout(about), [
      { name: 'github', actions: [{ name: 'issue_opened', description: 'An issue is opened' }], reactions: [] },
    ])
  })

  it('refuses a response without server.services', () => {
    assert.throws(() => parseAbout({ server: {} }), /server\.services is missing/)
    assert.throws(() => parseAbout(null), /server\.services is missing/)
  })

  it('names the malformed service', () => {
    const about = { server: { services: [{ name: 'timer', actions: [], reactions: [{ name: 'tick' }] }] } }
    assert.throws(() => parseAbout(about), /server\.services\.0 is malformed/)
  })
})

describe('addStep', () => {
  it('gives the trigger the id "trigger" and puts it on top', () => {
    const [node] = addStep([], trigger)
    assert.equal(node.id, 'trigger')
    assert.deepEqual(node.position, { x: 0, y: 0 })
    assert.equal(node.type, 'step')
  })

  it('refuses a second trigger', () => {
    const nodes = addStep([], trigger)
    assert.equal(addStep(nodes, { ...trigger, name: 'push' }), nodes)
  })

  it('puts each reaction below the lowest step and selects only the new one', () => {
    const nodes = addStep(addStep(addStep([], trigger), post), post)
    assert.deepEqual(
      nodes.map((node) => [node.id, node.position.y, node.selected]),
      [
        ['trigger', 0, false],
        ['post_message', 200, false],
        ['post_message_2', 400, true],
      ],
    )
  })

  it('leaves room for the trigger when a reaction comes first', () => {
    const [reaction] = addStep([], post)
    assert.equal(reaction.position.y, 200)
  })
})

describe('nextStepId', () => {
  const existing = (...ids: string[]) => ids.map((id) => ({ id }) as StepNode)

  it('turns the REAction name into a valid step id', () => {
    assert.equal(nextStepId([], 'Send-Email'), 'send_email')
    assert.equal(nextStepId([], '2fa code'), 'step_2fa_code')
    assert.equal(nextStepId([], '***'), 'step')
  })

  it('never reuses an id, nor "trigger" or "condition"', () => {
    assert.equal(nextStepId(existing('post_message', 'post_message_2'), 'post_message'), 'post_message_3')
    assert.equal(nextStepId([], 'trigger'), 'trigger_2')
    assert.equal(nextStepId([], 'condition'), 'condition_2')
  })
})

describe('removeStep', () => {
  it('removes only the given step', () => {
    const nodes = addStep(addStep([], trigger), post)
    const left = removeStep(nodes, 'trigger')
    assert.deepEqual(
      left.map((node) => node.id),
      ['post_message'],
    )
    assert.equal(hasTrigger(left), false)
  })
})

describe('condition', () => {
  it('is added once, with the id "condition" and an empty comparison', () => {
    const nodes = addStep(addStep([], trigger), condition)
    const added = nodes.at(-1)!
    assert.equal(added.id, 'condition')
    assert.deepEqual(added.data, { kind: 'condition', comparison: { left: '', operator: 'equals', right: '' } })
    assert.equal(hasCondition(nodes), true)
    assert.equal(addStep(nodes, condition), nodes)
  })

  it('takes new parameters, and drops the right side for "exists"', () => {
    const nodes = addStep(addStep([], trigger), condition)
    const set = updateCondition(nodes, { left: '{{ trigger.title }}', operator: 'contains', right: 'critical' })
    assert.deepEqual(set.at(-1)!.data, {
      kind: 'condition',
      comparison: { left: '{{ trigger.title }}', operator: 'contains', right: 'critical' },
    })
    assert.equal(set[0], nodes[0])
    const exists = updateCondition(set, { left: '{{ trigger.title }}', operator: 'exists', right: 'critical' })
    assert.deepEqual(exists.at(-1)!.data, {
      kind: 'condition',
      comparison: { left: '{{ trigger.title }}', operator: 'exists', right: '' },
    })
  })
})

describe('links', () => {
  // trigger, condition, post_message, post_message_2
  const nodes = addStep(addStep(addStep(addStep([], trigger), condition), post), post)

  it('accepts the chain trigger, condition, then the reactions', () => {
    let links = connect([], 'trigger', 'condition')
    assert.equal(checkLink(nodes, links, 'condition', 'post_message'), null)
    links = connect(links, 'condition', 'post_message')
    assert.equal(checkLink(nodes, links, 'post_message', 'post_message_2'), null)
    links = connect(links, 'post_message', 'post_message_2')
    assert.deepEqual(
      links.map((link) => link.id),
      ['trigger->condition', 'condition->post_message', 'post_message->post_message_2'],
    )
  })

  it('refuses a step linked to itself, or into the trigger', () => {
    assert.equal(checkLink(nodes, [], 'post_message', 'post_message'), 'same')
    assert.equal(checkLink(nodes, [], 'post_message', 'trigger'), 'intoTrigger')
  })

  it('keeps the condition right after the trigger', () => {
    assert.equal(checkLink(nodes, [], 'post_message', 'condition'), 'conditionAfterTrigger')
    assert.equal(checkLink(nodes, [], 'trigger', 'condition'), null)
  })

  it('gives each step one next step and one previous step at most', () => {
    const links = connect([], 'trigger', 'post_message')
    assert.equal(checkLink(nodes, links, 'trigger', 'post_message_2'), 'sourceTaken')
    assert.equal(checkLink(nodes, links, 'condition', 'post_message'), 'targetTaken')
  })

  it('refuses a loop', () => {
    const links = connect(connect([], 'condition', 'post_message'), 'post_message', 'post_message_2')
    assert.equal(checkLink(nodes, links, 'post_message_2', 'post_message'), 'targetTaken')
    const open = connect([], 'post_message', 'post_message_2')
    assert.equal(checkLink(nodes, open, 'post_message_2', 'post_message'), 'cycle')
  })

  it('removes one link, or every link of the removed steps', () => {
    const links = connect(connect([], 'trigger', 'condition'), 'condition', 'post_message')
    assert.deepEqual(
      disconnect(links, 'trigger->condition').map((link) => link.id),
      ['condition->post_message'],
    )
    assert.deepEqual(linksWithout(links, ['condition']), [])
    assert.deepEqual(
      linksWithout(links, ['post_message']).map((link) => link.id),
      ['trigger->condition'],
    )
  })
})
