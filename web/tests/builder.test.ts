import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseAbout } from '../src/api/about.ts'
import { addStep, hasTrigger, nextStepId, removeStep, type StepData, type StepNode } from '../src/builder/builderState.ts'

const trigger: StepData = { kind: 'trigger', service: 'github', name: 'issue_opened', description: 'An issue is opened' }
const post: StepData = { kind: 'reaction', service: 'discord', name: 'post_message', description: 'Post a message' }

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
        ['post_message', 140, false],
        ['post_message_2', 280, true],
      ],
    )
  })

  it('leaves room for the trigger when a reaction comes first', () => {
    const [reaction] = addStep([], post)
    assert.equal(reaction.position.y, 140)
  })
})

describe('nextStepId', () => {
  const existing = (...ids: string[]) => ids.map((id) => ({ id }) as StepNode)

  it('turns the REAction name into a valid step id', () => {
    assert.equal(nextStepId([], 'Send-Email'), 'send_email')
    assert.equal(nextStepId([], '2fa code'), 'step_2fa_code')
    assert.equal(nextStepId([], '***'), 'step')
  })

  it('never reuses an id, nor "trigger"', () => {
    assert.equal(nextStepId(existing('post_message', 'post_message_2'), 'post_message'), 'post_message_3')
    assert.equal(nextStepId([], 'trigger'), 'trigger_2')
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
