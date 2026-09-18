import { Handler, HandlerEvent } from '@netlify/functions';
import { GoogleSpreadsheet } from 'google-spreadsheet';
import { JWT } from 'google-auth-library';
import { createClient, User } from '@supabase/supabase-js';
import crypto from 'crypto';
import { addDays, format, isValid, parseISO } from 'date-fns';

export interface Event {
  id: string;
  title: string;
  description: string;
  address: string;
  lat: number;
  lng: number;
  startDate: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  category?: string;
  websiteUrl?: string;
  cost?: string;
  createdAt: string;
  images?: string[];
  userId?: string;
  email?: string;
  zip?: string;
  approved?: string;
  approvalNotes?: string;
}

export const EVENT_CATEGORIES = [
  'Music',
  'Food & Drink',
  'Market',
  'Festival',
  'Sports',
  'Community',
  'Arts & Culture',
  'Other',
] as const;

const EXPECTED_HEADERS = [
  'id', 'title', 'description', 'address', 'lat', 'lng',
  'startDate', 'endDate', 'startTime', 'endTime',
  'category', 'websiteUrl', 'cost',
  'createdAt', 'images', 'userId', 'email', 'approved', 'approvalNotes', 'zip',
];

const SHEET_TITLE = 'events';

/** Shared cache headers for all public (unauthenticated) GET responses. */
const PUBLIC_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
  'Netlify-CDN-Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
} as const;

// --- Input validation ---

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HHMM_REGEX = /^\d{2}:\d{2}$/;
const MAX_IMAGES = 4;
const VALID_CATEGORIES = new Set([
  'Music', 'Food & Drink', 'Market', 'Festival',
  'Sports', 'Community', 'Arts & Culture', 'Other',
]);

function isValidHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validates fields common to both POST and PUT event handlers.
 * `clientId` is only checked on POST (omit the key on PUT).
 * Returns a human-readable error string, or null if all fields pass.
 */
function validateEventFields({
  clientId,
  title,
  description,
  address,
  lat,
  lng,
  startTime,
  endTime,
  images,
  category,
  websiteUrl,
  cost,
}: {
  clientId?: unknown;
  title: unknown;
  description: unknown;
  address: unknown;
  lat: unknown;
  lng: unknown;
  startTime?: unknown;
  endTime?: unknown;
  images?: unknown;
  category?: unknown;
  websiteUrl?: unknown;
  cost?: unknown;
}): string | null {
  if (clientId !== undefined && (typeof clientId !== 'string' || !UUID_REGEX.test(clientId))) {
    return 'Invalid id format';
  }
  if (typeof title !== 'string' || title.trim().length === 0) return 'title is required';
  if (title.length > 200) return 'title must be 200 characters or fewer';
  if (typeof description !== 'string' || description.trim().length === 0) return 'description is required';
  if (description.length > 2000) return 'description must be 2000 characters or fewer';
  if (typeof address !== 'string' || address.trim().length === 0) return 'address is required';
  if (address.length > 500) return 'address must be 500 characters or fewer';

  const latN = typeof lat === 'number' ? lat : parseFloat(String(lat));
  const lngN = typeof lng === 'number' ? lng : parseFloat(String(lng));
  if (!Number.isFinite(latN) || latN < -90 || latN > 90) return 'Invalid latitude';
  if (!Number.isFinite(lngN) || lngN < -180 || lngN > 180) return 'Invalid longitude';

  if (startTime !== undefined && startTime !== '' &&
      (typeof startTime !== 'string' || !HHMM_REGEX.test(startTime))) {
    return 'Invalid startTime format (expected HH:MM)';
  }
  if (endTime !== undefined && endTime !== '' &&
      (typeof endTime !== 'string' || !HHMM_REGEX.test(endTime))) {
    return 'Invalid endTime format (expected HH:MM)';
  }

  if (images !== undefined) {
    if (!Array.isArray(images)) return 'images must be an array';
    if (images.length > MAX_IMAGES) return `Too many images (maximum ${MAX_IMAGES})`;
    for (const img of images) {
      if (typeof img !== 'string' || !img.startsWith('https://')) return 'Invalid image URL';
    }
  }

  if (category !== undefined && category !== '' &&
      (typeof category !== 'string' || !VALID_CATEGORIES.has(category))) {
    return 'Invalid category';
  }

  if (websiteUrl !== undefined && websiteUrl !== '' && !isValidHttpUrl(websiteUrl)) {
    return 'Invalid websiteUrl (must be http or https)';
  }

  if (cost !== undefined && typeof cost === 'string' && cost.length > 100) {
    return 'cost must be 100 characters or fewer';
  }

  return null;
}

// --- Auth helpers ---

function extractBearer(event: HandlerEvent): string | null {
  const auth = event.headers?.authorization || event.headers?.Authorization;
  if (!auth?.startsWith('Bearer ')) return null;
  return auth.slice(7);
}

async function verifySupabaseToken(token: string): Promise<User | null> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) return null;
  const adminClient = createClient(supabaseUrl, serviceRoleKey);
  const { data: { user }, error } = await adminClient.auth.getUser(token);
  if (error || !user) return null;
  return user;
}

// --- Google Sheets ---

async function initGoogleSheets() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY;
  const sheetId = process.env.GOOGLE_SPREADSHEET_ID;

  if (!email || !key || !sheetId) {
    console.warn('Google Sheets credentials not found.');
    return null;
  }

  try {
    const formattedKey = key.replace(/\\n/g, '\n');
    const serviceAccountAuth = new JWT({
      email,
      key: formattedKey,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    const doc = new GoogleSpreadsheet(sheetId, serviceAccountAuth);
    await doc.loadInfo();

    // Find or create the events sheet tab
    let sheet = doc.sheetsByTitle[SHEET_TITLE];
    if (!sheet) {
      sheet = await doc.addSheet({ title: SHEET_TITLE, headerValues: EXPECTED_HEADERS });
    } else {
      await sheet.loadHeaderRow();
      const hasCorrectHeaders = EXPECTED_HEADERS.every((h) => sheet.headerValues.includes(h));
      if (!hasCorrectHeaders) {
        await sheet.setHeaderRow(EXPECTED_HEADERS);
      }
    }

    return doc;
  } catch (error) {
    console.error('Failed to initialize Google Sheets for events:', error);
    return null;
  }
}

function getEventsSheet(doc: GoogleSpreadsheet) {
  return doc.sheetsByTitle[SHEET_TITLE];
}

async function findRowById(sheet: any, id: string) {
  const rows = await sheet.getRows();
  return rows.find((r: any) => r.get('id') === id) ?? null;
}

function normalizeIsoDate(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const parsed = parseISO(value);
    return isValid(parsed) ? format(parsed, 'yyyy-MM-dd') : '';
  } catch {
    return '';
  }
}

/** Returns today's calendar date in the America/Chicago time zone as YYYY-MM-DD. */
function toChicagoDateString(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
}

/**
 * Returns a copy of an Event containing only the fields safe for public
 * consumption. Intentionally omits email, userId, approved, and approvalNotes.
 */
function toPublicEvent(evt: Event): Event {
  return {
    id: evt.id,
    title: evt.title,
    description: evt.description,
    address: evt.address,
    lat: evt.lat,
    lng: evt.lng,
    startDate: evt.startDate,
    endDate: evt.endDate,
    startTime: evt.startTime,
    endTime: evt.endTime,
    category: evt.category,
    websiteUrl: evt.websiteUrl,
    cost: evt.cost,
    createdAt: evt.createdAt,
    images: evt.images,
    zip: evt.zip,
    // email, userId, approved, approvalNotes intentionally omitted
  };
}

function extractZip(address: string): string {
  const match = address.match(/\b(\d{5})(?:-\d{4})?\b/);
  return match ? match[1] : '';
}

function rowToEvent(row: any): Event {
  const startDate = normalizeIsoDate(row.get('startDate'));
  const endDate = normalizeIsoDate(row.get('endDate')) || startDate;
  return {
    id: row.get('id'),
    title: row.get('title'),
    description: row.get('description'),
    address: row.get('address'),
    lat: parseFloat(row.get('lat')),
    lng: parseFloat(row.get('lng')),
    startDate,
    endDate,
    startTime: row.get('startTime') || undefined,
    endTime: row.get('endTime') || undefined,
    category: row.get('category') || undefined,
    websiteUrl: row.get('websiteUrl') || undefined,
    cost: row.get('cost') || undefined,
    createdAt: row.get('createdAt'),
    images: (() => { try { return JSON.parse(row.get('images') || '[]'); } catch { return []; } })(),
    userId: row.get('userId') || undefined,
    email: row.get('email') || undefined,
    zip: row.get('zip') || undefined,
    approved: row.get('approved') || undefined,
    approvalNotes: row.get('approvalNotes') || undefined,
  };
}

function createMockEvents(): Event[] {
  const now = new Date();
  const day1 = format(addDays(now, 2), 'yyyy-MM-dd');
  const day2 = format(addDays(now, 5), 'yyyy-MM-dd');
  return [
    {
      id: 'mock-event-1',
      title: 'Downtown Farmers Market',
      description: 'Fresh local produce, artisan goods, and live music every weekend.',
      address: '100 Main St, Anytown, USA',
      lat: 37.7749,
      lng: -122.4194,
      startDate: day1,
      endDate: day1,
      startTime: '08:00',
      endTime: '13:00',
      category: 'Market',
      cost: 'Free',
      createdAt: now.toISOString(),
    },
    {
      id: 'mock-event-2',
      title: 'Summer Music Festival',
      description: 'Two days of live music across three stages featuring local and regional artists.',
      address: '500 Park Ave, Anytown, USA',
      lat: 37.7849,
      lng: -122.4094,
      startDate: day1,
      endDate: day2,
      startTime: '12:00',
      endTime: '22:00',
      category: 'Music',
      cost: '$15',
      createdAt: now.toISOString(),
    },
  ];
}

async function getEvents(): Promise<Event[]> {
  const sheetDoc = await initGoogleSheets();
  if (!sheetDoc) {
    if (process.env.ALLOW_MOCK_DATA === '1') return createMockEvents();
    console.error('Google Sheets unavailable and mock data disabled');
    return [];
  }

  const today = toChicagoDateString();

  try {
    const sheet = getEventsSheet(sheetDoc);
    const rows = await sheet.getRows();
    return rows
      .filter((row) => {
        if (row.get('approved') !== 'y') return false;
        const endDate = normalizeIsoDate(row.get('endDate')) || normalizeIsoDate(row.get('startDate'));
        if (!endDate) return false;
        return endDate >= today;
      })
      .map((row) => toPublicEvent(rowToEvent(row)));
  } catch (error) {
    console.error('Error fetching events:', error);
    if (process.env.ALLOW_MOCK_DATA === '1') return createMockEvents();
    return [];
  }
}

function isAdmin(user: { id: string }): boolean {
  const ids = (process.env.ADMIN_USER_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return ids.includes(user.id);
}

async function getAllEvents(): Promise<Event[]> {
  const sheetDoc = await initGoogleSheets();
  if (!sheetDoc) return [];
  try {
    const sheet = getEventsSheet(sheetDoc);
    const rows = await sheet.getRows();
    return rows.filter((row: any) => row.get('id')).map(rowToEvent);
  } catch (error) {
    console.error('Error fetching all events:', error);
    return [];
  }
}

async function getMyEvents(userId: string): Promise<Event[]> {
  const sheetDoc = await initGoogleSheets();
  if (!sheetDoc) return [];

  try {
    const sheet = getEventsSheet(sheetDoc);
    const rows = await sheet.getRows();
    return rows.filter((row) => row.get('userId') === userId).map(rowToEvent);
  } catch (error) {
    console.error('Error fetching my events:', error);
    return [];
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function getClientIp(event: HandlerEvent): string {
  return (
    event.headers['x-nf-client-connection-ip'] ||
    (event.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    ''
  );
}

function isBlockedIp(ip: string): boolean {
  if (!ip) return false;
  const list = (process.env.BLOCKED_IPS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return list.includes(ip);
}

async function isRateLimited(sheet: any, userId: string): Promise<boolean> {
  const dailyLimit = parseInt(process.env.POST_RATE_LIMIT_PER_DAY ?? '5', 10);
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const rows = await sheet.getRows();
  const recent = rows.filter(
    (row: any) => row.get('userId') === userId && (row.get('createdAt') || '') >= cutoff
  ).length;
  return recent >= dailyLimit;
}

async function sendConfirmationEmail(email: string, event: Event) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) return;
  try {
    const dateStr = event.startDate === event.endDate || !event.endDate
      ? event.startDate
      : `${event.startDate} – ${event.endDate}`;
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${resendKey}` },
      body: JSON.stringify({
        from: 'Tuunz <noreply@email.tuunz.com>',
        to: email,
        subject: 'Your event has been submitted!',
        html: `
          <p>Hi there,</p>
          <p>We received your event listing: <strong>${escapeHtml(event.title)}</strong></p>
          <p><strong>Address:</strong> ${escapeHtml(event.address)}<br/>
          <strong>Date:</strong> ${escapeHtml(dateStr)}</p>
          <p>Your event is pending review. Once approved, it will appear on <a href="https://events.tuunz.com">events.tuunz.com</a>.</p>
          <p>View your event (available once approved): <a href="https://events.tuunz.com/events/${event.id}">https://events.tuunz.com/events/${event.id}</a></p>
          <p>Thanks for posting!</p>
          <p>— The Tuunz Team</p>
        `,
      }),
    });
  } catch (e) {
    console.error('Failed to send event confirmation email', e);
  }
}

async function sendAdminNotification(submitterEmail: string, event: Event, clientIp: string) {
  const resendKey = process.env.RESEND_API_KEY;
  const adminEmails = (process.env.ADMIN_NOTIFICATION_EMAIL ?? '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  if (!resendKey || adminEmails.length === 0) return;
  const dateStr = event.startDate === event.endDate || !event.endDate
    ? event.startDate
    : `${event.startDate} – ${event.endDate}`;
  const sheetUrl = process.env.GOOGLE_SPREADSHEET_ID
    ? `https://docs.google.com/spreadsheets/d/${process.env.GOOGLE_SPREADSHEET_ID}`
    : null;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${resendKey}` },
      body: JSON.stringify({
        from: 'Tuunz <noreply@email.tuunz.com>',
        to: adminEmails,
        subject: `New event pending approval: ${event.title.replace(/[\r\n]/g, ' ')}`,
        html: `
          <p><strong>New event submitted and awaiting approval.</strong></p>
          <table cellpadding="6" style="border-collapse:collapse">
            <tr><td><strong>Title</strong></td><td>${escapeHtml(event.title)}</td></tr>
            <tr><td><strong>Category</strong></td><td>${escapeHtml(event.category || '—')}</td></tr>
            <tr><td><strong>Address</strong></td><td>${escapeHtml(event.address)}</td></tr>
            <tr><td><strong>Date</strong></td><td>${escapeHtml(dateStr)}</td></tr>
            <tr><td><strong>Submitted by</strong></td><td>${escapeHtml(submitterEmail)}</td></tr>
            <tr><td><strong>Event ID</strong></td><td>${escapeHtml(event.id)}</td></tr>
            <tr><td><strong>Client IP</strong></td><td>${escapeHtml(clientIp || 'unknown')}</td></tr>
          </table>
          ${event.images && event.images.length > 0
            ? `<p style="margin-top:16px"><strong>Photos (${event.images.length}):</strong></p>
               <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">
                 ${event.images.map((url) => `<img src="${escapeHtml(url)}" alt="event photo" style="width:160px;height:120px;object-fit:cover;border-radius:4px;border:1px solid #e4e4e7">`).join('')}
               </div>`
            : '<p style="margin-top:12px;color:#71717a"><em>No photos submitted.</em></p>'}
          <p style="margin-top:16px">
            To approve, open the sheet and set the <strong>approved</strong> column to <code>y</code> for this row.
            ${sheetUrl ? `<br/><a href="${sheetUrl}">Open Google Sheet</a>` : ''}
          </p>
        `,
      }),
    });
  } catch (e) {
    console.error('Failed to send admin notification for event', e);
  }
}

const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, body: 'ok' };
  }

  if (event.httpMethod === 'GET') {
    if (event.queryStringParameters?.admin === 'true') {
      const token = extractBearer(event);
      const user = token ? await verifySupabaseToken(token) : null;
      if (!user || !isAdmin(user)) return { statusCode: 403, body: 'Forbidden' };
      const events = await getAllEvents();
      return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(events) };
    }
    if (event.queryStringParameters?.mine === 'true') {
      const token = extractBearer(event);
      const user = token ? await verifySupabaseToken(token) : null;
      if (!user) return { statusCode: 401, body: 'Unauthorized' };
      const events = await getMyEvents(user.id);
      return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(events) };
    }
    // Single event by ID
    const eventId = event.queryStringParameters?.id;
    if (eventId) {
      const events = await getEvents();
      const found = events.find((e) => e.id === eventId);
      if (!found) {
        return {
          statusCode: 404,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          body: JSON.stringify({ error: 'Event not found' }),
        };
      }
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json', ...PUBLIC_CACHE_HEADERS },
        body: JSON.stringify(found),
      };
    }
    const events = await getEvents();
    return { statusCode: 200, headers: { 'Content-Type': 'application/json', ...PUBLIC_CACHE_HEADERS }, body: JSON.stringify(events) };
  }

  if (event.httpMethod === 'POST') {
    const clientIp = getClientIp(event);
    if (isBlockedIp(clientIp)) {
      console.warn(`Blocked event submission from IP: ${clientIp}`);
      return { statusCode: 403, body: 'Forbidden' };
    }

    const token = extractBearer(event);
    if (!token) return { statusCode: 401, body: 'Unauthorized' };

    if (!process.env.VITE_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return { statusCode: 500, body: 'Server misconfiguration' };
    }

    const user = await verifySupabaseToken(token);
    if (!user) return { statusCode: 401, body: 'Unauthorized' };

    if (!event.body) return { statusCode: 400, body: 'Missing body' };
    if (event.body.length > 1_000_000) return { statusCode: 413, body: 'Request body too large' };

    try {
      const parsed = JSON.parse(event.body);
      const { id: clientId, title, description, address, lat, lng, startDate, endDate, startTime, endTime, category, websiteUrl, cost, images } = parsed;

      const normalizedStartDate = normalizeIsoDate(startDate);
      const normalizedEndDate = endDate ? normalizeIsoDate(endDate) : normalizedStartDate;

      const fieldError = validateEventFields({ clientId, title, description, address, lat, lng, startTime, endTime, images, category, websiteUrl, cost });
      if (fieldError) return { statusCode: 400, body: fieldError };
      if (!normalizedStartDate) return { statusCode: 400, body: 'Invalid or missing startDate' };
      if (endDate && !normalizedEndDate) {
        return { statusCode: 400, body: 'Invalid endDate' };
      }
      if (normalizedEndDate && normalizedEndDate < normalizedStartDate) {
        return { statusCode: 400, body: 'End date cannot be before start date' };
      }

      const sheetDoc = await initGoogleSheets();
      if (!sheetDoc) return { statusCode: 503, body: 'Sheet unavailable' };

      const sheet = getEventsSheet(sheetDoc);
      const limited = await isRateLimited(sheet, user.id);
      if (limited) {
        return { statusCode: 429, body: 'You have submitted too many events today. Please try again tomorrow.' };
      }

      const newEvent: Event = {
        id: clientId || crypto.randomUUID(),
        title,
        description,
        address,
        lat,
        lng,
        startDate: normalizedStartDate,
        endDate: normalizedEndDate || normalizedStartDate,
        startTime,
        endTime,
        category: category || undefined,
        websiteUrl: websiteUrl || undefined,
        cost: cost || undefined,
        createdAt: new Date().toISOString(),
        images: Array.isArray(images) ? images : [],
        userId: user.id,
        email: user.email || undefined,
        zip: extractZip(address),
        approved: '',
      };

      await sheet.addRow(
        { ...newEvent, images: JSON.stringify(newEvent.images ?? []) } as any,
        { raw: true } as any
      );

      if (user.email) {
        sendConfirmationEmail(user.email, newEvent).catch(() => {});
        sendAdminNotification(user.email, newEvent, clientIp).catch(() => {});
      }

      return { statusCode: 201, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newEvent) };
    } catch (error: any) {
      console.error('Error adding event:', error);
      return { statusCode: 500, body: 'Failed to add event' };
    }
  }

  if (event.httpMethod === 'PUT') {
    const token = extractBearer(event);
    if (!token) return { statusCode: 401, body: 'Unauthorized' };
    const user = await verifySupabaseToken(token);
    if (!user) return { statusCode: 401, body: 'Unauthorized' };

    const id = event.queryStringParameters?.id;
    if (!id) return { statusCode: 400, body: 'Missing event id' };
    if (!event.body) return { statusCode: 400, body: 'Missing body' };
    if (event.body.length > 1_000_000) return { statusCode: 413, body: 'Request body too large' };

    try {
      const { title, description, address, lat, lng, startDate, endDate, startTime, endTime, category, websiteUrl, cost, images } = JSON.parse(event.body);

      const normalizedStartDate = normalizeIsoDate(startDate);
      const normalizedEndDate = endDate ? normalizeIsoDate(endDate) : normalizedStartDate;

      const fieldError = validateEventFields({ title, description, address, lat, lng, startTime, endTime, images, category, websiteUrl, cost });
      if (fieldError) return { statusCode: 400, body: fieldError };
      if (!normalizedStartDate) return { statusCode: 400, body: 'Invalid or missing startDate' };
      if (endDate && !normalizedEndDate) return { statusCode: 400, body: 'Invalid endDate' };
      if (normalizedEndDate && normalizedEndDate < normalizedStartDate) {
        return { statusCode: 400, body: 'End date cannot be before start date' };
      }

      const sheetDoc = await initGoogleSheets();
      if (!sheetDoc) return { statusCode: 503, body: 'Sheet unavailable' };

      const sheet = getEventsSheet(sheetDoc);
      const row = await findRowById(sheet, id);
      if (!row) return { statusCode: 404, body: 'Event not found' };
      if (row.get('userId') !== user.id) return { statusCode: 403, body: 'Forbidden' };

      row.assign({
        title,
        description,
        address,
        lat: String(lat),
        lng: String(lng),
        startDate: normalizedStartDate,
        endDate: normalizedEndDate || normalizedStartDate,
        startTime: startTime || '',
        endTime: endTime || '',
        category: category || '',
        websiteUrl: websiteUrl || '',
        cost: cost || '',
        images: JSON.stringify(Array.isArray(images) ? images : []),
        zip: extractZip(address),
        approved: '',
      });
      await row.save({ raw: true } as any);

      const updated: Event = {
        id,
        title,
        description,
        address,
        lat: parseFloat(String(lat)),
        lng: parseFloat(String(lng)),
        startDate: normalizedStartDate,
        endDate: normalizedEndDate || normalizedStartDate,
        startTime,
        endTime,
        category: category || undefined,
        websiteUrl: websiteUrl || undefined,
        cost: cost || undefined,
        createdAt: row.get('createdAt'),
        images: Array.isArray(images) ? images : [],
        userId: user.id,
        zip: extractZip(address),
      };

      return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updated) };
    } catch (error: any) {
      console.error('Error updating event:', error);
      return { statusCode: 500, body: 'Failed to update event' };
    }
  }

  if (event.httpMethod === 'PATCH') {
    const token = extractBearer(event);
    if (!token) return { statusCode: 401, body: 'Unauthorized' };
    const user = await verifySupabaseToken(token);
    if (!user) return { statusCode: 401, body: 'Unauthorized' };

    const id = event.queryStringParameters?.id;
    if (!id) return { statusCode: 400, body: 'Missing event id' };
    if (!event.body) return { statusCode: 400, body: 'Missing body' };

    const action = event.queryStringParameters?.action;
    if (action === 'approve' || action === 'reject') {
      if (!isAdmin(user)) return { statusCode: 403, body: 'Forbidden' };
      try {
        const { notes } = JSON.parse(event.body);
        const sheetDoc = await initGoogleSheets();
        if (!sheetDoc) return { statusCode: 503, body: 'Sheet unavailable' };
        const sheet = getEventsSheet(sheetDoc);
        const row = await findRowById(sheet, id);
        if (!row) return { statusCode: 404, body: 'Event not found' };
        row.assign({ approved: action === 'approve' ? 'y' : 'n', approvalNotes: notes || '' });
        await row.save({ raw: true } as any);
        return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true }) };
      } catch (error: any) {
        return { statusCode: 500, body: 'Failed to update approval' };
      }
    }

    return { statusCode: 400, body: 'Unknown action' };
  }

  if (event.httpMethod === 'DELETE') {
    const token = extractBearer(event);
    if (!token) return { statusCode: 401, body: 'Unauthorized' };
    const user = await verifySupabaseToken(token);
    if (!user) return { statusCode: 401, body: 'Unauthorized' };

    const id = event.queryStringParameters?.id;
    if (!id) return { statusCode: 400, body: 'Missing event id' };

    try {
      const sheetDoc = await initGoogleSheets();
      if (!sheetDoc) return { statusCode: 503, body: 'Sheet unavailable' };

      const sheet = getEventsSheet(sheetDoc);
      const row = await findRowById(sheet, id);
      if (!row) return { statusCode: 404, body: 'Event not found' };
      if (row.get('userId') !== user.id) return { statusCode: 403, body: 'Forbidden' };

      await row.delete();
      return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true }) };
    } catch (error: any) {
      console.error('Error deleting event:', error);
      return { statusCode: 500, body: 'Failed to delete event' };
    }
  }

  return { statusCode: 405, body: 'Method not allowed' };
};

export { handler };
