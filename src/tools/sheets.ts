import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';

export const sheetsTools: Tool[] = [
  {
    name: 'sheets_get_values',
    description: 'Read cell values from a Google Sheet',
    inputSchema: {
      type: 'object',
      properties: {
        spreadsheetId: { type: 'string', description: 'Google Sheets spreadsheet ID' },
        range: { type: 'string', description: 'A1 notation range (e.g. "Sheet1!A1:D10", default: whole first sheet)' },
      },
      required: ['spreadsheetId'],
    },
  },
  {
    name: 'sheets_create',
    description: 'Create a new Google Spreadsheet',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Spreadsheet title' },
      },
      required: ['title'],
    },
  },
  {
    name: 'sheets_update_values',
    description: 'Write values to a range of cells in a Google Sheet',
    inputSchema: {
      type: 'object',
      properties: {
        spreadsheetId: { type: 'string', description: 'Spreadsheet ID' },
        range: { type: 'string', description: 'A1 notation range (e.g. "Sheet1!A1")' },
        values: {
          type: 'array',
          description: 'Array of rows, each row is an array of cell values',
          items: { type: 'array', items: {} },
        },
      },
      required: ['spreadsheetId', 'range', 'values'],
    },
  },
  {
    name: 'sheets_append_rows',
    description: 'Append rows to the end of data in a Google Sheet',
    inputSchema: {
      type: 'object',
      properties: {
        spreadsheetId: { type: 'string', description: 'Spreadsheet ID' },
        range: { type: 'string', description: 'Sheet name or A1 range to append after (e.g. "Sheet1")' },
        values: {
          type: 'array',
          description: 'Array of rows to append',
          items: { type: 'array', items: {} },
        },
      },
      required: ['spreadsheetId', 'range', 'values'],
    },
  },
];

export async function handleSheetsTool(name: string, args: Record<string, unknown>, auth: OAuth2Client) {
  const sheets = google.sheets({ version: 'v4', auth });

  if (name === 'sheets_get_values') {
    const range = (args.range as string) ?? 'Sheet1';
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: args.spreadsheetId as string,
      range,
    });
    return { range: res.data.range, values: res.data.values ?? [] };
  }

  if (name === 'sheets_create') {
    const res = await sheets.spreadsheets.create({
      requestBody: { properties: { title: args.title as string } },
    });
    return {
      spreadsheetId: res.data.spreadsheetId,
      title: res.data.properties?.title,
      url: res.data.spreadsheetUrl,
    };
  }

  if (name === 'sheets_update_values') {
    const res = await sheets.spreadsheets.values.update({
      spreadsheetId: args.spreadsheetId as string,
      range: args.range as string,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: args.values as any[][] },
    });
    return { updatedCells: res.data.updatedCells, updatedRange: res.data.updatedRange };
  }

  if (name === 'sheets_append_rows') {
    const res = await sheets.spreadsheets.values.append({
      spreadsheetId: args.spreadsheetId as string,
      range: args.range as string,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: args.values as any[][] },
    });
    return { updatedRange: res.data.updates?.updatedRange, updatedRows: res.data.updates?.updatedRows };
  }

  throw new Error(`Unknown sheets tool: ${name}`);
}
