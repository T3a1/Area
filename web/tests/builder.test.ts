import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { noParams, parseAbout, type NodeSchema } from '../src/api/about.ts'
import {
  addStep,
  buildDefinition,
  checkLink,
  connect,
  disconnect,
  emptyComparison,
  hasCondition,
  hasTrigger,
  linksWithout,
  nextStepId,
  paramValue,
  removeStep,
  updateCondition,
  updateParams,
  type Link,
  type StepData,
  type StepNode,
} from '../src/builder/builderState.ts'

const repoParams: NodeSchema = {
  type: 'object',
  required: ['repo'],
  properties: { repo: { type: 'string', description: 'owner/name' } },
}
const postParams: NodeSchema = {
  type: 'object',
  required: ['channel_id', 'content'],
  properties: { channel_id: { type: 'string' }, content: { type: 'string' }, silent: { type: 'boolean' } },
}
const trigger: StepData = {
  kind: 'trigger',
  service: 'github',
  name: 'issue_opened',
  description: 'An issue is opened',
  paramsSchema: repoParams,
  params: {},
}
const post: StepData = {
  kind: 'reaction',
  service: 'discord',
  name: 'post_message',
  description: 'Post a message',
  paramsSchema: postParams,
  params: {},
}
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
            actions: [
              { name: 'issue_opened', description: 'An issue is opened', extra: true, params: repoParams },
            ],
            reactions: [],
          },
        ],
      },
    }
    assert.deepEqual(parseAbout(about), [
      {
        name: 'github',
        actions: [{ name: 'issue_opened', description: 'An issue is opened', params: repoParams }],
        reactions: [],
      },
    ])
  })

  it('gives a node without a parameter schema an empty one', () => {
    const services = [{ name: 'timer', actions: [{ name: 'tick', description: 'Tick' }], reactions: [] }]
    const about = { server: { services } }
    assert.deepEqual(parseAbout(about)[0].actions[0].params, noParams)
  })

  it('refuses a parameter schema the builder cannot read', () => {
    const withParams = (params: unknown) => ({
      server: {
        services: [{ name: 'timer', actions: [{ name: 'tick', description: 'Tick', params }], reactions: [] }],
      },
    })
    assert.throws(() => parseAbout(withParams({ type: 'string' })), /server\.services\.0 is malformed/)
    const unknownType = { type: 'object', properties: { every: { type: 'date' } } }
    assert.throws(() => parseAbout(withParams(unknownType)), /malformed/)
    assert.throws(() => parseAbout(withParams({ type: 'object', required: [1] })), /malformed/)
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

describe('paramValue', () => {
  const text: NodeSchema = { type: 'string' }
  const count: NodeSchema = { type: 'integer' }
  const ratio: NodeSchema = { type: 'number' }

  it('leaves out an empty optional value and refuses an empty required one', () => {
    assert.deepEqual(paramValue(text, undefined, false), { value: undefined })
    assert.deepEqual(paramValue(text, '   ', true), { error: 'required' })
    assert.deepEqual(paramValue(count, '', true), { error: 'required' })
  })

  it('keeps text as typed', () => {
    assert.deepEqual(paramValue(text, ' Bug: {{ trigger.title }} ', true), { value: ' Bug: {{ trigger.title }} ' })
  })

  it('turns numbers into numbers, and refuses anything else', () => {
    assert.deepEqual(paramValue(count, ' 15 ', true), { value: 15 })
    assert.deepEqual(paramValue(ratio, '0.5', true), { value: 0.5 })
    assert.deepEqual(paramValue(count, '1.5', true), { error: 'notInteger' })
    assert.deepEqual(paramValue(ratio, 'ten', true), { error: 'notNumber' })
    assert.deepEqual(paramValue(ratio, 'Infinity', true), { error: 'notNumber' })
  })

  it('lets a number parameter read a value from an earlier step', () => {
    assert.deepEqual(paramValue(count, '{{ trigger.number }}', true), { value: '{{ trigger.number }}' })
    assert.deepEqual(paramValue(count, 'issue {{ trigger.number }}', true), { error: 'notNumber' })
  })

  it('sends a checkbox when it is set, or when the server needs it', () => {
    const flag: NodeSchema = { type: 'boolean' }
    assert.deepEqual(paramValue(flag, true, false), { value: true })
    assert.deepEqual(paramValue(flag, undefined, false), { value: undefined })
    assert.deepEqual(paramValue(flag, undefined, true), { value: false })
  })

  it('turns an enum of numbers into a number', () => {
    assert.deepEqual(paramValue({ type: 'integer', enum: [5, 15] }, '15', true), { value: 15 })
    assert.deepEqual(paramValue({ type: 'string', enum: ['open', 'closed'] }, 'open', true), { value: 'open' })
  })

  it('refuses a required parameter the builder has no field for', () => {
    assert.deepEqual(paramValue({ type: 'array', items: text }, undefined, true), { error: 'unsupported' })
    assert.deepEqual(paramValue({ type: 'object' }, undefined, false), { value: undefined })
  })
})

describe('buildDefinition', () => {
  // trigger, condition, post_message, post_message_2, all filled in.
  function filledWorkflow(): StepNode[] {
    let nodes = addStep(addStep(addStep(addStep([], trigger), condition), post), post)
    nodes = updateParams(nodes, 'trigger', { repo: 'team/area' })
    nodes = updateParams(nodes, 'post_message', { channel_id: '42', content: 'Bug: {{ trigger.title }}' })
    nodes = updateParams(nodes, 'post_message_2', { channel_id: '43', content: 'Again', silent: true })
    return updateCondition(nodes, { left: '{{ trigger.title }}', operator: 'contains', right: 'critical' })
  }
  // chain('a', 'b', 'c') links a to b and b to c.
  const chain = (...ids: string[]): Link[] =>
    ids.slice(1).reduce((links, id, index) => connect(links, ids[index], id), [] as Link[])

  it('follows the links: trigger, condition, then the reactions in link order', () => {
    const links = chain('trigger', 'condition', 'post_message_2', 'post_message')
    assert.deepEqual(buildDefinition(filledWorkflow(), links), {
      ok: true,
      definition: {
        version: 1,
        trigger: { id: 'trigger', service: 'github', action: 'issue_opened', params: { repo: 'team/area' } },
        condition: { left: '{{ trigger.title }}', operator: 'contains', right: 'critical' },
        then: [
          {
            id: 'post_message_2',
            service: 'discord',
            reaction: 'post_message',
            params: { channel_id: '43', content: 'Again', silent: true },
          },
          {
            id: 'post_message',
            service: 'discord',
            reaction: 'post_message',
            params: { channel_id: '42', content: 'Bug: {{ trigger.title }}' },
          },
        ],
        else: [],
      },
    })
  })

  it('has a null condition without a condition step, and no right side for "exists"', () => {
    const nodes = removeStep(filledWorkflow(), 'condition')
    const result = buildDefinition(nodes, chain('trigger', 'post_message', 'post_message_2'))
    assert.equal(result.ok && result.definition.condition, null)
    const exists = updateCondition(filledWorkflow(), { left: '{{ trigger.labels }}', operator: 'exists', right: '' })
    const withExists = buildDefinition(exists, chain('trigger', 'condition', 'post_message', 'post_message_2'))
    assert.deepEqual(withExists.ok && withExists.definition.condition, {
      left: '{{ trigger.labels }}',
      operator: 'exists',
    })
  })

  it('asks for a trigger and a reaction first', () => {
    assert.deepEqual(buildDefinition([], []), { ok: false, errors: [{ code: 'noTrigger' }, { code: 'noReaction' }] })
    assert.deepEqual(buildDefinition(addStep([], post), []).ok, false)
  })

  it('names every step the links do not reach', () => {
    const result = buildDefinition(filledWorkflow(), chain('trigger', 'condition', 'post_message'))
    assert.deepEqual(result, { ok: false, errors: [{ code: 'unlinked', step: 'post_message_2' }] })
  })

  it('names each required parameter left empty, and an unset condition', () => {
    let nodes = updateParams(filledWorkflow(), 'trigger', { repo: ' ' })
    nodes = updateParams(nodes, 'post_message', { content: 'Hi' })
    nodes = updateCondition(nodes, emptyComparison)
    const result = buildDefinition(nodes, chain('trigger', 'condition', 'post_message', 'post_message_2'))
    assert.deepEqual(result, {
      ok: false,
      errors: [
        { code: 'required', step: 'trigger', param: 'repo' },
        { code: 'conditionUnset' },
        { code: 'required', step: 'post_message', param: 'channel_id' },
      ],
    })
  })
})

describe('updateParams', () => {
  it('changes only the given step, never the condition', () => {
    const nodes = addStep(addStep(addStep([], trigger), condition), post)
    const set = updateParams(nodes, 'post_message', { channel_id: '42' })
    assert.deepEqual(set[2].data.kind === 'reaction' && set[2].data.params, { channel_id: '42' })
    assert.equal(set[0], nodes[0])
    assert.deepEqual(updateParams(nodes, 'condition', { left: 'x' })[1].data, nodes[1].data)
  })
})
