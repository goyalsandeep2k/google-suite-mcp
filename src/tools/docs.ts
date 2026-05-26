import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';

export const docsTools: Tool[] = [
  {
    name: 'docs_get',
    description: 'Read the full text content of a Google Doc',
    inputSchema: {
      type: 'object',
      properties: {
        documentId: { type: 'string', description: 'Google Doc document ID' },
      },
      required: ['documentId'],
    },
  },
  {
    name: 'docs_create',
    description: 'Create a new Google Doc',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Document title' },
        content: { type: 'string', description: 'Initial text content (optional)' },
      },
      required: ['title'],
    },
  },
  {
    name: 'docs_append_text',
    description: 'Append text to the end of a Google Doc',
    inputSchema: {
      type: 'object',
      properties: {
        documentId: { type: 'string', description: 'Google Doc document ID' },
        text: { type: 'string', description: 'Text to append' },
      },
      required: ['documentId', 'text'],
    },
  },
  {
    name: 'docs_replace_text',
    description: 'Find and replace text in a Google Doc',
    inputSchema: {
      type: 'object',
      properties: {
        documentId: { type: 'string', description: 'Google Doc document ID' },
        find: { type: 'string', description: 'Text to find' },
        replace: { type: 'string', description: 'Replacement text' },
      },
      required: ['documentId', 'find', 'replace'],
    },
  },
];

function extractText(doc: any): string {
  const parts: string[] = [];
  for (const elem of doc.body?.content ?? []) {
    if (elem.paragraph) {
      for (const pe of elem.paragraph.elements ?? []) {
        if (pe.textRun?.content) parts.push(pe.textRun.content);
      }
    }
  }
  return parts.join('');
}

export async function handleDocsTool(name: string, args: Record<string, unknown>, auth: OAuth2Client) {
  const docs = google.docs({ version: 'v1', auth });
  const drive = google.drive({ version: 'v3', auth });

  if (name === 'docs_get') {
    const res = await docs.documents.get({ documentId: args.documentId as string });
    return {
      title: res.data.title,
      documentId: res.data.documentId,
      text: extractText(res.data),
    };
  }

  if (name === 'docs_create') {
    const res = await docs.documents.create({ requestBody: { title: args.title as string } });
    const docId = res.data.documentId!;

    if (args.content) {
      await docs.documents.batchUpdate({
        documentId: docId,
        requestBody: {
          requests: [{ insertText: { location: { index: 1 }, text: args.content as string } }],
        },
      });
    }

    return {
      documentId: docId,
      title: res.data.title,
      url: `https://docs.google.com/document/d/${docId}/edit`,
    };
  }

  if (name === 'docs_append_text') {
    const doc = await docs.documents.get({ documentId: args.documentId as string });
    const endIndex = doc.data.body?.content?.at(-1)?.endIndex ?? 1;

    await docs.documents.batchUpdate({
      documentId: args.documentId as string,
      requestBody: {
        requests: [{ insertText: { location: { index: endIndex - 1 }, text: args.text as string } }],
      },
    });
    return { appended: true, documentId: args.documentId };
  }

  if (name === 'docs_replace_text') {
    await docs.documents.batchUpdate({
      documentId: args.documentId as string,
      requestBody: {
        requests: [{
          replaceAllText: {
            containsText: { text: args.find as string, matchCase: false },
            replaceText: args.replace as string,
          },
        }],
      },
    });
    return { replaced: true, documentId: args.documentId };
  }

  throw new Error(`Unknown docs tool: ${name}`);
}
