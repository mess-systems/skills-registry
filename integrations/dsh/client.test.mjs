// SPDX-License-Identifier: Apache-2.0
import { test, expect } from 'bun:test'
import { en } from './locales/messages.js'

test('settings adapt to scope and only registry turns expose the catalog action', async () => {
  const slots = new Map()
  let plugin, events, selected, saved
  const config = { scope: 'project' }
  const react = {
    createElement: (type, props, ...children) => typeof type === 'function'
      ? type(props ?? {}) : { type, props, children: children.flat().filter(Boolean) },
    useState: value => [value ?? config, () => {}],
    useEffect: () => {},
  }
  const previous = globalThis.window
  try {
    globalThis.window = { __ModuleLoader__: { load: module => { plugin = module.factory(() => react) } } }
    await import('./client.js')
  } finally {
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
  }
  plugin.apply({
    effect() {},
    locale: { bind: () => key => en[key] },
    connection: { rpc: { call: async (_, action, payload) => { saved = [action, payload]; return { ok: true } } } },
    layout: { selectPanel: id => { selected = id } },
    slots: { inject: (_, run) => run(), register: ({ name }, render) => slots.set(name, render) },
    uiConversation: { events: { register: handler => { events = handler } } },
  })
  const settings = slots.get('settings.section')
  const tree = settings()
  expect(tree.children[0].type).toBe('h2')
  expect(JSON.stringify(tree)).toContain(en.projectHint)
  await tree.children.at(-1).children.at(-1).props.onClick()
  expect(saved).toEqual(['save', config])
  config.scope = 'global'
  expect(JSON.stringify(settings())).not.toContain(en.projectHint)

  const tail = slots.get('conversation.chat.turnTail')
  const turn = { data: new Map() }
  expect(tail({ turn })).toBeNull()
  const state = events.start(null, { event: { data: { turn: 1 } } })
  expect(events.buildLocationData({ state }, 'turn')).toBeNull()
  const location = events.buildLocationData({ state: events.update({ state }) }, 'turn')
  turn.data.set(location.key, location.value)
  const button = tail({ turn })
  expect(button.children[0].type).toBe('svg')
  expect(button.children[1]).toBe(en.open)
  button.props.onClick()
  expect(selected).toBe('mess-skills')
})
