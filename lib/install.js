import {
  readFileSync,
  mkdirSync,
  lstatSync,
  writeFileSync,
  readdirSync,
  renameSync,
  unlinkSync,
  mkdtempSync,
  rmdirSync,
  linkSync,
} from 'node:fs'
import { dirname, join, resolve, relative, isAbsolute, sep } from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { updateConfig } from './config.js'

const skillRoot = fileURLToPath(new URL('../plugins/smart-backup/skills/', import.meta.url))
const stat = (file) => lstatSync(file, { throwIfNoEntry: false })
function inspect(home, file) {
  const rel = relative(home, file)
  if (!rel || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel))
    throw Error('Choose a user profile under your home directory.')
  for (let d = dirname(file); d !== home; d = dirname(d)) {
    const current = stat(d)
    if (current && !current.isDirectory()) throw Error('Refusing a symlink or non-directory ancestor.')
  }
  const meta = stat(file)
  if (!meta) return null
  if (
    !meta.isFile() ||
    meta.nlink !== 1 ||
    meta.uid !== process.getuid() ||
    meta.size > 16 * 1024 * 1024
  )
    throw Error('Expected a small, unlinked, user-owned regular file.')
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(file))
}

export function plan(home, specs, { app, remove, skills }) {
  home = resolve(home)
  const changes = new Map()
  const insert = (file, before, after, skill = false) => {
    if (before === after) return
    if (changes.has(file)) throw Error('Two profiles target the same file. Choose one.')
    changes.set(file, { file, before, after, skill })
  }
  for (const spec of specs) {
    try {
      const before = inspect(home, spec.file)
      insert(spec.file, before, updateConfig(spec, before, app, remove))
      if (!spec.skills || !skills) continue
      for (const folder of readdirSync(skillRoot).filter((s) => s.startsWith('smart-backup-'))) {
        const file = join(spec.skills, folder, 'SKILL.md')
        const saved = inspect(home, file)
        const skill = readFileSync(join(skillRoot, folder, 'SKILL.md'), 'utf8')
        if (saved !== null && saved !== skill)
          throw Error('Existing skill differs. Keep it with --mcp-only or reconcile manually.')
        if (!remove && saved === null && stat(dirname(file)) && readdirSync(dirname(file)).length)
          throw Error('A nonempty skill folder already exists.')
        insert(file, saved, remove ? null : skill, true)
      }
    } catch (error) {
      throw Error(spec.title + ' — ' + error.message)
    }
  }
  return [...changes.values()]
}

function replace(home, file, before, after) {
  if (inspect(home, file) !== before)
    throw Error('A file changed during setup. Close the client and retry.')
  if (after === null) {
    unlinkSync(file)
    return
  }
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const tmp = join(dirname(file), '.smart-backup-' + randomUUID())
  writeFileSync(tmp, after, { mode: 0o600, flag: 'wx', flush: true })
  try {
    if (inspect(home, file) !== before) throw Error('Settings changed during setup.')
    if (before === null) linkSync(tmp, file)
    else renameSync(tmp, file)
  } finally {
    if (stat(tmp)) unlinkSync(tmp)
  }
}

export function apply(home, changes) {
  home = resolve(home)
  if (!changes.length) return
  const root = join(home, '.local/state/smart-backup-mcp')
  inspect(home, join(root, 'check'))
  mkdirSync(root, { recursive: true, mode: 0o700 })
  const archive = mkdtempSync(join(root, 'before-'))
  const files = changes.map(({ file, before }, i) => {
    if (inspect(home, file) !== before) throw Error('Settings changed during setup. Review again.')
    const copy = before === null ? null : String(i) + '.bak'
    if (copy) writeFileSync(join(archive, copy), before, { mode: 0o600, flag: 'wx', flush: true })
    return { file, copy }
  })
  writeFileSync(join(archive, 'files.json'), JSON.stringify(files, null, 2), {
    mode: 0o600,
    flag: 'wx',
    flush: true,
  })
  const done = []
  try {
    for (const change of changes) {
      replace(home, change.file, change.before, change.after)
      done.push(change)
    }
  } catch {
    let failed = false
    for (const { file, before, after } of done.reverse()) {
      try {
        replace(home, file, after, before)
      } catch {
        failed = true
      }
    }
    throw Error(
      (failed ? 'Rollback incomplete. Check each file.' : 'Stopped and rolled back file edits.') +
        ' Private copies in ' +
        archive,
    )
  }
  for (const { skill, file, after } of changes)
    if (skill && after === null) {
      try {
        rmdirSync(dirname(file))
      } catch {
        /* Keep other files in the folder. */
      }
    }
  return archive
}
