#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { getAuth, runAuthFlow } from './auth.js';
import { driveTools, handleDriveTool } from './tools/drive.js';
import { docsTools, handleDocsTool } from './tools/docs.js';
import { sheetsTools, handleSheetsTool } from './tools/sheets.js';
import { slidesTools, handleSlidesTool } from './tools/slides.js';
import { gmailTools, handleGmailTool } from './tools/gmail.js';
import { calendarTools, handleCalendarTool } from './tools/calendar.js';

const ALL_TOOLS = [
  ...driveTools,
  ...docsTools,
  ...sheetsTools,
  ...slidesTools,
  ...gmailTools,
  ...calendarTools,
];

async function main() {
  if (process.argv.includes('--auth')) {
    await runAuthFlow();
    process.exit(0);
  }

  const auth = await getAuth();

  const server = new Server(
    { name: 'google-suite-mcp', version: '1.0.0' },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: ALL_TOOLS }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;
    const a = args as Record<string, unknown>;

    try {
      let result: unknown;

      if (name.startsWith('drive_')) result = await handleDriveTool(name, a, auth);
      else if (name.startsWith('docs_')) result = await handleDocsTool(name, a, auth);
      else if (name.startsWith('sheets_')) result = await handleSheetsTool(name, a, auth);
      else if (name.startsWith('slides_')) result = await handleSlidesTool(name, a, auth);
      else if (name.startsWith('gmail_')) result = await handleGmailTool(name, a, auth);
      else if (name.startsWith('calendar_')) result = await handleCalendarTool(name, a, auth);
      else throw new Error(`Unknown tool: ${name}`);

      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: 'text', text: `Error: ${msg}` }], isError: true };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
