import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';

export const slidesTools: Tool[] = [
  {
    name: 'slides_get',
    description: 'Read a Google Slides presentation — returns slide titles, text, and structure',
    inputSchema: {
      type: 'object',
      properties: {
        presentationId: { type: 'string', description: 'Google Slides presentation ID (from the URL)' },
      },
      required: ['presentationId'],
    },
  },
  {
    name: 'slides_create',
    description: 'Create a new Google Slides presentation',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Presentation title' },
      },
      required: ['title'],
    },
  },
  {
    name: 'slides_add_slide',
    description: 'Add a new slide to a presentation',
    inputSchema: {
      type: 'object',
      properties: {
        presentationId: { type: 'string', description: 'Presentation ID' },
        insertionIndex: { type: 'number', description: 'Position to insert (0-based, omit to append)' },
        layout: {
          type: 'string',
          description: 'Slide layout: TITLE, TITLE_AND_BODY, BLANK, TITLE_AND_TWO_COLUMNS, etc.',
          default: 'TITLE_AND_BODY',
        },
        title: { type: 'string', description: 'Slide title text' },
        body: { type: 'string', description: 'Slide body text' },
      },
      required: ['presentationId'],
    },
  },
  {
    name: 'slides_update_text',
    description: 'Replace text in a shape on a specific slide',
    inputSchema: {
      type: 'object',
      properties: {
        presentationId: { type: 'string', description: 'Presentation ID' },
        pageObjectId: { type: 'string', description: 'Slide page object ID (from slides_get)' },
        shapeObjectId: { type: 'string', description: 'Shape object ID to update' },
        text: { type: 'string', description: 'New text content' },
      },
      required: ['presentationId', 'pageObjectId', 'shapeObjectId', 'text'],
    },
  },
  {
    name: 'slides_delete_slide',
    description: 'Delete a slide from a presentation',
    inputSchema: {
      type: 'object',
      properties: {
        presentationId: { type: 'string', description: 'Presentation ID' },
        slideObjectId: { type: 'string', description: 'Slide object ID to delete (from slides_get)' },
      },
      required: ['presentationId', 'slideObjectId'],
    },
  },
  {
    name: 'slides_duplicate_slide',
    description: 'Duplicate an existing slide within a presentation',
    inputSchema: {
      type: 'object',
      properties: {
        presentationId: { type: 'string', description: 'Presentation ID' },
        slideObjectId: { type: 'string', description: 'Slide object ID to duplicate' },
        insertionIndex: { type: 'number', description: 'Position to insert the copy (0-based)' },
      },
      required: ['presentationId', 'slideObjectId'],
    },
  },
];

function summarizeSlide(slide: any, index: number) {
  const summary: Record<string, unknown> = {
    index,
    slideObjectId: slide.objectId,
    shapes: [],
  };

  for (const elem of slide.pageElements ?? []) {
    if (elem.shape?.text) {
      const text = elem.shape.text.textElements
        ?.map((te: any) => te.textRun?.content ?? '')
        .join('')
        .trim();
      (summary.shapes as any[]).push({
        objectId: elem.objectId,
        placeholder: elem.shape.placeholder?.type ?? 'NONE',
        text,
      });
    }
  }

  return summary;
}

export async function handleSlidesTool(name: string, args: Record<string, unknown>, auth: OAuth2Client) {
  const slides = google.slides({ version: 'v1', auth });

  if (name === 'slides_get') {
    const res = await slides.presentations.get({ presentationId: args.presentationId as string });
    return {
      title: res.data.title,
      presentationId: res.data.presentationId,
      slideCount: res.data.slides?.length ?? 0,
      slides: res.data.slides?.map(summarizeSlide) ?? [],
    };
  }

  if (name === 'slides_create') {
    const res = await slides.presentations.create({ requestBody: { title: args.title as string } });
    return {
      presentationId: res.data.presentationId,
      title: res.data.title,
      url: `https://docs.google.com/presentation/d/${res.data.presentationId}/edit`,
    };
  }

  if (name === 'slides_add_slide') {
    const presentationId = args.presentationId as string;
    const layout = (args.layout as string) ?? 'TITLE_AND_BODY';
    const slideId = `slide_${Date.now()}`;
    const titleId = `title_${Date.now()}`;
    const bodyId = `body_${Date.now()}`;

    const requests: any[] = [
      {
        createSlide: {
          objectId: slideId,
          insertionIndex: args.insertionIndex,
          slideLayoutReference: { predefinedLayout: layout },
          placeholderIdMappings: [
            { layoutPlaceholder: { type: 'TITLE', index: 0 }, objectId: titleId },
            { layoutPlaceholder: { type: 'BODY', index: 0 }, objectId: bodyId },
          ],
        },
      },
    ];

    if (args.title) {
      requests.push({
        insertText: { objectId: titleId, insertionIndex: 0, text: args.title as string },
      });
    }

    if (args.body) {
      requests.push({
        insertText: { objectId: bodyId, insertionIndex: 0, text: args.body as string },
      });
    }

    await slides.presentations.batchUpdate({ presentationId, requestBody: { requests } });

    return {
      created: true,
      slideObjectId: slideId,
      titleObjectId: titleId,
      bodyObjectId: bodyId,
      url: `https://docs.google.com/presentation/d/${presentationId}/edit`,
    };
  }

  if (name === 'slides_update_text') {
    const requests = [
      { deleteText: { objectId: args.shapeObjectId as string, textRange: { type: 'ALL' } } },
      { insertText: { objectId: args.shapeObjectId as string, insertionIndex: 0, text: args.text as string } },
    ];

    await slides.presentations.batchUpdate({
      presentationId: args.presentationId as string,
      requestBody: { requests },
    });

    return { updated: true, shapeObjectId: args.shapeObjectId };
  }

  if (name === 'slides_delete_slide') {
    await slides.presentations.batchUpdate({
      presentationId: args.presentationId as string,
      requestBody: { requests: [{ deleteObject: { objectId: args.slideObjectId as string } }] },
    });
    return { deleted: true, slideObjectId: args.slideObjectId };
  }

  if (name === 'slides_duplicate_slide') {
    const res = await slides.presentations.batchUpdate({
      presentationId: args.presentationId as string,
      requestBody: {
        requests: [{
          duplicateObject: {
            objectId: args.slideObjectId as string,
            objectIds: {},
          },
        }],
      },
    });
    return { duplicated: true, replies: res.data.replies };
  }

  throw new Error(`Unknown slides tool: ${name}`);
}
