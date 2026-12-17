import { isDeepStrictEqual as same } from 'node:util'
import { parse as parseToml } from 'smol-toml'
import { parseDocument, isMap, visit } from 'yaml'
import jsonc from 'jsonc-parser'
import { name } from './clients.js'

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function jsonDoc(text) {
  const errors = []
  const tree = jsonc.parseTree(text, errors, { allowTrailingComma: true })
  if (tree?.type !== 'object' || errors.length) throw Error('Invalid JSON or unsupported syntax.')
  function validate(node) {
    if (node.type === 'object') {
      const keys = node.children.map((property) => property.children[0].value)
      if (new Set(keys).size !== keys.length) throw Error('Duplicate JSON keys.')
    }
    node.children?.forEach(validate)
  }
  validate(tree)
  return jsonc.getNodeValue(tree)
}

function yamlDoc(text) {
  const doc = parseDocument(text, { prettyErrors: false, strict: true, intAsBigInt: true })
  if (doc.errors.length || doc.warnings.length || (doc.contents && !isMap(doc.contents)))
    throw Error('Invalid or unsupported YAML.')
  visit(doc, {
    Scalar(_, node) {
      if (
        typeof node.value === 'number' &&
        (!Number.isFinite(node.value) || (node.source || '').replace(/\D/g, '').length > 15)
      )
        throw Error('Cannot guarantee a lossless decimal round trip.')
    },
  })
  return doc
}

function decode(format, text) {
  if (format === 'toml') return parseToml(text)
  if (format === 'yaml') return yamlDoc(text).toJS({ maxAliasCount: 0 }) ?? {}
  return jsonDoc(text)
}

function edit(spec, text, keys, value) {
  if (spec.format === 'toml') {
    // A delimited section lets us undo only our block without rewriting user TOML.
    const block =
      '# Smart Backup MCP begin\n[mcp_servers.smart-backup]\ncommand = ' +
      JSON.stringify(spec.entry(spec.app).command) +
      '\nargs = ' + JSON.stringify(spec.entry(spec.app).args) + '\n# Smart Backup MCP end\n'
    if (value) return text + (text && !text.endsWith('\n') ? '\n' : '') + block
    if (!text.includes(block)) throw Error('This TOML section was edited or added manually.')
    return text.replace(block, '')
  }
  if (spec.format === 'yaml') {
    const doc = yamlDoc(text)
    if (value) doc.setIn(keys, value)
    else doc.deleteIn(keys)
    return doc.toString({ lineWidth: 0 })
  }
  // Edit the property only. Preserve comments, whitespace and unrelated numbers.
  const edits = jsonc.modify(text, keys, value, {})
  return jsonc.applyEdits(text, edits)
}

export function updateConfig(spec, before, app, remove = false) {
  if (spec.conflict) throw Error(spec.conflict)
  if (remove && before === null) return before
  const text = before ?? (spec.format === 'json' ? '{}\n' : '')
  let data
  try {
    data = decode(spec.format, text)
  } catch {
    throw Error(
      'Cannot safely parse settings. Check syntax, duplicate keys, aliases or extended formats.',
    )
  }
  if (spec.id === 'opencode' && object(data.mcp) && Object.values(data.mcp).some((x) => x?.type)) {
    throw Error('OpenCode V1 settings detected. Use the manual V1 format.')
  }
  let parent = data
  for (const key of spec.keys) {
    if (!object(parent)) throw Error('Expected an object in the server configuration.')
    if (!Object.hasOwn(parent, key)) {
      if (remove) return before
      parent[key] = {}
    }
    parent = parent[key]
  }
  if (!object(parent)) throw Error('Expected a server map.')
  const value = spec.entry(app)
  let previous
  if (Object.hasOwn(parent, name)) {
    if (!same(normalize(parent[name]), normalize(value))) {
      const match = spec.explicitAccess && !remove &&
        ['observer', 'planner', 'operator', 'full'].find((level) =>
          same(normalize(parent[name]), normalize(spec.entry(app, level))),
        )
      if (!match) throw Error('A different smart-backup entry exists. Review it manually.')
      previous = match
      parent[name] = value
    } else {
      if (!remove) return before
      delete parent[name]
    }
  } else {
    if (remove) return before
    if (
      Object.values(parent).some((item) =>
        [item?.command, item?.cmd]
          .flat()
          .includes(Array.isArray(value.command) ? value.command[0] : value.cmd || value.command),
      )
    ) {
      throw Error('This executable already has a registration under another name.')
    }
    parent[name] = value
  }
  let result
  try {
    const keys = [...spec.keys, name]
    const base = previous && spec.format === 'toml'
      ? edit({ ...spec, app, entry: () => spec.entry(app, previous) }, text, keys, undefined)
      : text
    result = edit({ ...spec, app }, base, keys, remove ? undefined : value)
    const checked = decode(spec.format, result)
    if (
      spec.format === 'toml' &&
      remove &&
      !Object.keys(parent).length &&
      !Object.hasOwn(checked, 'mcp_servers')
    )
      delete data.mcp_servers
    if (!same(normalize(checked), normalize(data))) throw Error()
  } catch {
    throw Error('Unable to preserve existing settings. Use manual setup.')
  }
  return result
}

// Compare plain data regardless of the parser's prototype or YAML integer type.
function normalize(value) {
  if (typeof value === 'bigint') return Number.isSafeInteger(Number(value)) ? Number(value) : value
  if (Array.isArray(value)) return value.map(normalize)
  if (object(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalize(v)]))
  return value
}
