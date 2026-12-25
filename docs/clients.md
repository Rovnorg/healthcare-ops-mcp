# Connect your client

Pick one of two servers. Do not add both: they can offer tools with the same name, and the assistant could not tell them apart.

- **Local** runs this repository on your computer. It has the 14 tools in the [README](../README.md#tools) (or 2 tools when started with `--compact`).
- **Hosted** is `https://rovn.to/api/mcp`. It is a separate deployment, and its version and tool set may differ from this repository.

| Client | Local | Hosted | Where the settings live |
|---|---|---|---|
| [Claude Desktop](#claude-desktop) | [file](../examples/clients/claude-desktop.local.json) | in the app | `claude_desktop_config.json` |
| [Claude Code](#claude-code) | [file](../examples/clients/claude-code.local.json) | [file](../examples/clients/claude-code.hosted.json) | `.mcp.json`, or one command |
| [Cursor](#cursor) | [file](../examples/clients/cursor.local.json) | [file](../examples/clients/cursor.hosted.json) | `~/.cursor/mcp.json` |
| [ChatGPT](#chatgpt) | [only through a tunnel](#chatgpt) | [form values](../examples/clients/chatgpt.md) | in the app |
| [Antigravity](#antigravity) | [file](../examples/clients/antigravity.local.json) | [file](../examples/clients/antigravity.hosted.json) | `~/.gemini/config/mcp_config.json` |
| [VS Code](#vs-code) | [file](../examples/clients/vscode.local.json) | [file](../examples/clients/vscode.hosted.json) | `.vscode/mcp.json` |

If your settings file already has servers in it, add only the `rovn-healthcare-ops` entry next to them.

## Before a local setup

1. Install Node.js 20 or later.
2. Run `git clone https://github.com/Rovnorg/healthcare-ops-mcp.git`. The package is not on npm.
3. Replace `/absolute/path/to` in the examples with the real folder. On Windows write `C:/Users/you/...`, or double each backslash.

If the client reports that it cannot find `node`, put the full path that `which node` prints (`where node` on Windows) in `command`.

## Claude Desktop

**Local.** Open Settings from the Claude menu of the app (on macOS, in the menu bar at the top of the screen). This window is not the account settings page inside the chat window. Choose Developer, then Edit Config. That opens this file:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- Linux: `~/.config/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "rovn-healthcare-ops": {
      "command": "node",
      "args": ["/absolute/path/to/healthcare-ops-mcp/src/server.mjs"]
    }
  }
}
```

Quit the app fully and open it again. Closing the window is not enough.

**Hosted.** Open Customize, then Connectors. Choose Add, then Add custom connector, and enter `https://rovn.to/api/mcp`. The connection comes from Anthropic's cloud, not from your computer.

On Team and Enterprise plans an owner adds it first: Organization settings, Connectors, Add, Custom, Web. Each member then connects to it under their own Customize, Connectors.

Do not put the hosted address in `claude_desktop_config.json`. Other vendors quote Claude's help pages as saying that Claude Desktop does not connect to remote servers set in that file.

## Claude Code

**Local:**

```bash
claude mcp add --transport stdio rovn-healthcare-ops -- node /absolute/path/to/healthcare-ops-mcp/src/server.mjs
```

**Hosted:**

```bash
claude mcp add --transport http rovn-healthcare-ops https://rovn.to/api/mcp
```

Add `--scope project` before the server name to write the entry to `.mcp.json` in the project folder, where your team shares it. Use that for the hosted entry. A local entry holds a path on your computer, so it starts only for teammates who keep this repository at the same path.

Claude Code asks before it uses a server from `.mcp.json`. Run `claude` in the folder and approve it. Until then `claude mcp list` shows it as pending approval.

You can also write the file yourself. Local:

```json
{
  "mcpServers": {
    "rovn-healthcare-ops": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/healthcare-ops-mcp/src/server.mjs"]
    }
  }
}
```

Hosted:

```json
{
  "mcpServers": {
    "rovn-healthcare-ops": {
      "type": "http",
      "url": "https://rovn.to/api/mcp"
    }
  }
}
```

Keep `"type": "http"`. Claude Code skips an entry that has a `url` and no `type`.

## Cursor

Use `~/.cursor/mcp.json` for every project, or `.cursor/mcp.json` inside one project.

**Local:**

```json
{
  "mcpServers": {
    "rovn-healthcare-ops": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/healthcare-ops-mcp/src/server.mjs"]
    }
  }
}
```

**Hosted.** The entry needs only `url`:

```json
{
  "mcpServers": {
    "rovn-healthcare-ops": {
      "url": "https://rovn.to/api/mcp"
    }
  }
}
```

## ChatGPT

ChatGPT cannot start a server on your computer, so use the hosted server. There is no settings file.

1. In ChatGPT on the web, open Plugins.
2. Select the plus button, then Add custom MCP server.
3. Enter a name and the server URL `https://rovn.to/api/mcp`.
4. For Authentication, choose No authentication.
5. Read the risk warning, accept it and select Create as a plugin.
6. Review the tools it found.
7. Find the new plugin in your personal plugins, or in the workspace where you created it, and install it. It does not work in a chat before that.

To use this repository instead, OpenAI documents a [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) that connects ChatGPT to a server on a private machine. We have not tried it.

OpenAI's help center names Business and Enterprise or Edu as the plans that have this. On Business, only admins and owners can create and publish it. On Enterprise and Edu, an admin grants the permission.

Not confirmed: whether other plans have it. One OpenAI page still describes an older route through a developer mode switch, so your menu may differ.

## Antigravity

In the agent panel, open the menu with three dots, then MCP Servers, then Manage MCP Servers, then View raw config. That opens `~/.gemini/config/mcp_config.json`. For one workspace, use `.agents/mcp_config.json` inside it.

**Local:**

```json
{
  "mcpServers": {
    "rovn-healthcare-ops": {
      "command": "node",
      "args": ["/absolute/path/to/healthcare-ops-mcp/src/server.mjs"]
    }
  }
}
```

**Hosted.** The key is `serverUrl`:

```json
{
  "mcpServers": {
    "rovn-healthcare-ops": {
      "serverUrl": "https://rovn.to/api/mcp"
    }
  }
}
```

Give each entry either `command` or `serverUrl`, never both. A Google tutorial shows another location, `~/.gemini/antigravity/mcp_config.json`. If the app opens a different file, edit the one it opens.

## VS Code

Create `.vscode/mcp.json` in the workspace. The top level key is `servers`, not `mcpServers`.

**Local:**

```json
{
  "servers": {
    "rovn-healthcare-ops": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/healthcare-ops-mcp/src/server.mjs"]
    }
  }
}
```

**Hosted:**

```json
{
  "servers": {
    "rovn-healthcare-ops": {
      "type": "http",
      "url": "https://rovn.to/api/mcp"
    }
  }
}
```

VS Code now recommends a different file for new Copilot setups: `.mcp.json` in the workspace root, with `mcpServers` as the top level key. The two [Claude Code](#claude-code) files above have that format, so you can use them as they are.

## Check that it works

**Local.** Ask: "A nurse lives in Georgia and has a multistate license. Can she work in Massachusetts?" The assistant should call `check_nlc_compact_status` and answer that, at the last review, the license did not reach Massachusetts.

**Hosted.** Look at the tool list first, because the tools and answers may differ from this repository. Then ask about a tool you see there.

## Where these settings come from

Client menus and file names change. This table shows what each section relies on.

| Client | Page | How it was read on 2026-12-25 |
|---|---|---|
| Claude Desktop, local | [Connect to local MCP servers](https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers) | Text in a search index |
| Claude Desktop, hosted | [Custom connectors using remote MCP](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) | Text in a search index |
| Claude Code | [Connect Claude Code to tools via MCP](https://code.claude.com/docs/en/mcp) | Live page. Both commands were run with version 2.1.358, and the local server connected. |
| Cursor | [Model Context Protocol](https://cursor.com/docs/mcp) | Text in a search index |
| ChatGPT | [Connecting custom MCP servers in ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt), [Add custom MCP server](https://developers.openai.com/api/docs/guides/custom-mcp-server) and [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) | Text in a search index |
| Antigravity | [MCP](https://antigravity.google/docs/mcp/) and a [Google codelab](https://codelabs.developers.google.com/developer-knowledge-mcp-antigravity) | Text in a search index |
| VS Code | [MCP configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) | Text in a search index |

Only Claude Code was tried in the real client. The hosted server was not reachable from the machine where this page was written, so no hosted setup was tried. If a step is wrong for your version, please open an issue.
