import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';

export const calendarTools: Tool[] = [
  {
    name: 'calendar_list_events',
    description: 'List upcoming calendar events',
    inputSchema: {
      type: 'object',
      properties: {
        calendarId: { type: 'string', description: 'Calendar ID (default: primary)' },
        maxResults: { type: 'number', description: 'Max events to return (default 10)' },
        timeMin: { type: 'string', description: 'Start time in ISO 8601 format (default: now)' },
        timeMax: { type: 'string', description: 'End time in ISO 8601 format (optional)' },
        query: { type: 'string', description: 'Free text search query (optional)' },
      },
    },
  },
  {
    name: 'calendar_get_event',
    description: 'Get details for a specific calendar event',
    inputSchema: {
      type: 'object',
      properties: {
        eventId: { type: 'string', description: 'Event ID' },
        calendarId: { type: 'string', description: 'Calendar ID (default: primary)' },
      },
      required: ['eventId'],
    },
  },
  {
    name: 'calendar_create_event',
    description: 'Create a new calendar event',
    inputSchema: {
      type: 'object',
      properties: {
        summary: { type: 'string', description: 'Event title' },
        start: { type: 'string', description: 'Start time in ISO 8601 format (e.g. "2025-06-15T10:00:00-07:00")' },
        end: { type: 'string', description: 'End time in ISO 8601 format' },
        description: { type: 'string', description: 'Event description (optional)' },
        location: { type: 'string', description: 'Event location (optional)' },
        attendees: {
          type: 'array',
          description: 'List of attendee email addresses',
          items: { type: 'string' },
        },
        calendarId: { type: 'string', description: 'Calendar ID (default: primary)' },
      },
      required: ['summary', 'start', 'end'],
    },
  },
  {
    name: 'calendar_update_event',
    description: 'Update an existing calendar event',
    inputSchema: {
      type: 'object',
      properties: {
        eventId: { type: 'string', description: 'Event ID to update' },
        calendarId: { type: 'string', description: 'Calendar ID (default: primary)' },
        summary: { type: 'string', description: 'New event title (optional)' },
        start: { type: 'string', description: 'New start time ISO 8601 (optional)' },
        end: { type: 'string', description: 'New end time ISO 8601 (optional)' },
        description: { type: 'string', description: 'New description (optional)' },
      },
      required: ['eventId'],
    },
  },
  {
    name: 'calendar_list_calendars',
    description: 'List all calendars in the user\'s Google Calendar account',
    inputSchema: { type: 'object', properties: {} },
  },
];

export async function handleCalendarTool(name: string, args: Record<string, unknown>, auth: OAuth2Client) {
  const calendar = google.calendar({ version: 'v3', auth });
  const calendarId = (args.calendarId as string) ?? 'primary';

  if (name === 'calendar_list_events') {
    const res = await calendar.events.list({
      calendarId,
      timeMin: (args.timeMin as string) ?? new Date().toISOString(),
      timeMax: args.timeMax as string | undefined,
      maxResults: (args.maxResults as number) ?? 10,
      singleEvents: true,
      orderBy: 'startTime',
      q: args.query as string | undefined,
    });
    return (res.data.items ?? []).map((e) => ({
      id: e.id,
      summary: e.summary,
      start: e.start?.dateTime ?? e.start?.date,
      end: e.end?.dateTime ?? e.end?.date,
      location: e.location,
      description: e.description,
      attendees: e.attendees?.map((a) => a.email),
      htmlLink: e.htmlLink,
    }));
  }

  if (name === 'calendar_get_event') {
    const res = await calendar.events.get({ calendarId, eventId: args.eventId as string });
    return res.data;
  }

  if (name === 'calendar_create_event') {
    const res = await calendar.events.insert({
      calendarId,
      requestBody: {
        summary: args.summary as string,
        description: args.description as string | undefined,
        location: args.location as string | undefined,
        start: { dateTime: args.start as string },
        end: { dateTime: args.end as string },
        attendees: (args.attendees as string[] | undefined)?.map((email) => ({ email })),
      },
    });
    return { eventId: res.data.id, summary: res.data.summary, htmlLink: res.data.htmlLink };
  }

  if (name === 'calendar_update_event') {
    const existing = await calendar.events.get({ calendarId, eventId: args.eventId as string });
    const updated = { ...existing.data };
    if (args.summary) updated.summary = args.summary as string;
    if (args.description) updated.description = args.description as string;
    if (args.start) updated.start = { dateTime: args.start as string };
    if (args.end) updated.end = { dateTime: args.end as string };

    const res = await calendar.events.update({ calendarId, eventId: args.eventId as string, requestBody: updated });
    return { updated: true, eventId: res.data.id, summary: res.data.summary };
  }

  if (name === 'calendar_list_calendars') {
    const res = await calendar.calendarList.list();
    return (res.data.items ?? []).map((c) => ({
      id: c.id,
      summary: c.summary,
      primary: c.primary,
      accessRole: c.accessRole,
    }));
  }

  throw new Error(`Unknown calendar tool: ${name}`);
}
