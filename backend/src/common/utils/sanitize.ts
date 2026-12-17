import sanitizeHtml from 'sanitize-html';

/**
 * Strips every tag. Rongtuli accepts plain text only (descriptions, comments, messages), so
 * anything that looks like markup is removed rather than escaped twice by the clients.
 */
export function plainText(input: string): string {
  return sanitizeHtml(input, { allowedTags: [], allowedAttributes: {} })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&') // last, so "&amp;lt;" doesn't decode twice
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
