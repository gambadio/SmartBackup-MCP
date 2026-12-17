<img src="plugins/smart-backup/assets/icon.png" alt="Smart Backup" width="84" />

# Smart Backup MCP

Ask your AI agent to review the selections you see in Smart Backup, suggest what you might be missing and adjust the choices you approve. You can also work with saved plans, run checks, copy files, capture app settings and AI data, and rescan for changes.

Smart Backup already contains the MCP server. This installer connects selected clients to that server and optionally adds workflow skills. The app owns your backup data, rules, previews and jobs. The installer never downloads Smart Backup or sets up a second backup engine.

**Start here** · [Copy an installation prompt](INSTALL_PROMPT.md) · [Find your client](docs/clients.md) · [Explore the 52 tools](docs/tools.md) · [Install as a native plugin](#native-plugins)

## Work with the open app

After [setup](#choose-which-agents-get-access), open the Smart Backup wizard and try these two requests in sequence.

> Review my current selections. Flag gaps in my files, app settings and AI data. Explain the trade-offs and make no changes.

> If Documents is available, add it to the draft. Preserve my other selections. Check the result and stop before copying.

On a compatible build the agent reads the live draft, including pending editor choices. The app checks each edit against the version you reviewed. You can still use Done or Cancel inside an editor. Changing a draft leaves the saved project untouched. Protection, destination and Start Backup stay in the wizard.

For a saved backup, ask the agent to identify the active project first. After a project switch the agent must check again and renew any review before making changes. See [how project and draft selection works](docs/tools.md#follow-the-app-window).

## Choose which agents get access

Run this in Terminal on the Mac with Smart Backup installed.

```sh
npx --yes --allow-git=root github:gambadio/SmartBackup-MCP#v1.1.0
```

You need a current Node.js LTS with npm (Node 22.12 or newer) and Git. The [Git permission](https://docs.npmjs.com/cli/v12/using-npm/config/#allow-git) applies to this command only. It allows the requested GitHub package without changing your global npm settings. If your organization restricts Git packages, use a reviewed checkout and follow its policies. This [npm command](https://docs.npmjs.com/cli/v11/commands/npx/) runs the tagged GitHub package. You can also use the [native plugin](#native-plugins) in a supported client.

1. Quit the clients you want to configure. Read the [installer source](bin/cli.js) before running it. The npm `--yes` flag allows fetching the package. The installer still prompts before it writes settings.
2. Pick individual names or numbers, for example `codex,hermes,cursor`. A star indicates an existing settings file. A plus indicates skill installation is available. You can decline the skills.
3. Check the exact paths and any shared profiles. Type **yes** to apply or press Return to cancel. The installer checks the local server identity and lists its tools before writing. It never starts a backup.
4. Restart those clients and inspect their MCP lists. Try **“List the Smart Backup tools without calling them.”** For a real review, open the intended project and ask **“Check what my plan misses. Make no changes.”**

### Choose the permissions for a client

With this checkout and a compatible Smart Backup build, run `node bin/cli.js --clients codex --access observer --dry-run`. Review the profile, then replace `--dry-run` with `--apply`. Repeat for different clients as needed. Use the same level for `--doctor` or removal. An explicit level can replace the exact installer-generated registration for the same app. Other settings and edited registrations stay protected.

| Level | Tools |
| --- | --- |
| `observer` | Inspect status, saved and draft selections, coverage, jobs and problems |
| `planner` | Also scan and edit plan or draft selections |
| `operator` | Also approve and run backups, capture apps and AI data, verify, update and index |
| `full` | All tools including setup, project switching, search and cloud answers |

Smart Backup enforces the selected level on the MCP connection, including direct calls to tools outside the advertised list. Check `status.interaction.access` after restarting. These limits do not constrain other capabilities the client may have, such as shell access. Even Observer can see private paths. Operator can authorize copying and spending.

**The published v1.1.0 installer, native plugin manifests and registrations without an access option use full access.** A full-access client can read private paths and unsaved selections, return results to a model, change rules, approve a copy and launch jobs. Keep tool approvals on. Confirmation parameters record what the agent asserts. They cannot prove that a person authorized the action. Consider who can message Hermes or OpenClaw and which clients share a profile. A cloud model may receive tool results even though the server runs locally. Never put passwords or API keys in chat.

### Supported setup profiles

| Choose by ID | What the installer configures |
| --- | --- |
| `codex`, `claude-code`, `antigravity`, `cursor`, `hermes` | Local MCP and optional workflow skills |
| `gemini`, `copilot`, `kiro`, `cline`, `qwen`, `pi`, `devin`, `openclaw`, `opencode`, `augment`, `crush` | Same, for the supported profiles described in the [client guide](docs/clients.md) |
| `claude-desktop`, `vscode`, `zed`, `goose`, `lmstudio`, `amp`, `air`, `windsurf` | Local MCP only. Add skills manually where supported. |

Use `copilot` for the native shared Copilot setup and `vscode` for the older editor-managed profile. Pick one for each environment. `cline` targets Cline CLI, `opencode` targets V2 and `windsurf` targets the legacy layout. Only choose clients you use. Some clients also discover other tools’ skill directories. The installer avoids writing to the shared `~/.agents/skills` directory.

[Manual instructions](docs/clients.md) cover other clients, including Jan, Chatbox, Cherry Studio, Continue, Xcode, JetBrains AI Assistant, Amazon Q and TRAE. The guide includes approaches for [OpenAI Agents SDK, LangGraph, Google ADK and Pydantic AI](docs/clients.md#building-your-own-local-agent). For any other **local stdio** client, use `--print`. Remote-only connectors cannot launch the Mac executable.

### Preview, install or remove

```sh
npx --yes --allow-git=root github:gambadio/SmartBackup-MCP#v1.1.0 --list
npx --yes --allow-git=root github:gambadio/SmartBackup-MCP#v1.1.0 --clients codex,cursor --dry-run
npx --yes --allow-git=root github:gambadio/SmartBackup-MCP#v1.1.0 --clients codex,cursor --apply
npx --yes --allow-git=root github:gambadio/SmartBackup-MCP#v1.1.0 --doctor
npx --yes --allow-git=root github:gambadio/SmartBackup-MCP#v1.1.0 --clients cursor --remove --apply
```

- Providing `--clients` defaults to preview. Use `--mcp-only` to leave skills alone. Use `--app "/absolute/path/Smart Backup.app"` for a trusted nonstandard bundle, including on removal. Keep the bundle in place.
- `--doctor` runs just the MCP handshake and tool discovery in a temporary state directory. It cannot verify a live app window or client permissions. Use `status` in the chosen client to confirm which project or wizard is active. Managed client policies and tool limits still apply.
- Existing settings are merged. Matching entries are left alone. To upgrade a guided installation, rerun setup for the same clients with skills enabled. The preview shows which unchanged v1.0.0 skills will be replaced. Different entries, edited skills, links, ambiguous settings and unsupported formats stop the plan. Review conflicts manually. On removal the installer deletes matching entries and unchanged skill files, including identical manually installed copies. Empty configuration files or sections may remain.
- The installer stores private originals and a file map under `~/.local/state/smart-backup-mcp/before-*`. They may contain unrelated client credentials. Keep them private. For recovery quit the client, compare its current file with the numbered copy listed in `files.json`, and restore only the intended changes. A null copy marks a newly created file. Delete backups securely when no longer needed.
- To run a reviewed checkout, use `npm ci --ignore-scripts`, then `npm start`. Run fixture tests with `npm test`.

## Native plugins

As an alternative to the guided installer, install the bundled MCP registration and all five skills using a client’s plugin system. Choose one registration method per client. These manifests use the standard Applications path.

**Codex** supports a [Git marketplace](https://developers.openai.com/plugins/build/plugins). Install only the named plugin.

```sh
codex plugin marketplace add gambadio/SmartBackup-MCP@v1.1.0
codex plugin add smart-backup@smart-backup-tools
codex plugin list --marketplace smart-backup-tools
```

**Claude Code** supports [plugin marketplaces](https://code.claude.com/docs/en/plugin-marketplaces) and [bundled MCP servers](https://code.claude.com/docs/en/plugins-reference).

```sh
claude plugin marketplace add gambadio/SmartBackup-MCP
claude plugin install smart-backup@smart-backup-tools
claude plugin list
```

**Antigravity** supports [local plugin installation](https://antigravity.google/docs/plugins/). From a checkout of this repository run `agy plugin install ./plugins/smart-backup`. See [the full instructions](docs/clients.md#google-antigravity).

To disconnect a plugin, use `codex plugin remove smart-backup@smart-backup-tools`, `claude plugin uninstall smart-backup@smart-backup-tools` or `agy plugin uninstall smart-backup`, then restart the client. Avoid leaving a second manual entry active.

## What to ask

| [Skill](plugins/smart-backup/skills/) | Example prompt |
| --- | --- |
| Plan | “Use Smart Selection to propose a backup. Show large items and cloud-only files. Wait before saving.” |
| Capture | “Review my app settings, Homebrew packages and AI tools. Leave chat history out and flag anything sensitive.” |
| Run | “Check the destination and show me the file plan. Wait for my approval before copying. Leave indexing off.” |
| Update | “Rescan the current backup and summarize changed files and download sizes. Stop before updating.” |
| Search | “Find receipts by filename in the existing local index. Don’t open them or use a cloud model.” |

| App capabilities | How to work with them |
| --- | --- |
| 52 tools including `show_draft` and `adjust_draft` | Check `status` for live window access. Review and adjust offered wizard selections while it is open. |
| 50 tools | Review saved projects, use Smart Selection, capture apps, verify and update files. Check the selected project after switching windows. |
| 35 tools | Use the original saved plan, file copy, AI data, indexing and search workflows. |

The app determines the available tools. Client policies can hide some tools. Check the [tool guide](docs/tools.md) and the actual list in your client. If the draft tools are missing, work in the wizard directly. Updating installer files alone cannot add them.

## Verification scope

The installer has automated macOS fixture coverage across all 24 profiles, including repeated installs, removal, conflicts and rollback. Native plugin installations were checked in temporary Codex, Claude Code and Antigravity profiles. Other profiles were checked against documented configurations and fixtures. Individual client versions, login policies and permission prompts vary. The expanded server was tested on a disposable disk image with synthetic files, a reviewed single-file update and hash verification.
