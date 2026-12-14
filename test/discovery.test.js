import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { discover } from '../lib/doctor.js'
import { engine, server, defaultApp } from '../lib/clients.js'

const repo = fileURLToPath(new URL('../', import.meta.url))
const temp = (t) => {
  const home = mkdtempSync(join(tmpdir(), 'mcp-doctor-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  return home
}

test('doctor accepts paged tools and sends no tools/call requests', async (t) => {
  const home = temp(t)
  const app = join(home, 'Test Backup.app')
  const log = join(home, 'requests')
  const bin = engine(app)
  mkdirSync(dirname(bin), { recursive: true })
  writeFileSync(
    bin,
    '#!' +
      process.execPath +
      '\n' +
      `
    const rl = require('node:readline').createInterface({input:process.stdin})
    const fs = require('node:fs')
    if (process.argv[2]!=='mcp' || process.env.RAGFILES_DATA || !process.env.RAGFILES_STATE_DIR) process.exit(1)
    rl.on('line',line=>{
      const {method,params,id}=JSON.parse(line)
      fs.appendFileSync(${JSON.stringify(log)},method+'\\n')
      if(id===undefined)return
      const result = method==='initialize'?{serverInfo:{name:'rag-files-migration'}}:
       params.cursor==='2'?{tools:[{name:'start_migration'}]}:
       {tools:[{name:'status'},{name:'preview_plan'}],nextCursor:'2'}
      console.log(JSON.stringify({id,result,jsonrpc:'2.0'}))
    })
  `,
    { mode: 0o700 },
  )
  assert.equal((await discover(app)).length, 3)
  assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), [
    'initialize',
    'notifications/initialized',
    'tools/list',
    'tools/list',
  ])
})

test('a batch preview is non-mutating and unknown client IDs fail closed', (t) => {
  const home = temp(t)
  const run = (...args) =>
    spawnSync(process.execPath, [join(repo, 'bin/cli.js'), ...args], {
      env: { HOME: home, PATH: '/usr/bin:/bin' },
      encoding: 'utf8',
    })
  assert.match(run('--clients', 'codex,hermes').stdout, /Preview only/)
  assert.notEqual(run('--clients', 'all', '--apply').status, 0)
  assert.notEqual(run('--clients', 'codex', '--apply', '--dry-run').status, 0)
  assert.deepEqual(readdirSync(home), [])
})

test('all plugin manifests resolve to the same server and five skills', () => {
  const root = join(repo, 'plugins/smart-backup')
  const read = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'))
  const command = read('mcp_config.json')
  assert.deepEqual(command, { mcpServers: { 'smart-backup': server(defaultApp) } })
  for (const client of ['claude', 'codex', 'antigravity']) {
    const manifest = read('.' + client + '-plugin/plugin.json')
    assert.equal(manifest.name, 'smart-backup')
    if (client !== 'antigravity') assert.deepEqual(read(manifest.mcpServers), command)
  }
  assert.equal(readdirSync(join(root, 'skills')).filter((s) => s.startsWith('smart-backup-')).length, 5)
})
