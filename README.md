# google-suite-mcp

A personal Google Suite MCP connector for Claude Code and other MCP clients. Connect Claude directly to your Google Drive, Docs, Sheets, Slides, Gmail, and Calendar.

Built by [Sandeep Goyal](https://sandeepgoyal.org).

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
3. Enable these APIs:
   - Google Drive API
   - Google Docs API
   - Google Sheets API
   - Google Slides API
   - Gmail API
   - Google Calendar API
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth 2.0 Client ID**
5. Application type: **Desktop app**
6. Download the `credentials.json` file
7. Place it at: `~/.google-suite-mcp/credentials.json`

> **Or** set env vars instead: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`

### Step 2 — Authenticate

```bash
npx google-suite-mcp --auth
```

This opens a browser window. Sign in with your Google account and approve the permissions. Your token is saved to `~/.google-suite-mcp/token.json` and auto-refreshes.

### Step 3 — Add to Claude Code

```bash
claude mcp add google-suite -- npx google-suite-mcp
```

Or manually add to your `~/.claude/.mcp.json`:

```json
{
  "mcpServers": {
    "google-suite-mcp": {
      "type": "stdio",
      "command": "npx",
      "args": ["google-suite-mcp"],
      "env": {
        "GOOGLE_CLIENT_ID": "your-client-id",
        "GOOGLE_CLIENT_SECRET": "your-client-secret"
      }
    }
  }
}
```

Restart Claude Code — the 25 Google tools will appear automatically.

---

## Example usage

Once connected, just talk to Claude naturally:

- *"Search my Drive for the Q3 budget spreadsheet"*
- *"Add a slide to my pitch deck with the title 'Thank You'"*
- *"Show me emails from my manager this week"*
- *"Create a calendar event for a team sync tomorrow at 2pm"*
- *"Read the contents of my project notes doc"*

---

## OAuth Scopes

This plugin requests the following scopes:

| Scope | Used for |
|---|---|
| `drive` | Google Drive file access |
| `documents` | Google Docs read/write |
| `spreadsheets` | Google Sheets read/write |
| `presentations` | Google Slides read/write |
| `gmail.modify` | Gmail read/send/draft |
| `calendar` | Calendar read/write |

Your credentials are stored **locally only** (`~/.google-suite-mcp/`). Nothing is sent to any third-party server.

---

## License

MIT © [Sandeep Goyal](https://sandeepgoyal.org)
