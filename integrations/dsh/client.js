// SPDX-License-Identifier: Apache-2.0
import { en, ru } from './locales/messages.js'

window.__ModuleLoader__.load({
  id: 'mess-skills-dsh',
  factory(require) {
    const { createElement: h, useState, useEffect } = require('react')
    const id = 'mess-skills'
    const style = `
      .mess-skills { color: light-dark(#111418,#FAF9F6); background: light-dark(#FAF9F6,#111418);
        color-scheme: light dark; font: 15px/1.5 "IBM Plex Sans",sans-serif; padding: 24px; overflow:auto; height:100%; width:100% }
      .mess-skills > div { max-width:760px; margin:auto }
      .mess-skills form,.mess-skills article { display:flex; align-items:center; gap:12px; padding:16px 0; border-bottom:1px solid #8885 }
      .mess-skills input,.mess-skills select,.mess-skills button { border:1px solid #8888; padding:7px 12px; border-radius:7px; background:transparent; color:inherit }
      .mess-skills input,.mess-skills article div { flex:1; min-width:0 }
      .mess-skills button { cursor:pointer }
      .mess-skills button:hover,.mess-skills button[aria-pressed=true] { border-color:#E5482D }
      .mess-skills button:disabled { opacity:.55 }
      .mess-skills label { display:grid; gap:5px; margin:12px 0 }
      .mess-skills code { font: 14px "IBM Plex Mono",monospace }
      .mess-skills b { color:#E5482D }
      .mess-skills summary { cursor:pointer; margin-top:18px }
    `
    return {
      inject: ['slots', 'locale', 'connection', 'uiConversation', 'layout'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(id, { en, ru, zh: en, ja: en, fr: en, de: en, es: en, pt: en }))
        const t = ctx.locale.bind(id)
        async function rpc(action, payload = {}) {
          const response = await ctx.connection.rpc.call('/mess-skills', action, payload)
          if (!response.ok) throw Error(response.error.message)
          return response.value
        }
        function Settings({ refresh }) {
          const [config, set] = useState(null)
          const [message, report] = useState('')
          useEffect(() => { rpc('settings').then(set).catch(e => report(e.message)) }, [])
          async function save() {
            try {
              await rpc('save', config)
              report(t('saved'))
              refresh?.()
            } catch (error) { report(error.message) }
          }
          return h('div', null, config && Object.entries(config).map(([key, value]) => {
            const props = { value, name: key, onChange: e => set({ ...config, [key]: e.target.value }) }
            return h('label', { key }, t(key), key === 'scope'
              ? h('select', props, ['project', 'global'].map(v => h('option', { key: v }, v)))
              : h('input', props))
          }), config && h('button', { onClick: save }, t('save')), h('p', { role: 'status' }, message))
        }
        function Page() {
          const [query, setQuery] = useState('')
          const [installed, setInstalled] = useState(false)
          const [rows, setRows] = useState([])
          const [busy, setBusy] = useState(false)
          const [error, setError] = useState('')
          async function refresh(list = installed, mutation) {
            setBusy(true)
            setError('')
            try {
              if (mutation) await rpc(mutation.action, { input: mutation.id })
              const local = await rpc('list')
              const catalog = list ? local : await rpc('search', { input: query })
              setRows(catalog.map(row => ({ ...row, local: local.find(entry => entry.id === row.id) })))
              setInstalled(list)
            } catch (e) { setRows([]); setError(e.message) }
            finally { setBusy(false) }
          }
          useEffect(() => { void refresh() }, [])
          return h('section', { className: 'mess-skills' }, h('style', null, style), h('div', null,
            h('h2', null, h('b', null, 'm. '), t('title')),
            h('form', { onSubmit: e => { e.preventDefault(); if (!busy) void refresh(false) } },
              h('input', { type: 'search', placeholder: t('search'), value: query, onChange: e => setQuery(e.target.value) }),
              h('button', { disabled: busy, 'aria-pressed': !installed }, t('search')),
              h('button', { type: 'button', disabled: busy, 'aria-pressed': installed, onClick: () => refresh(true) }, t('list'))),
            h('p', { role: 'status' }, busy ? '…' : error || (!rows.length && t('empty'))),
            rows.map(row => {
              const action = row.local ? 'remove' : 'add'
              return h('article', { key: row.id },
                h('div', null, h('code', null, row.id, '@', row.local?.version ?? row.version),
                  h('p', null, row.description), row.local?.visible && h('small', null, t('visible')), row.local?.lockMatch === false && h('strong', null, t('mismatch'))),
                h('button', { disabled: busy, onClick: () => {
                  if (!row.local || window.confirm(t('confirm') + ' ' + row.id)) void refresh(installed, { action, id: row.id })
                } }, t(action)))
            }),
            h('details', null, h('summary', null, t('settings')), h(Settings, { refresh: () => refresh() }))))
        }
        function register(name, options, component) {
          ctx.slots.inject(name, () => ctx.slots.register({ name, locale: id, ...options }, component))
        }
        ctx.uiConversation.events.register({
          kind: id,
          match(event) {
            if (event.type === 'turn/start') return { id: String(event.data.turn), role: 'start' }
            if (event.type === 'tool/call' && event.data.name.startsWith('mess_skills_'))
              return { id: String(event.data.turn), role: 'update' }
            return null
          },
          start: (_, { event }) => ({ turn: event.data.turn, used: false }),
          update: ({ state }) => ({ ...state, used: true }),
          buildLocationData({ state }, scope) {
            return scope === 'turn' && state?.used ? { kind: 'turn', key: id, turn: state.turn, value: true } : null
          },
        })
        register('conversation.chat.turnTail', { id, order: 25 }, ({ turn }) =>
          turn.data.get(id) ? h('button', { onClick: () => ctx.layout.selectPanel(id) }, t('title')) : null)
        register('main', { key: id }, Page)
        ctx.effect(() => () => {
          if (ctx.layout.panelInfo.getSnapshot().activePanelId === id) ctx.layout.selectPanel(null)
        })
        register('sidebar.panellist', { id, order: 15, label: () => t('title') },
          ({ size }) => h('strong', { style: { fontSize: size, color: '#E5482D' } }, 'm.'))
        register('settings.section', { id, label: t('title') },
          () => h('section', { className: 'mess-skills' }, h('style', null, style), h(Settings)))
        for (const action of ['search', 'add', 'list', 'remove']) {
          register('tool.call.toolview', { key: 'mess_skills_' + action }, ({ block }) => {
            const raw = block?.call?.argsRaw ?? block?.argsRaw
            return h('details', null, h('summary', null, 'm. ', t(action), block?.isError ? ' ×' : block?.kind ? ' ✓' : ' …'),
              h('code', null, raw),
              h('pre', { style: { whiteSpace: 'pre-wrap' } },
                block?.content?.filter(item => item.type === 'text').map(item => item.text).join('\n')))
          })
        }
      },
    }
  },
})
