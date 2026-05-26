import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as http from 'http';

export const CONFIG_DIR = path.join(os.homedir(), '.google-suite-mcp');
export const TOKEN_PATH = path.join(CONFIG_DIR, 'token.json');
const CREDS_PATH = path.join(CONFIG_DIR, 'credentials.json');

const SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/presentations',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/calendar',
];

function loadCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (clientId && clientSecret) return { clientId, clientSecret };

  for (const p of [CREDS_PATH, path.join(process.cwd(), 'credentials.json')]) {
    if (fs.existsSync(p)) {
      const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
      const creds = raw.installed ?? raw.web;
      if (creds) return { clientId: creds.client_id, clientSecret: creds.client_secret };
    }
  }

  throw new Error(
    'Google credentials not found.\n\n' +
    'Provide GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET env vars,\n' +
    'or place credentials.json in ~/.google-suite-mcp/\n\n' +
    'See https://github.com/goyalsandeep2k/google-suite-mcp#setup for instructions.'
  );
}

export async function getAuth(): Promise<OAuth2Client> {
  const { clientId, clientSecret } = loadCredentials();
  const client = new google.auth.OAuth2(clientId, clientSecret, 'http://localhost:3141/oauth2callback');

  if (!fs.existsSync(TOKEN_PATH)) {
    throw new Error(
      'Not authenticated. Run this command first:\n\n' +
      '  npx google-suite-mcp --auth\n'
    );
  }

  const token = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
  client.setCredentials(token);

  // Persist refreshed tokens
  client.on('tokens', (tokens) => {
    const merged = { ...token, ...tokens };
    fs.writeFileSync(TOKEN_PATH, JSON.stringify(merged, null, 2));
  });

  return client;
}

export async function runAuthFlow(): Promise<void> {
  const { clientId, clientSecret } = loadCredentials();
  const client = new google.auth.OAuth2(clientId, clientSecret, 'http://localhost:3141/oauth2callback');

  const authUrl = client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });

  console.error('\nOpening browser for Google sign-in...');
  console.error('If the browser does not open, visit:\n');
  console.error(authUrl + '\n');

  const { default: open } = await import('open');
  await open(authUrl);

  await new Promise<void>((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url!, 'http://localhost:3141');
      if (url.pathname !== '/oauth2callback') return;

      const code = url.searchParams.get('code');
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<h1 style="font-family:sans-serif">Authentication successful! You can close this tab.</h1>');
      server.close();

      if (!code) return reject(new Error('No code in OAuth callback'));

      try {
        const { tokens } = await client.getToken(code);
        if (!fs.existsSync(CONFIG_DIR)) fs.mkdirSync(CONFIG_DIR, { recursive: true });
        fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
        console.error('\n✅ Authenticated! Token saved to', TOKEN_PATH);
        console.error('\nYou can now use google-suite-mcp in Claude Code.\n');
        resolve();
      } catch (err) {
        reject(err);
      }
    });

    server.on('error', reject);
    server.listen(3141);
  });
}
