import { existsSync } from 'node:fs'
import { join, isAbsolute } from 'node:path'

export const name = 'smart-backup'
export const defaultApp = '/Applications/Smart Backup.app'
export const engine = (app) => join(app, 'Contents/Resources/bin/ragfiles')
export function server(app, access = 'full') {
  if (!['observer', 'planner', 'operator', 'full'].includes(access)) throw Error('Invalid --access level.')
  return { command: engine(app), args: access === 'full' ? ['mcp'] : ['mcp', '--access', access] }
}

// Only user-level files. Never register in the invoking project or a shared skills directory.
export function clients(home, env = {}, access) {
  const path = (...parts) => join(home, ...parts)
  const root = (key, fallback) =>
    isAbsolute(env[key] || '') ? env[key] : isAbsolute(fallback) ? fallback : path(fallback)
  const config = root('XDG_CONFIG_HOME', '.config')
  const codex = root('CODEX_HOME', '.codex')
  const claude = root('CLAUDE_CONFIG_DIR', '.claude')
  const hermes = root('HERMES_HOME', '.hermes')
  const copilot = root('COPILOT_HOME', '.copilot')
  const opencode = join(config, 'opencode')
  const claw = root('OPENCLAW_STATE_DIR', '.openclaw')
  const entries = []
  const add = (id, title, file, skills, options = {}) => {
    const format = file.endsWith('.yaml') ? 'yaml' : file.endsWith('.toml') ? 'toml' : 'json'
    entries.push({ id, title, file, skills, format, keys: ['mcpServers'], entry: server, ...options })
  }
  const stdio = (app) => ({ type: 'stdio', ...server(app) })
  add('codex', 'Codex app and CLI', join(codex, 'config.toml'), join(codex, 'skills'), {
    keys: ['mcp_servers'],
  })
  add(
    'claude-code',
    'Claude Code',
    isAbsolute(env.CLAUDE_CONFIG_DIR || '') ? join(claude, '.claude.json') : path('.claude.json'),
    join(claude, 'skills'),
    { entry: stdio },
  )
  add(
    'antigravity',
    'Antigravity App, IDE and CLI',
    path('.gemini/config/mcp_config.json'),
    path('.gemini/config/skills'),
  )
  add('hermes', 'Hermes Agent', join(hermes, 'config.yaml'), join(hermes, 'skills'), {
    keys: ['mcp_servers'],
    note: 'Can expose tools through this profile’s messaging gateways. Restrict allowed senders.',
  })
  add('cursor', 'Cursor', path('.cursor/mcp.json'), path('.cursor/skills'))
  add(
    'claude-desktop',
    'Claude Desktop',
    path('Library/Application Support/Claude/claude_desktop_config.json'),
  )
  add('gemini', 'Gemini CLI', path('.gemini/settings.json'), path('.gemini/skills'), {
    note: 'Antigravity may discover these skill instructions too.',
  })
  add(
    'copilot',
    'GitHub Copilot CLI and native VS Code Copilot',
    join(copilot, 'mcp-config.json'),
    join(copilot, 'skills'),
    { entry: stdio },
  )
  add(
    'vscode',
    'VS Code editor-managed MCP',
    path('Library/Application Support/Code/User/mcp.json'),
    null,
    {
      keys: ['servers'],
      entry: stdio,
      note: 'Use the editor-managed Local harness only. Avoid duplicate Copilot registration.',
    },
  )
  add('kiro', 'Kiro', path('.kiro/settings/mcp.json'), path('.kiro/skills'))
  add(
    'cline',
    'Cline CLI',
    root('CLINE_MCP_SETTINGS_PATH', '.cline/data/settings/cline_mcp_settings.json'),
    path('.cline/skills'),
  )
  add('qwen', 'Qwen Code', path('.qwen/settings.json'), path('.qwen/skills'))
  add('pi', 'Pi', path('.pi/agent/mcp.json'), path('.pi/agent/skills'))
  add(
    'devin',
    'Devin Local and CLI',
    join(config, 'devin/mcp_config.json'),
    join(config, 'devin/skills'),
  )
  add('zed', 'Zed', join(config, 'zed/settings.json'), null, {
    keys: ['context_servers'],
    entry: (app) => ({ ...server(app), env: {} }),
  })
  add('goose', 'Goose', join(config, 'goose/config.yaml'), null, {
    keys: ['extensions'],
    entry: (app) => ({
      name,
      type: 'stdio',
      cmd: engine(app),
      args: ['mcp'],
      enabled: true,
      envs: {},
      timeout: 300,
    }),
  })
  add(
    'openclaw',
    'OpenClaw',
    root('OPENCLAW_CONFIG_PATH', join(claw, 'openclaw.json')),
    join(claw, 'skills'),
    {
      keys: ['mcp', 'servers'],
      note: 'For local gateways only. Restrict allowed senders. Use manual setup for extended JSON5 syntax.',
    },
  )
  const json = join(opencode, 'opencode.json')
  const jsonc = json + 'c'
  add('opencode', 'OpenCode V2', existsSync(jsonc) ? jsonc : json, join(opencode, 'skills'), {
    keys: ['mcp', 'servers'],
    entry: (app) => ({ type: 'local', command: [engine(app), 'mcp'] }),
    conflict:
      existsSync(json) && existsSync(jsonc)
        ? 'Choose one active OpenCode settings file manually.'
        : undefined,
  })
  add('lmstudio', 'LM Studio', path('.lmstudio/mcp.json'))
  add('augment', 'Augment CLI', path('.augment/settings.json'), path('.augment/skills'))
  add('amp', 'Amp', join(config, 'amp/settings.json'), null, { keys: ['amp.mcpServers'] })
  add('air', 'JetBrains Air', path('.jetbrains/mcp/mcp.json'))
  add('crush', 'Crush', join(config, 'crush/crush.json'), join(config, 'crush/skills'), {
    keys: ['mcp'],
    entry: stdio,
    conflict: existsSync(join(config, 'crush/crushrc')) ? 'Check active crushrc manually.' : undefined,
  })
  add('windsurf', 'Windsurf (legacy)', path('.codeium/windsurf/mcp_config.json'))
  return entries.map((spec) => ({
    ...spec,
    explicitAccess: access !== undefined,
    entry(app, level = access) {
      const value = spec.entry(app)
      const { args } = server(app, level)
      if (Array.isArray(value.command)) value.command = [engine(app), ...args]
      else value.args = args
      return value
    },
  }))
}
