import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';

export const gmailTools: Tool[] = [
  {
    name: 'gmail_search',
    description: 'Search Gmail messages using Gmail search syntax',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Gmail search query (e.g. "from:boss@example.com", "subject:invoice", "is:unread")' },
        maxResults: { type: 'number', description: 'Max messages to return (default 10)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'gmail_get_message',
    description: 'Read the full content of a Gmail message or thread',
    inputSchema: {
      type: 'object',
      properties: {
        messageId: { type: 'string', description: 'Gmail message ID' },
      },
      required: ['messageId'],
    },
  },
  {
    name: 'gmail_send',
    description: 'Send an email via Gmail',
    inputSchema: {
      type: 'object',
      properties: {
        to: { type: 'string', description: 'Recipient email address(es), comma-separated' },
        subject: { type: 'string', description: 'Email subject' },
        body: { type: 'string', description: 'Email body (plain text)' },
        cc: { type: 'string', description: 'CC recipients (optional)' },
      },
      required: ['to', 'subject', 'body'],
    },
  },
  {
    name: 'gmail_create_draft',
    description: 'Create a draft email in Gmail without sending it',
    inputSchema: {
      type: 'object',
      properties: {
        to: { type: 'string', description: 'Recipient email address' },
        subject: { type: 'string', description: 'Email subject' },
        body: { type: 'string', description: 'Email body (plain text)' },
      },
      required: ['to', 'subject', 'body'],
    },
  },
  {
    name: 'gmail_list_labels',
    description: 'List all Gmail labels/folders',
    inputSchema: { type: 'object', properties: {} },
  },
];

function buildRawMessage(to: string, subject: string, body: string, cc?: string): string {
  const lines = [
    `To: ${to}`,
    `Subject: ${subject}`,
    cc ? `Cc: ${cc}` : '',
    'Content-Type: text/plain; charset=utf-8',
    '',
    body,
  ].filter(Boolean);
  return Buffer.from(lines.join('\r\n')).toString('base64url');
}

function decodeMessageBody(payload: any): string {
  if (!payload) return '';
  if (payload.body?.data) {
    return Buffer.from(payload.body.data, 'base64').toString('utf8');
  }
  for (const part of payload.parts ?? []) {
    const text = decodeMessageBody(part);
    if (text) return text;
  }
  return '';
}

function getHeader(headers: any[], name: string): string {
  return headers?.find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';
}

export async function handleGmailTool(name: string, args: Record<string, unknown>, auth: OAuth2Client) {
  const gmail = google.gmail({ version: 'v1', auth });

  if (name === 'gmail_search') {
    const res = await gmail.users.messages.list({
      userId: 'me',
      q: args.query as string,
      maxResults: (args.maxResults as number) ?? 10,
    });
    const messages = res.data.messages ?? [];

    const details = await Promise.all(
      messages.slice(0, 10).map(async (m) => {
        const msg = await gmail.users.messages.get({ userId: 'me', id: m.id!, format: 'metadata',
          metadataHeaders: ['Subject', 'From', 'Date'] });
        const headers = msg.data.payload?.headers ?? [];
        return {
          id: m.id,
          threadId: m.threadId,
          subject: getHeader(headers, 'Subject'),
          from: getHeader(headers, 'From'),
          date: getHeader(headers, 'Date'),
          snippet: msg.data.snippet,
        };
      })
    );
    return details;
  }

  if (name === 'gmail_get_message') {
    const res = await gmail.users.messages.get({ userId: 'me', id: args.messageId as string, format: 'full' });
    const headers = res.data.payload?.headers ?? [];
    return {
      id: res.data.id,
      threadId: res.data.threadId,
      subject: getHeader(headers, 'Subject'),
      from: getHeader(headers, 'From'),
      to: getHeader(headers, 'To'),
      date: getHeader(headers, 'Date'),
      body: decodeMessageBody(res.data.payload),
      labelIds: res.data.labelIds,
    };
  }

  if (name === 'gmail_send') {
    const raw = buildRawMessage(args.to as string, args.subject as string, args.body as string, args.cc as string | undefined);
    const res = await gmail.users.messages.send({ userId: 'me', requestBody: { raw } });
    return { sent: true, messageId: res.data.id, threadId: res.data.threadId };
  }

  if (name === 'gmail_create_draft') {
    const raw = buildRawMessage(args.to as string, args.subject as string, args.body as string);
    const res = await gmail.users.drafts.create({ userId: 'me', requestBody: { message: { raw } } });
    return { draftId: res.data.id, messageId: res.data.message?.id };
  }

  if (name === 'gmail_list_labels') {
    const res = await gmail.users.labels.list({ userId: 'me' });
    return res.data.labels ?? [];
  }

  throw new Error(`Unknown gmail tool: ${name}`);
}
