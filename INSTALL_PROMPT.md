# Ask your agent to set up Smart Backup

Copy the prompt into a local agent on the Mac with Smart Backup installed. You can specify the client ID from the [setup guide](README.md). Each selected client gains full MCP access.

```text
Set up Smart Backup MCP for this local Mac client only. Read https://github.com/gambadio/SmartBackup-MCP and inspect the v1.0.0 installer. Check that Smart Backup.app is installed and that I have selected this client. If the client is ambiguous, ask which one. Use npx --yes --allow-git=root github:gambadio/SmartBackup-MCP#v1.0.0 --list. Use the same command prefix for all steps, replacing --list with --clients CLIENT_ID --dry-run. Disclose any shared settings. With my authorization for those clients, repeat with --apply. Keep approval prompts enabled and preserve existing configuration. If already installed as a plugin, avoid duplicate registration. Run --doctor to verify tool discovery only, tell me how to reload the client and report any remaining steps. Do not read my backup, change a plan, start a job, install in other clients, request credentials, or use sudo.
```
