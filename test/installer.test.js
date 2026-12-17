// Import installer functions only. Never launch an agent, read a real profile,
// discover an installed app, or depend on the caller's profile environment.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseToml } from 'smol-toml'
import { parseDocument } from 'yaml'
import { clients, engine, server } from '../lib/clients.js'
import { updateConfig } from '../lib/config.js'
import { plan, apply } from '../lib/install.js'

const read = (file) => readFileSync(file, 'utf8')
const mode = (file) => statSync(file).mode & 0o777
const skillRoot = fileURLToPath(new URL('../plugins/smart-backup/skills/', import.meta.url))
function write(file, text) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
}

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'smart-backup-installer-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const home = join(root, 'home')
  mkdirSync(home)
  const app = join(home, 'Applications', 'A "Smart" Backup ü.app')
  const specs = clients(home, {})
  const get = (id) => {
    const profile = specs.find((p) => p.id === id)
    assert.ok(profile, id)
    return profile
  }
  return { root, home, app, specs, get }
}

// These are the expected settings locations and formats, independent of the
// installer's path builder and the entry functions it uses to compare values.
const profiles = {
  codex: ['.codex/config.toml', 'mcp_servers'],
  'claude-code': ['.claude.json', 'mcpServers', 'stdio'],
  antigravity: ['.gemini/config/mcp_config.json'],
  hermes: ['.hermes/config.yaml', 'mcp_servers'],
  cursor: ['.cursor/mcp.json'],
  'claude-desktop': ['Library/Application Support/Claude/claude_desktop_config.json'],
  gemini: ['.gemini/settings.json'],
  copilot: ['.copilot/mcp-config.json', 'mcpServers', 'stdio'],
  vscode: ['Library/Application Support/Code/User/mcp.json', 'servers', 'stdio'],
  kiro: ['.kiro/settings/mcp.json'],
  cline: ['.cline/data/settings/cline_mcp_settings.json'],
  qwen: ['.qwen/settings.json'],
  pi: ['.pi/agent/mcp.json'],
  devin: ['.config/devin/mcp_config.json'],
  zed: ['.config/zed/settings.json', 'context_servers'],
  goose: ['.config/goose/config.yaml', 'extensions'],
  openclaw: ['.openclaw/openclaw.json', 'mcp/servers'],
  opencode: ['.config/opencode/opencode.json', 'mcp/servers'],
  lmstudio: ['.lmstudio/mcp.json'],
  augment: ['.augment/settings.json'],
  amp: ['.config/amp/settings.json', 'amp.mcpServers'],
  air: ['.jetbrains/mcp/mcp.json'],
  crush: ['.config/crush/crush.json', 'mcp', 'stdio'],
  windsurf: ['.codeium/windsurf/mcp_config.json'],
}

function entry(spec, text, key) {
  const data =
    spec.format === 'toml'
      ? parseToml(text)
      : spec.format === 'yaml'
        ? parseDocument(text).toJS()
        : JSON.parse(text)
  return key.split('/').reduce((value, part) => value?.[part], data)?.['smart-backup']
}

test('all client profiles install, repeat and remove the correct local stdio entry', (t) => {
  const { home, app, specs } = fixture(t)
  assert.deepEqual(specs.map((p) => p.id).sort(), Object.keys(profiles).sort())
  const command = join(app, 'Contents/Resources/bin/ragfiles')
  const base = { command, args: ['mcp'] }
  assert.equal(engine(app), command)
  assert.deepEqual(server(app), base)
  const requested = plan(home, specs, { app, skills: false })
  assert.equal(requested.length, specs.length)
  assert.deepEqual(readdirSync(home), [], 'planning must not write files')
  for (const spec of specs) {
    assert.ok(spec.file.startsWith(home + sep))
    if (spec.skills) assert.ok(spec.skills.startsWith(home + sep))
  }
  apply(home, requested)
  assert.deepEqual(plan(home, specs, { app }), [])
  for (const spec of specs) {
    const [file, key = 'mcpServers', type] = profiles[spec.id]
    assert.equal(spec.file, join(home, file))
    const expected = type
      ? { type, ...base }
      : spec.id === 'opencode'
        ? { type: 'local', command: [command, 'mcp'] }
        : spec.id === 'zed'
          ? { ...base, env: {} }
          : spec.id === 'goose'
            ? {
                name: 'smart-backup',
                type: 'stdio',
                cmd: command,
                args: ['mcp'],
                enabled: true,
                envs: {},
                timeout: 300,
              }
            : base
    assert.deepEqual({ ...entry(spec, read(spec.file), key) }, expected, spec.id)
    assert.equal(mode(spec.file), 0o600)
    if (spec.skills) assert.equal(existsSync(spec.skills), false)
  }
  const remove = plan(home, specs, { app, remove: true })
  assert.equal(remove.length, specs.length)
  apply(home, remove)
  for (const spec of specs) {
    const [, key = 'mcpServers'] = profiles[spec.id]
    assert.equal(entry(spec, read(spec.file), key), undefined, spec.id)
  }
  assert.deepEqual(plan(home, specs, { app, remove: true }), [])
})

test('absolute overrides are scoped per client and relative roots are ignored', (t) => {
  const { home } = fixture(t)
  const env = Object.fromEntries(
    [
      'XDG_CONFIG_HOME',
      'CODEX_HOME',
      'CLAUDE_CONFIG_DIR',
      'COPILOT_HOME',
      'HERMES_HOME',
      'CLINE_MCP_SETTINGS_PATH',
      'OPENCLAW_CONFIG_PATH',
      'OPENCLAW_STATE_DIR',
    ].map((key) => [key, join(home, key)]),
  )
  const map = Object.fromEntries(clients(home, env).map((p) => [p.id, p]))
  assert.equal(map.codex.file, join(env.CODEX_HOME, 'config.toml'))
  assert.equal(map['claude-code'].file, join(env.CLAUDE_CONFIG_DIR, '.claude.json'))
  assert.equal(map.hermes.file, join(env.HERMES_HOME, 'config.yaml'))
  assert.equal(map.copilot.skills, join(env.COPILOT_HOME, 'skills'))
  assert.equal(map.cline.file, env.CLINE_MCP_SETTINGS_PATH)
  assert.equal(map.openclaw.file, env.OPENCLAW_CONFIG_PATH)
  assert.equal(map.openclaw.skills, join(env.OPENCLAW_STATE_DIR, 'skills'))
  assert.equal(map.goose.file, join(env.XDG_CONFIG_HOME, 'goose/config.yaml'))
  assert.equal(map.cursor.file, join(home, '.cursor/mcp.json'))
  const relative = clients(home, { CODEX_HOME: '../outside', CLAUDE_CONFIG_DIR: '../outside' })
  assert.equal(relative.find((p) => p.id === 'codex').file, join(home, '.codex/config.toml'))
  assert.equal(relative.find((p) => p.id === 'claude-code').file, join(home, '.claude.json'))
})

test('comments, unrelated servers and large numbers survive a round trip', (t) => {
  const { get, app } = fixture(t)
  const large = '1234567890123456789012345'
  for (const [id, before] of [
    ['codex', '# keep\nmodel = "example"\n'],
    ['codex', '# keep\n[mcp_servers]\n'],
    ['codex', '# keep\n[mcp_servers.other]\ncommand = "another"\n'],
    ['cursor', '{\n// keep\n"big":' + large + ',\n"mcpServers":{"other":{"command":"another"},},\n}\n'],
    ['hermes', '# keep\nbig: ' + large + '\nmcp_servers:\n  other:\n    command: another\n'],
    ['goose', '# keep\nbig: ' + large + '\nextensions:\n  other:\n    cmd: another\n'],
  ]) {
    const spec = get(id)
    const installed = updateConfig(spec, before, app)
    assert.match(installed, /keep/)
    assert.equal(updateConfig(spec, installed, app), installed)
    assert.equal(updateConfig(spec, installed, app, true), before, id)
  }
})

test('reject malformed, duplicate, ambiguous or incompatible settings without leaking content', (t) => {
  const { get, app } = fixture(t)
  for (const [id, bad] of [
    ['cursor', '{"sample":"SYNTHETIC_VALUE",'],
    ['cursor', '{"sample":{"x":1,"x":2}}'],
    ['cursor', '[]'],
    ['cursor', '{"mcpServers":null}'],
    ['openclaw', '{"mcp":"not a map"}'],
    ['openclaw', '{"mcp":{"servers":[]}}'],
    ['opencode', '{"mcp":{"example":{"type":"local"}}}'],
    ['codex', 'bad = ['],
    ['codex', 'a=1\na=2\n'],
    ['hermes', 'a: &a 1\nb: *a\n'],
    ['hermes', 'a: 1\na: 2\n'],
    ['hermes', 'price: 9007199254740991.01\n'],
    ['goose', 'price: .inf\n'],
    ['goose', '- bad\n'],
  ]) {
    assert.throws(
      () => updateConfig(get(id), bad, app),
      (error) => {
        assert.doesNotMatch(error.message, /SYNTHETIC_VALUE/)
        return true
      },
      id,
    )
  }
})

test('existing registrations and ambiguous settings files require manual review', (t) => {
  const { get, home, app } = fixture(t)
  for (const id of ['cursor', 'codex', 'hermes', 'goose', 'opencode']) {
    const spec = get(id)
    const existing = updateConfig(spec, null, app)
    for (const remove of [true, false]) {
      assert.throws(() => updateConfig(spec, existing, join(home, 'Elsewhere.app'), remove), /different/)
    }
    const alternate = existing.replace('smart-backup', 'other-mcp')
    assert.throws(() => updateConfig(spec, alternate, app), /another name/)
    assert.equal(updateConfig(spec, alternate, app, true), alternate)
  }
  const file = get('opencode').file
  const manual =
    '[mcp_servers.smart-backup]\ncommand = ' + JSON.stringify(engine(app)) + '\nargs = ["mcp"]\n'
  assert.throws(() => updateConfig(get('codex'), manual, app, true))
  write(file + 'c', '{/* example */}')
  assert.equal(clients(home).find((p) => p.id === 'opencode').file, file + 'c')
  write(file, '{}')
  write(join(home, '.config/crush/crushrc'), '{}')
  for (const spec of clients(home).filter((p) => ['crush', 'opencode'].includes(p.id))) {
    assert.throws(() => plan(home, [spec], { app }), /manual/)
  }
  assert.throws(() => plan(home, [get('cursor'), get('cursor')], { app }), /same file/)
})

test('refuse paths outside the profile, links and invalid UTF-8', (t) => {
  const { root, home, get, app } = fixture(t)
  const external = join(root, 'elsewhere', 'settings.json')
  write(external, '{}')
  symlinkSync(dirname(external), join(home, 'parent'))
  symlinkSync(external, join(home, 'symlink'))
  linkSync(external, join(home, 'hardlink'))
  write(join(home, 'bad.json'), Buffer.from([0xff]))
  for (const file of [
    external,
    join(home, 'parent/settings.json'),
    join(home, 'symlink'),
    join(home, 'hardlink'),
    join(home, 'bad.json'),
  ]) {
    assert.throws(() => plan(home, [{ ...get('cursor'), file }], { app }))
  }
  assert.equal(read(external), '{}')
  assert.equal(existsSync(join(home, '.local')), false)
})

test('selected profiles get only the bundled skills and custom edits stay in place', (t) => {
  const { get, home, app } = fixture(t)
  const codex = get('codex')
  const selected = [codex, get('claude-desktop')]
  // An unselected profile cannot block planning even when it cannot be parsed.
  write(get('hermes').file, 'invalid: [')
  const options = { app, skills: true }
  const folders = readdirSync(skillRoot).filter((s) => s.startsWith('smart-backup-'))
  assert.ok(folders.length > 0)
  const changes = plan(home, selected, options)
  assert.equal(changes.filter((c) => c.skill).length, folders.length)
  apply(home, changes)
  const paths = folders.map((folder) => join(codex.skills, folder, 'SKILL.md'))
  paths.forEach((file, i) => assert.equal(read(file), read(join(skillRoot, folders[i], 'SKILL.md'))))
  assert.equal(read(get('hermes').file), 'invalid: [')
  assert.deepEqual(plan(home, selected, options), [])
  const original = read(paths[0])
  write(paths[0], 'personal edits')
  for (const remove of [true, false]) {
    assert.throws(() => plan(home, selected, { ...options, remove }), /skill differs/)
  }
  assert.deepEqual(plan(home, selected, { app, skills: false }), [])
  assert.equal(read(paths[0]), 'personal edits')
  write(paths[0], original)
  const extra = join(dirname(paths[0]), 'personal.md')
  write(extra, 'keep')
  apply(home, plan(home, selected, { ...options, remove: true }))
  for (const path of paths) assert.equal(existsSync(path), false)
  assert.equal(read(extra), 'keep')
  assert.throws(() => plan(home, selected, options), /nonempty/)
})

test('private archive stores original bytes and marks files created by this run', (t) => {
  const { get, home, app } = fixture(t)
  const before = '{\n  "theme": "light"\n}\n'
  const selected = [get('cursor'), get('copilot')]
  write(selected[0].file, before)
  const archive = apply(home + sep, plan(home + sep, selected, { app }))
  assert.equal(mode(archive), 0o700)
  const manifest = join(archive, 'files.json')
  assert.equal(mode(manifest), 0o600)
  const files = JSON.parse(read(manifest))
  assert.deepEqual(
    files.map((f) => f.file),
    selected.map((p) => p.file),
  )
  assert.equal(files[1].copy, null)
  const backup = join(archive, files[0].copy)
  assert.equal(mode(backup), 0o600)
  assert.equal(read(backup), before)
  assert.equal(JSON.parse(read(selected[0].file)).theme, 'light')
  assert.equal(apply(home, plan(home, selected, { app })), undefined)
  assert.equal(readdirSync(dirname(archive)).length, 1)
})

test('a stale preview cannot overwrite a concurrent edit or a preceding profile', (t) => {
  const { get, home, app } = fixture(t)
  const selected = [get('cursor'), get('hermes')]
  const changes = plan(home, selected, { app })
  write(selected[1].file, 'theme: dark\n')
  assert.throws(() => apply(home, changes), /changed/)
  assert.equal(existsSync(selected[0].file), false)
  assert.equal(read(selected[1].file), 'theme: dark\n')
})

test('a failure during publication rolls back both replacements and new files', (t) => {
  const { get, home, app } = fixture(t)
  const first = get('cursor')
  const second = get('copilot')
  const before = '{"theme":"light"}\n'
  write(first.file, before)
  // This synthetic target is writable at planning time. Once the second
  // profile is published, its ancestor becomes a file and publication fails.
  const third = { ...first, file: join(second.file, 'nested.json') }
  const changes = plan(home, [first, second, third], { app })
  assert.throws(() => apply(home, changes), /rolled back/)
  assert.equal(read(first.file), before)
  assert.equal(existsSync(second.file), false)
  assert.deepEqual(readdirSync(dirname(first.file)), ['mcp.json'])
  assert.deepEqual(readdirSync(dirname(second.file)), [])
})

test('all formats persist the selected server access and preserve other registrations', (t) => {
  const { home, app } = fixture(t)
  for (const access of ['observer', 'planner', 'operator']) {
    for (const spec of clients(home, {}, access)) {
      const installed = updateConfig(spec, null, app)
      assert.ok(installed.includes('--access') && installed.includes(access), spec.id)
      assert.equal(updateConfig(spec, installed, app), installed)
      assert.doesNotThrow(() => updateConfig(spec, installed, app, true))
    }
  }
  assert.throws(() => server(app, 'typo'))
})

test('explicit access changes only replace an exact registration, implicit full never upgrades it', (t) => {
  const { home, app } = fixture(t)
  const basic = clients(home)
  for (const spec of clients(home, {}, 'observer')) {
    const legacy = basic.find((x) => x.id === spec.id)
    const original = updateConfig(legacy, null, app)
    const restricted = updateConfig(spec, original, app)
    assert.ok(restricted.includes('observer'))
    assert.throws(() => updateConfig(legacy, restricted, app), /different/)
    const full = clients(home, {}, 'full').find((x) => x.id === spec.id)
    assert.equal(updateConfig(full, restricted, app), original)
    assert.throws(() => updateConfig(spec, original, app, true), /different/)
  }
})
