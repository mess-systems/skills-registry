// SPDX-License-Identifier: Apache-2.0
import { en, ru } from './locales/messages.js'

window.__ModuleLoader__.load({
  id: 'mess-skills-dsh',
  factory(require) {
    const { createElement: h, useState, useEffect } = require('react')
    const id = 'mess-skills'
    const style = `
      .mess-skills { color:var(--dsw-alias-label-primary); background:var(--dsw-alias-bg-layer-2);
        font: 14px/22px var(--dsw-font-family, "IBM Plex Sans",sans-serif); padding:24px; overflow:auto; height:100%; width:100% }
      .mess-skills > div { max-width:760px; margin:auto }
      .mess-skills form,.mess-skills article { display:flex; align-items:center; gap:12px; padding:16px 0; border-bottom:1px solid #8885 }
      .mess-skills input,.mess-skills select,.mess-skills button { border:1px solid #8888; padding:7px 12px; border-radius:7px; background:transparent; color:inherit }
      .mess-skills input,.mess-skills article div { flex:1; min-width:0 }
      .mess-skills button { cursor:pointer }
      .mess-skills button:hover,.mess-skills button[aria-pressed=true] { border-color:#E5482D }
      .mess-skills button:disabled { opacity:.55 }
      .mess-registry-settings { display:flex; flex-direction:column; gap:28px; padding:8px 0; min-width:0;
        width:100%; color:var(--dsw-alias-label-primary); font:inherit; container-type:inline-size }
      .mess-registry-settings h2 { font-size:18px; font-weight:500; line-height:28px; margin:0 0 -4px }
      .mess-registry-settings h3 { margin:0 0 10px; font-size:13px; font-weight:500; line-height:22px }
      .mess-registry-card { padding:0 16px; border:0.5px solid var(--dsw-alias-settings-card-stroke);
        border-radius:var(--dsw-radius-xl); background:var(--dsw-alias-settings-card-fill) }
      .mess-registry-card label { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:18px;
        align-items:center; padding:14px 0; font-size:14px; line-height:22px }
      .mess-registry-card label+label { border-top:0.5px solid var(--dsw-alias-border-l2) }
      .mess-registry-card small { display:block; font-size:12px; line-height:18px; color:var(--dsw-alias-label-secondary) }
      .mess-registry-card :is(input,select) { min-width:0; width:100%; box-sizing:border-box; color:inherit;
        font:inherit; font-size:13px; height:34px; padding:0 10px; border:1px solid var(--dsw-alias-border-l4);
        border-radius:var(--dsw-radius-md); background:var(--dsw-alias-bg-layer-2) }
      .mess-registry-settings :focus-visible,.mess-registry-chip:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px }
      .mess-registry-actions { display:flex; align-items:center; gap:12px; justify-content:flex-end; font-size:13px }
      .mess-registry-actions button { cursor:pointer; border:none; background:var(--dsw-alias-button-primary-fill);
        color:var(--dsw-alias-label-primary-inverted); border-radius:var(--dsw-radius-md); font:inherit; font-weight:500; padding:8px 20px }
      .mess-registry-actions button:hover { background:var(--dsw-alias-button-primary-hover) }
      .mess-registry-chip { display:inline-flex; align-items:center; justify-content:center; align-self:flex-start;
        width:fit-content; max-width:100%; gap:6px; padding:4px 10px; margin:4px 0; cursor:pointer;
        border:1px solid var(--dsw-alias-border-l4); border-radius:999px; font:inherit; font-size:12px; line-height:18px;
        color:var(--dsw-alias-label-secondary); background:var(--dsw-alias-settings-card-fill) }
      .mess-registry-chip:hover { color:var(--dsw-alias-label-primary); background:var(--dsw-alias-interactive-bg-hover) }
      @container (max-width:460px) { .mess-registry-card label { grid-template-columns:1fr; gap:8px } }
      .mess-skills code { font: 14px "IBM Plex Mono",monospace }
      .mess-skills b { color:#E5482D }
      .mess-skills summary { cursor:pointer; margin-top:18px }
    `
    return {
      inject: ['slots', 'locale', 'connection', 'uiConversation', 'layout'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(id, { en, ru, zh: en, ja: en, fr: en, de: en, es: en, pt: en }))
        const t = ctx.locale.bind(id)
        ctx.effect(() => {
          const sheet = document.createElement('style')
          sheet.textContent = style
          document.head.append(sheet)
          return () => sheet.remove()
        })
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
          function field(key) {
            const props = {
              name: key, value: config[key] ?? '', 'aria-label': t(key),
              onChange: e => { set({ ...config, [key]: e.target.value }); report('') },
            }
            return h('label', { key }, h('span', null, t(key), h('small', null, t(key + 'Hint'))),
              key === 'scope'
                ? h('select', props, ['project', 'global'].map(value => h('option', { key: value, value }, t(value + 'Scope'))))
                : h('input', { ...props, spellCheck: false, autoComplete: 'off' }))
          }
          function group(title, keys) {
            return h('div', null, h('h3', null, t(title)), h('div', { className: 'mess-registry-card' }, keys.map(field)))
          }
          return h('section', { className: 'mess-registry-settings' },
            !refresh && h('h2', null, t('title')),
            config && group('connection', ['binary', 'registry', 'trust']),
            config && group('installation', config.scope === 'global' ? ['scope'] : ['scope', 'project']),
            h('div', { className: 'mess-registry-actions' }, h('span', { role: 'status' }, message),
              config && h('button', { type: 'button', onClick: save }, t('save'))))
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
          return h('section', { className: 'mess-skills' }, h('div', null,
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
          turn.data.get(id) ? h('button', { className: 'mess-registry-chip', type: 'button', onClick: () => ctx.layout.selectPanel(id) },
            h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3,
              strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: 'M8 1.5 1.5 5 8 8.5 14.5 5 8 1.5ZM1.5 8 8 11.5 14.5 8M1.5 11 8 14.5 14.5 11' })),
            t('open')) : null)
        register('main', { key: id }, Page)
        ctx.effect(() => () => {
          if (ctx.layout.panelInfo.getSnapshot().activePanelId === id) ctx.layout.selectPanel(null)
        })
        register('sidebar.panellist', { id, order: 15, label: () => t('title') },
          ({ size }) => h('strong', { style: { fontSize: size, color: '#E5482D' } }, 'm.'))
        register('settings.section', { id, label: t('title') },
          () => h(Settings))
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
