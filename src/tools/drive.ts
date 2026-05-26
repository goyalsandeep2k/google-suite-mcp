import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';

export const driveTools: Tool[] = [
  {
    name: 'drive_list_files',
    description: 'List files in Google Drive, optionally filtered by folder',
    inputSchema: {
      type: 'object',
      properties: {
        folderId: { type: 'string', description: 'Folder ID to list contents of (omit for root)' },
        pageSize: { type: 'number', description: 'Max results (default 20)' },
        query: { type: 'string', description: 'Additional Drive query string' },
      },
    },
  },
  {
    name: 'drive_search',
    description: 'Search for files in Google Drive by name or content',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query (e.g. "budget 2025" or "name contains \'report\'")' },
        pageSize: { type: 'number', description: 'Max results (default 20)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'drive_get_file',
    description: 'Get metadata for a specific file in Google Drive',
    inputSchema: {
      type: 'object',
      properties: {
        fileId: { type: 'string', description: 'Google Drive file ID' },
      },
      required: ['fileId'],
    },
  },
  {
    name: 'drive_create_folder',
    description: 'Create a new folder in Google Drive',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Folder name' },
        parentId: { type: 'string', description: 'Parent folder ID (omit for root)' },
      },
      required: ['name'],
    },
  },
  {
    name: 'drive_delete_file',
    description: 'Delete (trash) a file or folder in Google Drive',
    inputSchema: {
      type: 'object',
      properties: {
        fileId: { type: 'string', description: 'File or folder ID to delete' },
      },
      required: ['fileId'],
    },
  },
];

export async function handleDriveTool(name: string, args: Record<string, unknown>, auth: OAuth2Client) {
  const drive = google.drive({ version: 'v3', auth });

  if (name === 'drive_list_files') {
    const q = args.folderId
      ? `'${args.folderId}' in parents and trashed=false`
      : `'root' in parents and trashed=false`;
    const res = await drive.files.list({
      q: args.query ? `${q} and ${args.query}` : q,
      pageSize: (args.pageSize as number) ?? 20,
      fields: 'files(id,name,mimeType,modifiedTime,size,webViewLink)',
      orderBy: 'modifiedTime desc',
    });
    return res.data.files ?? [];
  }

  if (name === 'drive_search') {
    const res = await drive.files.list({
      q: `fullText contains '${(args.query as string).replace(/'/g, "\\'")}' and trashed=false`,
      pageSize: (args.pageSize as number) ?? 20,
      fields: 'files(id,name,mimeType,modifiedTime,webViewLink)',
      orderBy: 'modifiedTime desc',
    });
    return res.data.files ?? [];
  }

  if (name === 'drive_get_file') {
    const res = await drive.files.get({
      fileId: args.fileId as string,
      fields: 'id,name,mimeType,modifiedTime,size,webViewLink,parents,owners',
    });
    return res.data;
  }

  if (name === 'drive_create_folder') {
    const res = await drive.files.create({
      requestBody: {
        name: args.name as string,
        mimeType: 'application/vnd.google-apps.folder',
        parents: args.parentId ? [args.parentId as string] : undefined,
      },
      fields: 'id,name,webViewLink',
    });
    return res.data;
  }

  if (name === 'drive_delete_file') {
    await drive.files.delete({ fileId: args.fileId as string });
    return { deleted: args.fileId };
  }

  throw new Error(`Unknown drive tool: ${name}`);
}
