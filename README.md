# google-suite-mcp

The all-in-one MCP connector for your **personal Google account** — Drive, Docs, Sheets, Slides, Gmail, and Calendar in a single zero-dependency npm package. No CLI tools required. Works with Claude Code, Cursor, and any MCP-compatible client.

Built by [Sandeep Goyal](https://sandeepgoyal.org).

---

## Why this is different

Most Google MCP connectors are built for one service at a time, require external CLI tools, or are locked to enterprise Workspace accounts. This one is different:

| | google-suite-mcp | @modelcontextprotocol/server-gdrive | gogcli-mcp | google-slides-mcp |
|---|---|---|---|---|
| **Services covered** | Drive + Docs + Sheets + Slides + Gmail + Calendar | Drive only | All (via gogcli CLI) | Slides only |
| **Tools** | 25 | 3 | 52 (but requires gogcli) | ~8 |
| **External CLI required** | None | None | Yes — must install `gogcli` | None |
| **Personal account** | Yes, first-class | Yes | Yes | Yes |
| **Workspace restricted** | No | No | No | No |
| **Auth model** | BYOC — your own Google Cloud project | Bundled credentials | gogcli CLI auth | Service account |
| **Status** | Active | Deprecated | Active | Unmaintained |
| **npx-runnable** | Yes | Yes | No | Yes |
| **Token auto-refresh** | Yes | Partial | Via CLI | No |

**The short version:** `google-suite-mcp` is the only connector that covers all 6 Google services, requires zero external tools, and is built specifically for personal accounts with your own OAuth credentials.

---

## What it does

| Service | Tools |
|---|---|
| **Drive** | List files, search, get metadata, create folders, delete files |
| **Docs** | Read, create, append text, find & replace |
| **Sheets** | Read values, create, update cells, append rows |
| **Slides** | Read, create, add/delete/duplicate slides, update text |
| **Gmail** | Search, read messages, send, create drafts, list labels |
| **Calendar** | List events, get event, create/update events, list calendars |

**25 tools total** — all scoped to your personal Google account.

---

## Setup

### Step 1 — Get Google OAuth credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select an existing one)
3. Enable these APIs: Drive · Docs · Sheets · Slides · Gmail · Calendar
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth 2.0 Client ID**
5. Application type: **Desktop app**
6. Download the `credentials.json` file
7. Place it at: `~/.google-suite-mcp/credentials.json`

> **Or** set env vars instead: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`

### Step 2 — Authenticate

```bash
npx github:goyalsandeep2k/google-suite-mcp --auth
```

Opens a browser window. Sign in with your Google account, approve permissions. Token is saved to `~/.google-suite-mcp/token.json` and auto-refreshes — you only do this once.

### Step 3 — Add to Claude Code

```bash
claude mcp add google-suite -- npx github:goyalsandeep2k/google-suite-mcp
```

Or manually add to `~/.claude/.mcp.json`:

```json
{
  "mcpServers": {
    "google-suite-mcp": {
      "type": "stdio",
      "command": "npx",
      "args": ["github:goyalsandeep2k/google-suite-mcp"],
      "env": {
        "GOOGLE_CLIENT_ID": "your-client-id",
        "GOOGLE_CLIENT_SECRET": "your-client-secret"
      }
    }
  }
}
```

Restart Claude Code — all 25 Google tools appear automatically.

---

## Example usage

Once connected, just talk to Claude naturally:

- *"Search my Drive for the Q3 budget spreadsheet"*
- *"Add a slide to my pitch deck with the title 'Thank You'"*
- *"Show me unread emails from my manager this week"*
- *"Create a calendar event for a team sync tomorrow at 2pm"*
- *"Read the contents of my project notes doc and summarize it"*
- *"Append last week's metrics to my tracking spreadsheet"*

---

## OAuth Scopes

| Scope | Used for |
|---|---|
| `drive` | Google Drive file access |
| `documents` | Google Docs read/write |
| `spreadsheets` | Google Sheets read/write |
| `presentations` | Google Slides read/write |
| `gmail.modify` | Gmail read/send/draft |
| `calendar` | Calendar read/write |

Your credentials are stored **locally only** (`~/.google-suite-mcp/`). Nothing is sent to any third-party server. You control your own OAuth app.

---

## License

MIT © [Sandeep Goyal](https://sandeepgoyal.org)
