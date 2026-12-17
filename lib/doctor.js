import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { mkdtempSync, rmSync, accessSync, constants } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { engine, server } from './clients.js'

// Deliberately never call a backup tool. Use an isolated state directory even for discovery.
export async function discover(app, access = 'full') {
  const bin = engine(app)
  try {
    accessSync(bin, constants.X_OK)
  } catch {
    throw Error(
      'Smart Backup engine missing at ' + bin + '. Install the app or use --app with its absolute path.',
    )
  }
  const home = mkdtempSync(join(tmpdir(), 'smart-backup-check-'))
  const child = spawn(bin, server(app, access).args, {
    cwd: home,
    stdio: ['pipe', 'pipe', 'ignore'],
    env: {
      HOME: home,
      PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
      RAGFILES_STATE_DIR: home,
      RAGFILES_NO_VOLUME_SCAN: '1',
      RAGFILES_NO_DOWNLOADS: '1',
    },
  })
  const closed = new Promise((resolve) => child.once('close', resolve))
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })
  child.on('error', () => lines.close())
  child.stdin.on('error', () => lines.close())
  const it = lines[Symbol.asyncIterator]()
  const timer = setTimeout(() => {
    lines.close()
    child.kill('SIGKILL')
  }, 12000)
  const send = (method, params, id) =>
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
  let seq = 0
  async function request(method, params) {
    send(method, params, ++seq)
    while (true) {
      const { value, done } = await it.next()
      if (done) throw Error('MCP disconnected or timed out.')
      let message
      try {
        message = JSON.parse(value)
      } catch {
        throw Error('Invalid MCP response.')
      }
      if (message.id !== seq) continue
      if (!message.result) throw Error('MCP failed during ' + method)
      return message.result
    }
  }
  try {
    const init = await request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'smart-backup-check', version: '1.1.0' },
    })
    if (init.serverInfo?.name !== 'rag-files-migration') throw Error('Unexpected MCP server identity.')
    send('notifications/initialized', {})
    let cursor
    const tools = []
    do {
      const result = await request('tools/list', { cursor })
      tools.push(...result.tools)
      cursor = result.nextCursor
      if (seq > 100) throw Error('Unexpected tool pagination.')
    } while (cursor)
    const has = (name) => tools.some((t) => t.name === name)
    if (access !== 'full' && (has('ask') || has('create_backup') ||
        has('start_migration') !== (access === 'operator') ||
        has('adjust_draft') !== (access !== 'observer')))
      throw Error('Server does not enforce the requested access level.')
    const required = access === 'observer' ? ['status', 'coverage'] :
      access === 'planner' ? ['status', 'preview_plan'] : ['status', 'preview_plan', 'start_migration']
    if (!required.every(has))
      throw Error('Incomplete Smart Backup tool set.')
    return tools
  } finally {
    lines.close()
    child.stdin.end()
    const kill = setTimeout(() => child.kill('SIGKILL'), 1000)
    await closed
    clearTimeout(kill)
    clearTimeout(timer)
    rmSync(home, { recursive: true, force: true })
  }
}
