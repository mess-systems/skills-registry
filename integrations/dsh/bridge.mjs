// SPDX-License-Identifier: Apache-2.0
import { execFile } from 'node:child_process'
import { readlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join, resolve, dirname, sep } from 'node:path'
import { promisify } from 'node:util'

const execute = promisify(execFile)
const skillId = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/

export async function runSkills(config, cwd, action, input = '', signal) {
  const { binary = 'mess-skills', registry, scope = 'project', trust } = config
  if (binary !== 'mess-skills' && !isAbsolute(binary)) throw Error('Use an absolute CLI path')
  if (!['project', 'global'].includes(scope) || !isAbsolute(cwd)) throw Error('Invalid skills target')
  if (typeof input !== 'string' || input.includes('\0') || input.length > 512) throw Error('Invalid input')
  const args = [action, '--json']
  if (scope === 'global') args.push('--global', '--lock', join(homedir(), '.mess-skills', 'skills-lock.json'))
  if (action === 'search' || action === 'add') {
    if (!registry || !(isAbsolute(registry) || registry.startsWith('https://'))) throw Error('Configure a registry path or HTTPS URL')
    args.push('--registry', registry)
  }
  if (action === 'add') {
    args.push('--agent', 'agents')
    if (trust) args.push('--trust', trust)
  }
  if (action === 'add' || action === 'remove') {
    if (!skillId.test(input)) throw Error('Expected namespace/skill')
    // The CLI can replace existing directories. Only manage its own symlinks here.
    const root = scope === 'global' ? homedir() : cwd
    const link = join(root, '.agents', 'skills', input.split('/')[1])
    const target = await readlink(link).catch(error => {
      if (error.code === 'ENOENT') return null
      throw Error('Refusing to replace an unmanaged skill')
    })
    if (target && !resolve(dirname(link), target).startsWith(join(root, '.mess-skills', 'store', input) + sep))
      throw Error('Skill belongs to another installation')
    if (action === 'remove') {
      const installed = await runSkills(config, cwd, 'list', '', signal)
      if (!target || !installed.some(row => row.id === input && row.lockMatch && row.agents?.length === 1 && row.agents[0] === 'agents'))
        throw Error('Only matched, managed skills can be removed')
    }
    args.push('--', input)
  } else if (action === 'search') args.push('--', input)
  else if (action !== 'list') throw Error('Unknown skills action')

  let stdout
  try {
    const result = await execute(binary, args, { cwd, signal, timeout: 60000, maxBuffer: 4194304, shell: false })
    stdout = result.stdout
  } catch (error) {
    if (signal?.aborted) throw error
    if (error.code === 'ENOENT') throw Error('Check the CLI path and project directory')
    throw Error(`mess-skills ${action} failed. Check the registry, trust policy and CLI locally.`)
  }
  const result = JSON.parse(stdout)
  if (action === 'search' || action === 'list') {
    return result.map(({ id, version, description, lockMatch, agents }) => ({ id, version, description, lockMatch, agents }))
  }
  return { id: input, version: result.version, digest: result.digest, removed: result.removed?.length }
}
