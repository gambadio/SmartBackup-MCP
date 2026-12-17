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

function mockApp(t, secondPage = ['start_migration']) {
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
       params.cursor==='2'?{tools:${JSON.stringify(secondPage.map((name) => ({ name })))} }:
       {tools:[{name:'status'},{name:'preview_plan'}],nextCursor:'2'}
      console.log(JSON.stringify({id,result,jsonrpc:'2.0'}))
    })
  `,
    { mode: 0o700 },
  )
  return { app, home, log }
}

test('doctor accepts paged tools and sends no tools/call requests', async (t) => {
  const { app, log } = mockApp(t)
  assert.equal((await discover(app)).length, 3)
  assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), [
    'initialize',
    'notifications/initialized',
    'tools/list',
    'tools/list',
  ])
})

for (const [count, draftTools] of [
  [35, []],
  [50, []],
  [52, ['show_draft']],
  [52, ['show_draft', 'adjust_draft']],
]) {
  test(`doctor reports capabilities for ${count} tools, ${draftTools.length} draft tools`, (t) => {
    const names = ['start_migration', ...draftTools]
    if (count > 35)
      names.push(
        'list_backups',
        'smart_plan_scan',
        'apps_scan',
        'preflight',
        'verify_backup',
        'rescan_changes',
        'update_backup',
      )
    // status and preview_plan are on the first page.
    while (names.length < count - 2) names.push('other_' + names.length)
    const { app, home, log } = mockApp(t, names)
    const check = spawnSync(process.execPath, [join(repo, 'bin/cli.js'), '--doctor', '--app', app], {
      env: { HOME: home, PATH: '/usr/bin:/bin' },
      encoding: 'utf8',
    })
    assert.equal(check.status, 0, check.stderr)
    assert.ok(check.stdout.includes(`advertised ${count} tools`))
    assert.equal(check.stdout.includes('Draft tools are available'), draftTools.length === 2)
    assert.equal(check.stdout.includes('require both show_draft and adjust_draft'), draftTools.length !== 2)
    assert.equal(check.stdout.includes('Unavailable on this build'), count === 35)
    assert.match(check.stdout, /does not test the connection to an open window/)
    assert.doesNotMatch(readFileSync(log, 'utf8'), /tools\/call/)
  })
}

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
  const { version } = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'))
  const marketplace = JSON.parse(readFileSync(join(repo, '.claude-plugin/marketplace.json'), 'utf8'))
  assert.equal(marketplace.plugins[0].version, version)
  for (const file of ['INSTALL_PROMPT.md', 'README.md', 'docs/tools.md']) {
    const doc = readFileSync(join(repo, file), 'utf8')
    assert.ok(doc.includes('github:gambadio/SmartBackup-MCP#v' + version), file)
  }
  const command = read('mcp_config.json')
  assert.deepEqual(command, { mcpServers: { 'smart-backup': server(defaultApp) } })
  for (const client of ['claude', 'codex', 'antigravity']) {
    const manifest = read('.' + client + '-plugin/plugin.json')
    assert.equal(manifest.name, 'smart-backup')
    assert.equal(manifest.version, version)
    if (client !== 'antigravity') assert.deepEqual(read(manifest.mcpServers), command)
  }
  assert.equal(readdirSync(join(root, 'skills')).filter((s) => s.startsWith('smart-backup-')).length, 5)
})

test('a restricted profile refuses a full server even if it starts successfully', async (t) => {
  const { app } = mockApp(t, ['start_migration', 'ask', 'adjust_draft'])
  for (const access of ['observer', 'planner', 'operator']) {
    await assert.rejects(discover(app, access), /requested access/)
  }
})
