#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { createInterface } from 'node:readline/promises'
import { homedir } from 'node:os'
import { existsSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import { clients, defaultApp, engine, server } from '../lib/clients.js'
import { plan, apply } from '../lib/install.js'
import { discover } from '../lib/doctor.js'

const help = `Smart Backup for macOS   ·   MCP and workflow skills

Run without arguments in Terminal for a guided installation.
  --list                      List supported client IDs
  --clients codex,hermes      Select only these clients
  --dry-run                   Preview changes (default with --clients)
  --apply                     Write reviewed settings for specified clients
  --remove                    Remove matching entries and unchanged skills
  --mcp-only                  Leave skill files alone
  --app "/path/Backup.app"    Choose a trusted local Smart Backup bundle
  --access LEVEL              observer, planner, operator or full (default)
  --doctor                    Check the bundled MCP server and advertised tools
  --print                     Print JSON for other local stdio clients
  --help                      Show this guide
https://github.com/gambadio/SmartBackup-MCP`
const options = Object.fromEntries(
  ['list', 'dry-run', 'apply', 'remove', 'mcp-only', 'doctor', 'print', 'help'].map((k) => [
    k,
    { type: 'boolean' },
  ]),
)
const { values: flags } = parseArgs({
  options: { ...options, access: { type: 'string' }, clients: { type: 'string' }, app: { type: 'string' } },
})
const app = flags.app ?? defaultApp
const home = homedir()
const access = flags.access ?? 'full'
const all = clients(home, process.env, flags.access)

async function check() {
  const tools = await discover(app, access)
  const available = new Set(tools.map((t) => t.name))
  const missing = [
    'list_backups',
    'smart_plan_scan',
    'apps_scan',
    'preflight',
    'verify_backup',
    'rescan_changes',
    'update_backup',
  ].filter((n) => !available.has(n))
  console.log('Bundled Smart Backup server advertised ' + available.size + ' tools. No tools were called.')
  if (access !== 'full') return console.log('Verified ' + access + ' tool discovery.')
  if (missing.length) console.log('Unavailable on this build — ' + missing.join(', ') + '.')
  if (available.has('show_draft') && available.has('adjust_draft')) {
    console.log('Draft tools are available. Open the wizard and check status in your client before editing.')
  } else {
    console.log('Live draft review and editing require both show_draft and adjust_draft.')
    console.log('For saved plans, verify the selected backup after switching projects in the app.')
  }
  console.log('Discovery does not test the connection to an open window or client permissions.')
}

function list() {
  console.log('  #  Client ID         Client    (* settings file found, + workflow skills)')
  all.forEach((s, i) =>
    console.log(
      String(i + 1).padStart(3) +
        '  ' +
        s.id.padEnd(17) +
        ' ' +
        s.title +
        (existsSync(s.file) ? ' *' : '') +
        (s.skills ? ' +' : ''),
    ),
  )
}

async function setup() {
  if (flags.help) return console.log(help)
  if (!isAbsolute(app) || !app.endsWith('.app') || /[\x00-\x1f]/.test(app))
    throw Error('Use an absolute .app bundle path.')
  const registration = server(app, access)
  if (flags.list) return list()
  if (flags.print)
    return console.log(JSON.stringify({ mcpServers: { 'smart-backup': registration } }, null, 2))
  if (flags.doctor) return check()
  if (flags.apply && flags['dry-run']) throw Error('Choose either --apply or --dry-run.')
  const interactive = flags.clients === undefined
  if (interactive && (flags.apply || !process.stdin.isTTY))
    throw Error('Specify --clients with a comma-separated list. See --help.')
  const rl = interactive ? createInterface({ input: process.stdin, output: process.stdout }) : null
  try {
    console.log('\nSmart Backup   /   ' + (flags.remove ? 'Disconnect agents' : 'Connect agents') + '\n')
    console.log('Client access level', access)
    if (access === 'full') console.log('Agents can read data, edit plans, approve copies and start jobs.')
    console.log('Providers may receive results. Keep tool approvals enabled.')
    console.log(
      'Choose trusted clients only. Quit them before applying. Skip clients using the plugin.\n',
    )
    if (interactive) list()
    const choice = interactive
      ? await rl.question('\nChoose numbers or IDs separated by commas. Enter to cancel › ')
      : flags.clients
    if (!choice.trim() && interactive) return console.log('Cancelled.')
    const selected = [
      ...new Set(
        choice.split(',').map((x) => {
          const id = x.trim()
          const spec = all.find((s, i) => s.id === id || String(i + 1) === id)
          if (!spec) throw Error('Unknown client. Check --list and select individual IDs.')
          return spec
        }),
      ),
    ]
    let skills = !flags['mcp-only'] && selected.some((s) => s.skills)
    if (skills && interactive)
      skills = !/^no?$/i.test(
        (
          await rl.question(
            (flags.remove ? 'Remove matching' : 'Install') + ' workflow skills where supported? [Y/n] ',
          )
        ).trim(),
      )
    console.log('\nUse the server inside Smart Backup   ' + engine(app) + '  ' + registration.args.join(' '))
    for (const s of selected) {
      console.log('\n' + s.title + '  ·  ' + s.file)
      if (s.note) console.log('  ' + s.note)
      console.log(skills && s.skills ? '  Skills in ' + s.skills : '  MCP only')
    }
    const changes = plan(home, selected, { app, remove: flags.remove, skills })
    console.log('\n' + changes.length + ' file change(s)')
    for (const c of changes)
      console.log(
        '  ' + (c.before === null ? 'Add' : c.after === null ? 'Remove' : 'Edit') + '  ' + c.file,
      )
    if (!changes.length) return console.log('Already in the requested state.')
    if (flags['dry-run'] || (!interactive && !flags.apply))
      return console.log('Preview only. Run with --apply to write these changes.')
    if (
      interactive &&
      !/^yes$/i.test((await rl.question('\nType yes to apply these changes › ')).trim())
    )
      return console.log('Cancelled.')
    if (process.platform !== 'darwin') throw Error('Installation requires macOS.')
    if (process.getuid() === 0) throw Error('Run as your regular user without sudo.')
    if (!flags.remove) await check()
    const backup = apply(home, changes)
    console.log(
      'Saved private copies in ' + backup + '. They may contain credentials. Keep them private.',
    )
    console.log(
      'Restart selected clients. Check that smart-backup is ' +
        (flags.remove ? 'absent' : 'listed once') +
        ' in MCP settings.',
    )
  } finally {
    rl?.close()
  }
}
setup().catch((error) => {
  console.error('Setup stopped. ' + error.message)
  process.exitCode = 1
})
