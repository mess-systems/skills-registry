// SPDX-License-Identifier: Apache-2.0
import { test, expect } from 'bun:test'
import { execFileSync } from "node:child_process"
import { cpSync, mkdtempSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { runSkills } from './bridge.mjs'
import { apply } from './host.mjs'

test('reject CLI switches, traversal and unexpected commands before launching', async () => {
  for (const [action, value] of [['add', '--allow-unsigned'], ['remove', '../skill'], ['sign', '']])
    await expect(runSkills({ registry: tmpdir() }, tmpdir(), action, value)).rejects.toThrow(/Expected|Unknown/)
})

test('owner RPC and chat tools share settings without executing search text', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-test-'))
  const original = process.env.DSH_HOME
  process.env.DSH_HOME = root
  try {
    const tools = new Map()
    let handle
    let gate
    const scope = {}
    let released = false
    await apply({
      agentPresets: { acquireScope: async () => ({
        key: scope, [Symbol.asyncDispose]: async () => { released = true },
      }) },
      skills: { list: async options => {
        expect(options.cwd).toBe(root)
        expect(options.scope).toBe(scope)
        return [{ name: 'review-requirements' }]
      } },
      connection: { rpc: { handle: (_, handler) => { handle = handler } } },
      workingDirectory: { ensure: async () => root },
      on: (_, handler) => { gate = handler },
      tools: { register: tool => tools.set(tool.name, tool) },
    })
    const owner = { principal: { kind: 'owner' } }
    const config = {
      binary: resolve(import.meta.dir, '../../bin/mess-skills.ts'),
      registry: join(root, 'repo'),
      project: root, scope: 'project', trust: '',
    }
    cpSync(resolve(import.meta.dir, '../../examples/skills-repo'), config.registry, { recursive: true })
    const cli = (...args) => execFileSync(config.binary, args, { cwd: config.registry, stdio: 'ignore' })
    cli('build', '--repository', 'https://git.example.com/skills', '--commit', '0'.repeat(40), '--ref', 'refs/tags/demo')
    const denied = await handle('save', config, undefined, { principal: { kind: 'guest' } })
    expect(denied.ok).toBe(false)
    expect((await handle('save', config, undefined, owner)).ok).toBe(true)
    expect([...tools.keys()].sort()).toEqual(['mess_skills_add', 'mess_skills_list', 'mess_skills_remove', 'mess_skills_search'])
    expect((await gate({ name: 'mess_skills_add' }, () => ({ kind: 'allow' }))).kind).toBe('ask')
    const call = (action, args = {}) => tools.get('mess_skills_' + action).execute(args, {})
    expect(await call('list')).toBe('[]')
    expect(await call('search', { query: '--allow-unsigned; touch injected' })).toBe('[]')
    expect(existsSync(join(root, 'injected'))).toBe(false)
    const id = 'platform/review-requirements'
    expect(JSON.parse(await call('search', { query: 'review' }))[0].id).toBe(id)
    await expect(call('add', { id })).rejects.toThrow('failed')
    cli('keygen', '--out', 'keys')
    cli('sign', '--key', 'keys/signing-key.pem')
    expect(JSON.parse(await call('add', { id })).id).toBe(id)
    expect(JSON.parse(await call('list'))[0].lockMatch).toBe(true)
    const listed = await handle('list', {}, undefined, owner)
    expect(listed.value[0].visible).toBe(true)
    expect(released).toBe(true)
    expect(JSON.parse(await call('remove', { id })).removed).toBe(1)
    expect(await call('list')).toBe('[]')
    mkdirSync(join(root, '.agents/skills/sample'), { recursive: true })
    await expect(call('remove', { id: 'demo/sample' })).rejects.toThrow('unmanaged')
  } finally {
    if (original === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = original
    rmSync(root, { recursive: true, force: true })
  }
})
