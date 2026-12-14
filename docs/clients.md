# Connect Smart Backup to your agent

Use the [guided setup](../README.md) for clients offered by the installer. This guide also covers manual configuration and Python integrations. The examples assume Smart Backup is installed in Applications on the **same Mac that runs the agent**.

- **MCP** gives an agent access to tools. With local standard input/output (stdio), the client launches the app’s bundled executable. Keep Smart Backup open to let the agent review the wizard. The [interaction guide](tools.md#follow-the-app-window) explains saved, live and pinned sessions.
- **Skills** give an agent instructions for using those tools. Copy each desired folder from [the skill collection](../plugins/smart-backup/skills/) directly into the client's skills directory. Preserve the folder name, `SKILL.md` and any supporting files. Review the contents first. Shared directories such as `~/.agents/skills/` can affect several clients.
- **Plugins** can bundle both parts. If you install a plugin that registers the server, skip the manual registration in that client.

Local stdio does not provide a URL. A remote-only connector, cloud worker, container or SSH host cannot launch a program on your Mac using this path. Choose a local session. Keep approvals enabled. Tool results can reach the model provider, chat history and logs even when the server runs locally. Avoid sharing private paths, file content or credentials.

### Find your client

| Category | Setup instructions |
| --- | --- |
| Common JSON | [Cursor, Kiro, Cline, Qwen Code, Pi, Devin Local and Continue](#common-json-configuration) |
| Coding assistants | [Codex and Claude Code](#codex-and-claude-code) · [Antigravity](#google-antigravity) · [Gemini CLI](#gemini-cli) · [Copilot](#vs-code-with-github-copilot-and-copilot-cli) · [OpenCode](#opencode-v2) · [Zed](#zed) · [JetBrains](#jetbrains-ai-assistant-and-air) · [Xcode](#xcode) · [Amazon Q](#amazon-q-developer-in-the-ide) · [TRAE](#trae-ide-and-trae-agent) · [Augment and Windsurf](#augment-code-and-legacy-windsurf) · [Amp](#amp) · [Crush](#crush) |
| Assistants and local models | [Claude Desktop](#claude-desktop) · [Hermes](#hermes-agent) · [OpenClaw](#openclaw) · [Goose](#goose) · [LM Studio, Jan, Cherry Studio and Chatbox](#desktop-apps-for-local-models) |
| Other integrations | [ChatGPT and web clients](#chatgpt-and-browser-based-clients) · [Python agent frameworks](#building-your-own-local-agent) · [Verification and removal](#verify-update-or-remove) |

## Common JSON configuration

First confirm the executable exists. This check does not launch it.

```sh
test -x "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles" && echo "Executable found"
```

If there is no output, check your installation and adjust the absolute path if needed. Use the following JSON for a **new** file in the clients below. For an existing file, save a private backup and merge only the `smart-backup` entry into `mcpServers`. Preserve unrelated settings and comments. Check for a conflicting entry before making changes.

```json
{
  "mcpServers": {
    "smart-backup": {
      "command": "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles",
      "args": ["mcp"]
    }
  }
}
```

Keep the executable path as one string. Shell quotes and backslash escapes for spaces do not belong inside that string.

| Client and use case | Where to merge the JSON | Optional skills |
| --- | --- | --- |
| [Cursor](https://cursor.com/guides/coding-agent-mcp) for editor and CLI work | `~/.cursor/mcp.json` or project `.cursor/mcp.json` | [`~/.cursor/skills/`](https://cursor.com/docs/skills) |
| [Kiro](https://kiro.dev/docs/mcp/configuration/) for specification-driven development | `~/.kiro/settings/mcp.json` or project `.kiro/settings/mcp.json` | [`~/.kiro/skills/`](https://kiro.dev/docs/cli/skills/) |
| [Cline](https://docs.cline.bot/mcp/configuring-mcp-servers) for supervised coding | CLI defaults to `~/.cline/data/settings/cline_mcp_settings.json` unless `CLINE_MCP_SETTINGS_PATH` is set. In the extension, open its MCP settings instead. | [`~/.cline/skills/`](https://github.com/cline/cline/blob/main/apps/vscode/src/core/storage/skill-directories.ts) |
| [Qwen Code](https://qwenlm.github.io/qwen-code-docs/en/users/features/mcp/) for terminal coding | `~/.qwen/settings.json` or project `.qwen/settings.json` | [`~/.qwen/skills/`](https://github.com/QwenLM/qwen-code/blob/main/docs/users/features/skills.md) |
| [Pi](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/mcp.md) for an extensible terminal agent | `~/.pi/agent/mcp.json` or trusted project `.pi/mcp.json` | [`~/.pi/agent/skills/`](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md) |
| [Devin Local 3.6+ and Devin CLI v3000.3+](https://docs.devin.ai/cli/extensibility/mcp/configuration) for local development | `~/.config/devin/mcp_config.json` or private project `.devin/mcp_config.local.json` | [`~/.config/devin/skills/`](https://docs.devin.ai/desktop/devin-local/customizations) |
| [Continue](https://docs.continue.dev/customize/deep-dives/mcp) for workspace-specific editor tools | Save the complete JSON as `.continue/mcpServers/smart-backup.json` in the project | This recipe installs MCP only. |

Choose a single scope. Project files can be committed accidentally and may run commands for other contributors. Prefer personal settings for a machine-specific executable.

## Codex and Claude Code

Use the [native plugins](../README.md#native-plugins) or run the installer with `--clients codex,claude-code` for MCP and personal skills. [Codex](https://developers.openai.com/codex/mcp/) shares a local configuration between the CLI and app. [Claude Code](https://code.claude.com/docs/en/mcp) supports a user registration across projects. For MCP alone, choose the relevant command below.

```sh
codex mcp add smart-backup -- "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles" mcp
codex mcp get smart-backup
```

```sh
claude mcp add --transport stdio --scope user smart-backup -- "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles" mcp
claude mcp get smart-backup
```

Remove CLI registrations with `codex mcp remove smart-backup` or `claude mcp remove --scope user smart-backup`. To remove a plugin, use the plugin manager. Use the same profile for setup and removal.

## Google Antigravity

**Plugin option.** From the root of a reviewed [SmartBackup-MCP checkout](https://github.com/gambadio/SmartBackup-MCP), use the local plugin directory. Inspect its included servers and skills before enabling it.

```sh
agy plugin install ./plugins/smart-backup
agy plugin list
```

Google documents [local plugin installation and removal](https://antigravity.google/docs/plugins/). For a manual folder install, place the complete plugin in `~/.gemini/config/plugins/smart-backup/` or the project's `.agents/plugins/smart-backup/`. Keep the hidden manifest directory. For a CLI-managed install, remove it with `agy plugin uninstall smart-backup`.

**Manual option.** Google documents [the shared MCP format](https://antigravity.google/docs/mcp/) for App, CLI and IDE. Use the common JSON above in `~/.gemini/config/mcp_config.json`. In the App, open **Customizations → Installed → MCP Servers → Copy Config File Path** to confirm the active location. CLI and IDE also support project `.agents/mcp_config.json`. For CLI builds with `agy mcp` (including [1.5.30](https://github.com/google-antigravity/antigravity-cli/releases)), you can register the server at user level from the terminal.

```sh
agy mcp add --type stdio smart-backup "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles" mcp
agy mcp list
```

Open `/mcp` to check the connection. Use `agy mcp remove smart-backup` for a manually registered server. For standalone [skills](https://antigravity.google/docs/skills/), use `~/.gemini/config/skills/` or project `.agents/skills/`. Run `/skills reload` in the CLI or start a new session.

## Gemini CLI

Google [changed individual account access in June 2026](https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/). If you're moving to Antigravity, use the preceding section. For an existing supported Gemini CLI setup, merge the common JSON into `~/.gemini/settings.json` or project `.gemini/settings.json`. Run `gemini mcp list` and check `/mcp` in a session. See Google's [MCP guide](https://geminicli.com/docs/tools/mcp-server/) and [skill discovery rules](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/using-agent-skills.md). Personal skills go in `~/.gemini/skills/`, which Antigravity CLI may also scan.

## VS Code with GitHub Copilot and Copilot CLI

For the [native Copilot configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration), use `~/.copilot/mcp-config.json` or `$COPILOT_HOME/mcp-config.json` if set. In VS Code choose the Copilot harness and **Chat: Open Customizations → MCP Servers → Add Server → Global → Copilot Global**. Alternatively merge the following JSON directly. Copilot also supports a workspace-root `.mcp.json`.

```json
{
  "mcpServers": {
    "smart-backup": {
      "type": "stdio",
      "command": "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles",
      "args": ["mcp"]
    }
  }
}
```

For the older editor-managed Local harness only, `.vscode/mcp.json` uses the same entry under **`servers`** in place of `mcpServers`. Avoid duplicating an existing forwarded entry. [Copilot skills](https://code.visualstudio.com/docs/agents/reference/agent-skills-reference) go in `~/.copilot/skills/` or project `.github/skills/`.

## Claude Desktop

Use **Settings → Developer → Edit Config** and merge the common JSON into `~/Library/Application Support/Claude/claude_desktop_config.json`. Fully quit and reopen Claude Desktop. Check the available tools in a new local conversation. The [MCP desktop guide](https://modelcontextprotocol.io/docs/develop/connect-local-servers) covers this file. [Claude's custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) originate in Anthropic's cloud and require a remote endpoint.

For an optional [custom skill](https://support.claude.com/en/articles/12512180-use-skills-in-claude), ZIP one skill folder with its `SKILL.md` inside. Choose **Plugins → Add → Upload plugin**, or **Customize → Skills → Create skill → Upload a skill** on older layouts. This uploads files to Claude. Include only the reviewed skill files. Organization policy and code execution settings can restrict this feature.

## Hermes Agent

Hermes can use the same tools across chat and gateway sessions. Choose the intended profile first and restrict who can invoke tools in connected channels. The [Hermes MCP guide](https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp) provides an interactive registration that connects and lets you select tools. Keep `--args` last.

```sh
hermes mcp add smart-backup --command "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles" --args mcp
hermes mcp test smart-backup
```

For manual setup merge this YAML into the active profile's `config.yaml` (default `~/.hermes/config.yaml`). Use only one registration method.

```yaml
mcp_servers:
  smart-backup:
    command: "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles"
    args: ["mcp"]
```

Run `/reload mcp` or start a fresh session. Put optional [skills](https://hermes-agent.nousresearch.com/docs/user-guide/features/skills) in the same profile's `skills/` directory (default `~/.hermes/skills/`).

## Additional configuration formats

### OpenCode V2

For a terminal development agent, merge this into the active [OpenCode configuration](https://opencode.ai/docs/config/) at `~/.config/opencode/opencode.json` or its `.jsonc` equivalent. [V2](https://opencode.ai/docs/mcp-servers/) nests entries under `mcp.servers` and starts them by default. Check the version before editing a V1 configuration. [Personal skills](https://opencode.ai/docs/skills/) live in `~/.config/opencode/skills/`.

```json
{
  "mcp": {
    "servers": {
      "smart-backup": {
        "type": "local",
        "command": ["/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles", "mcp"]
      }
    }
  }
}
```

If the installer detects an [OpenCode V1 configuration](https://opencode.ai/docs/migrate-v1), keep its existing layout. Merge the following into the V1 file only.

```json
{
  "mcp": {
    "smart-backup": {
      "type": "local",
      "command": ["/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles", "mcp"],
      "enabled": true
    }
  }
}
```

### OpenClaw

For a personal assistant with messaging integrations, confirm the gateway runs on this Mac and limit which senders and agents can use sensitive tools. Merge into [`~/.openclaw/openclaw.json`](https://docs.openclaw.ai/tools/skills-config). [OpenClaw MCP](https://docs.openclaw.ai/tools/mcp) separates the executable and arguments. [Shared skills](https://docs.openclaw.ai/tools/skills) go in `~/.openclaw/skills/`.

```json
{
  "mcp": {
    "servers": {
      "smart-backup": {
        "command": "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles",
        "args": ["mcp"]
      }
    }
  }
}
```

### Zed

For Zed's built-in editor agent, use [Settings → AI → MCP Servers](https://zed.dev/docs/ai/mcp) or merge the following into [`~/.config/zed/settings.json`](https://zed.dev/faq). External agents may use their own settings. [Skills](https://zed.dev/docs/ai/skills) can be shared via `~/.agents/skills/`.

```json
{
  "context_servers": {
    "smart-backup": {
      "command": "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles",
      "args": ["mcp"],
      "env": {}
    }
  }
}
```

### Goose

Goose treats local MCP tools as [extensions](https://goose-docs.ai/docs/getting-started/using-extensions/). Merge this YAML into `~/.config/goose/config.yaml` on macOS. [Skills](https://github.com/aaif-goose/goose/blob/main/documentation/docs/guides/context-engineering/using-skills.md) can be shared via `~/.agents/skills/`.

```yaml
extensions:
  smart-backup:
    name: smart-backup
    type: stdio
    cmd: "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles"
    args: ["mcp"]
    enabled: true
    envs: {}
    timeout: 300
```

## Desktop apps for local models

Use a model that supports tool calls. If the client asks for separate fields, set **Name** to `smart-backup`, **Transport** to `stdio`, **Command** to `/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles` and **Arguments** to the single value `mcp`. Leave environment variables empty. A desktop app may still use a hosted model. Check the selected provider before sending results.

| App | How to connect | What to check |
| --- | --- | --- |
| [LM Studio](https://lmstudio.ai/docs/app/mcp) | Open **Program → Install → Edit mcp.json**. Merge the [common JSON](#common-json-configuration) into [`~/.lmstudio/mcp.json`](https://lmstudio.ai/blog/lmstudio-v0.3.17). | Saving reloads servers. Check the tool list and keep call confirmations on. |
| [Jan Desktop](https://docs.jan.ai/desktop/integrations/mcp-servers) | Open **Settings → MCP Servers → Add MCP Server**. Use the fields above, save and enable the server. | The [Jan CLI](https://docs.jan.ai/agent/cli) shares the same store. Pick one setup method. |
| [Cherry Studio](https://github.com/CherryHQ/cherry-studio-docs/blob/main/i18n/english/advanced-basic/mcp/config.md) | Choose **Settings → MCP Server → Add Server**, use the fields above and save. | Select the server for the intended conversation. |
| [Chatbox Desktop](https://chatboxai.app/en/guide/work-mode/configuration) | Open **Settings → MCP**, add a **Local (stdio)** server and use the fields above. | Enable the server in the Work Mode MCP panel. Local processes require the desktop version. |

If you use Jan's CLI, the equivalent registration and inspection commands are below. The active server can connect in the next session. Use `jan cli mcp remove smart-backup` to remove it.

```sh
jan cli mcp add smart-backup --command "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles" --arg mcp --active
jan cli mcp list
```

## IDEs and coding assistants

### JetBrains AI Assistant and Air

In [JetBrains AI Assistant](https://www.jetbrains.com/help/ai-assistant/mcp.html), open **Settings → Tools → AI Assistant → Model Context Protocol (MCP) → Add**. Choose stdio, paste the [common JSON](#common-json-configuration) and select the scope. The separate **MCP Server** settings expose IDE operations to outside clients. Turning that feature on does not register Smart Backup.

For the [Air agent in JetBrains IDEs](https://www.jetbrains.com/help/air/air-in-ides-extend-agent-capabilities.html), merge the common JSON into `~/.jetbrains/mcp/mcp.json`. Check **AI → Air → MCP Servers**. Project skills go under `.agents/skills/`.

### Xcode

[Apple's agent customization guide](https://developer.apple.com/documentation/xcode/extending-and-customizing-agents/) describes **Intelligence → Agents → Plug-ins → Add Plug-in** on Xcode versions that support plugin imports. Check the preview before installing. Select only the components Xcode recognizes and you intend to use. Compatibility with this repository's plugin formats has not been tested in Xcode.

Xcode keeps agent-specific settings under `~/Library/Developer/Xcode/CodingAssistant/`, with separate `ClaudeAgentConfig/`, `codex/` and `gemini/` subdirectories. Use the selected agent's own format within its Xcode configuration. A registration in a standalone CLI may have no effect there. Apple's [`xcrun mcpbridge`](https://developer.apple.com/documentation/xcode/giving-external-agents-access-to-xcode) lets external agents use Xcode tools. It cannot register the Smart Backup executable as an Xcode tool.

### Amazon Q Developer in the IDE

Open the [Amazon Q tools panel](https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/mcp-ide.html), add a server with **+**, select global or local scope and enter the [stdio fields](#desktop-apps-for-local-models). Review permissions as soon as Q connects. The IDE saves global entries in `~/.aws/amazonq/default.json` and local entries in `.amazonq/default.json`. Its older `mcp.json` locations depend on `useLegacyMcpJson`. Use the GUI to avoid adding a second definition.

### TRAE IDE and TRAE Agent

In [TRAE IDE](https://docs.trae.ai/ide/add-mcp-servers), use **Settings → MCP** and the raw JSON editor for the [common JSON](#common-json-configuration). For [project-specific configuration](https://docs.trae.cn/ide_add-mcp-servers), enable project MCP in those settings and merge the JSON into `.trae/mcp.json` in the trusted project.

The separate [ByteDance TRAE Agent](https://github.com/bytedance/trae-agent#configuration) uses YAML. Merge the same `mcp_servers` block shown for [Hermes](#hermes-agent) into its active `trae_config.yaml`. Keep that file private because it can also hold provider credentials.

### Augment Code and legacy Windsurf

- **[Auggie CLI](https://docs.augmentcode.com/cli/integrations)** reads the common JSON from `~/.augment/settings.json`. For a private project override use `.augment/settings.local.json`. Inspect `/mcp` after startup. [Personal skills](https://docs.augmentcode.com/cli/skills) go under `~/.augment/skills/`.
- **Legacy Windsurf Cascade** uses [`~/.codeium/windsurf/mcp_config.json`](https://grafana.com/docs/grafana/latest/ai-tools/mcp/clients/windsurf/) with the common JSON. Confirm that your installed editor opens that file. If it opens [Devin Local settings](https://docs.devin.ai/desktop/devin-local/customizations), follow the Devin entry above and leave the legacy file alone.

### Amp

[Amp](https://ampcode.com/docs/customize/mcp) supports loading MCP tools with a skill or keeping them available throughout a session. For continuous access, merge this into `~/.config/amp/settings.json` or project `.amp/settings.json`. The dot is part of the key. [Local skills](https://ampcode.com/docs/customize/skills) can be shared through `~/.agents/skills/`.

```json
{
  "amp.mcpServers": {
    "smart-backup": {
      "command": "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles",
      "args": ["mcp"]
    }
  }
}
```

### Crush

For [Crush's terminal agent](https://github.com/charmbracelet/crush/blob/main/docs/integrations/01-mcps.md), merge this JSON into `~/.config/crush/crush.json` or `$XDG_CONFIG_HOME/crush/crush.json` if set. [A neighboring `crushrc`](https://github.com/charmbracelet/crush/blob/main/internal/skills/builtin/crush-config/SKILL.md) takes precedence on conflicts. [Crush skills](https://github.com/charmbracelet/crush/blob/main/docs/integrations/03-skills.md) can live in `~/.config/crush/skills/` under the default configuration root.

```json
{
  "mcp": {
    "smart-backup": {
      "type": "stdio",
      "command": "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles",
      "args": ["mcp"]
    }
  }
}
```

## ChatGPT and browser-based clients

[ChatGPT custom MCP connections](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) use remote servers. OpenAI documents Secure MCP Tunnel for supported private services. This local setup does not provision a remote service, tunnel or authentication. A connector asking for a URL cannot take the executable path, a GitHub link or a JSON settings file. Use a local stdio client above for direct access. Do not expose backup tools through an unauthenticated public endpoint.

## Building your own local agent

These Python fragments show where to connect an existing application. Use a compatible SDK version, keep the process on the Mac and select only the tools your workflow needs. The examples stop before any backup operation. They do not automatically load skill files. Review any instructions you add to your application separately.

Define the launch parameters once for whichever example you use.

```python
launch = {
    "command": "/Applications/Smart Backup.app/Contents/Resources/bin/ragfiles",
    "args": ["mcp"],
}
```

**[OpenAI Agents SDK](https://openai.github.io/openai-agents-python/mcp/)** supports assigning tools to a specialist agent during handoffs. Keep the run inside the server context. This discovery example only lists tools.

```python
from agents import Agent
from agents.mcp import MCPServerStdio

async def inspect_agent():
    async with MCPServerStdio(name="smart-backup", params=launch) as server:
        agent = Agent(name="Backup assistant", mcp_servers=[server])
        return [tool.name for tool in await agent.mcp_servers[0].list_tools()]
```

**[LangGraph](https://docs.langchain.com/oss/python/langgraph/overview)** suits workflows that pause for human review and resume from saved state. With the [LangChain MCP adapter](https://docs.langchain.com/oss/python/langchain/mcp/connections), discover the tools, filter them and put approval before the graph node that executes a change.

```python
from langchain.mcp import MCPAdapter

async def discover_tools():
    async with MCPAdapter({"mcpServers": {"smart-backup": launch}}) as adapter:
        return await adapter.list_tools()
```

**[Google ADK](https://adk.dev/tools-custom/mcp-tools/)** supports dividing work among agents. Pass this toolset in the intended agent's `tools` list and use `tool_filter` to narrow access.

```python
from google.adk.tools.mcp_tool import McpToolset
from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams
from mcp import StdioServerParameters

toolset = McpToolset(
    connection_params=StdioConnectionParams(
        server_params=StdioServerParameters(**launch)
    )
)
```

**[Pydantic AI](https://ai.pydantic.dev/mcp/client/)** suits applications that validate structured responses against a typed model. Pass this toolset in the agent's `toolsets` list.

```python
from fastmcp.client.transports import StdioTransport
from pydantic_ai.mcp import MCPToolset

toolset = MCPToolset(StdioTransport(**launch))
```

## Verify, update or remove

1. Reload the client and open its MCP panel in a local session. Check that there is a single connected Smart Backup server. If the entry is missing, check the active profile, configuration format, workspace overrides and trust settings.
2. Ask the client to **list the tools exposed by Smart Backup without calling them**. Inspect the tool list in the client. A saved entry alone does not establish a working connection. For an end-to-end check, review and authorize one read-only `status` call. Confirm the target matches Smart Backup. On modern builds check `interaction.window_connected` and `interaction.wizard_active`. Older builds may retain a previous saved project. Avoid starting a backup, restoring data or changing settings just to test the connection.
3. To update the executable, update the Smart Backup app and restart the MCP client. If the path changed, edit the existing command. Update plugins through their manager or replace only the installed plugin folder from a reviewed release. For a guided installation run the updated installer again with the same clients and skills selected. It recognizes unmodified v1.0.0 skills. Refresh manually copied skills separately and preserve any personal edits.
4. To remove access, disable the server, uninstall its plugin or delete only its configuration entry from the original scope. Remove separately installed skill folders if desired. Check other clients before removing shared skills. Restart the client and confirm the server is gone. Leave the app, backup data and unrelated server entries in place.
