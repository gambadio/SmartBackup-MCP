# Smart Backup

Connect a local assistant to the Smart Backup app on this Mac. This plugin contains one stdio MCP registration and five workflow skills. It requires the app at `/Applications/Smart Backup.app`. Launch a fresh local client session after installation.

Start with “List the available Smart Backup tools without calling them.” On a compatible app, open the wizard and ask “Check which draft is open, review my current choices and suggest improvements. Change nothing.” After switching projects, check the target again. Older builds can work with saved plans but cannot see unsaved choices. See [how to review a draft](https://github.com/gambadio/SmartBackup-MCP/blob/main/docs/tools.md#review-unsaved-selections).

Connecting grants access to read private data, edit and approve plans and launch jobs. Keep client approvals on. A local process can still return sensitive information to a hosted assistant. Keep passwords in native Mac dialogs. For scope, version differences and removal, see the [full guide](https://github.com/gambadio/SmartBackup-MCP).

In Claude Code versions with direct marketplace installation, use `/plugin install smart-backup --marketplace gambadio/SmartBackup-MCP`.
