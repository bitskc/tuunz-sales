/**
 * Netlify Edge Function – host-aware routing
 *
 * sales.tuunz.com  → only garage-sales paths; /events/* → 301 to events.tuunz.com
 * events.tuunz.com → only events paths; all other content paths → 301 to sales.tuunz.com
 *
 * Static assets and Netlify internals are always passed through unchanged.
 */

// @ts-ignore — Netlify Edge runtime module (URL import, not npm)
import type { Config, Context } from 'https://edge.netlify.com';

const SALES_HOST  = 'sales.tuunz.com';
const EVENTS_HOST = 'events.tuunz.com';

// Paths that belong exclusively to the events host
function isEventsPath(path: string): boolean {
  return path === '/events' || path.startsWith('/events/');
}

// Paths that are definitely navigable app routes (no file extension, not Netlify internals)
function isAppPath(path: string): boolean {
  if (path.startsWith('/.netlify/')) return false;
  // Static assets have a file extension
  if (/\.[a-z0-9]+$/i.test(path)) return false;
  return true;
}

export default async function handler(req: Request, context: Context) {
  const url  = new URL(req.url);
  const host = url.hostname;
  const path = url.pathname;

  // Only act on the two production hosts – leave previews / localhost alone
  if (host !== SALES_HOST && host !== EVENTS_HOST) {
    return context.next();
  }

  if (!isAppPath(path)) {
    return context.next();
  }

  if (host === SALES_HOST && isEventsPath(path)) {
    // Redirect events paths away from the sales host → events host
    return Response.redirect(
      `https://${EVENTS_HOST}${path}${url.search}`,
      301,
    );
  }

  if (host === EVENTS_HOST && !isEventsPath(path) && path !== '/') {
    // Redirect non-events paths away from the events host → sales host
    return Response.redirect(
      `https://${SALES_HOST}${path}${url.search}`,
      301,
    );
  }

  return context.next();
}

export const config: Config = { path: '/*' };
