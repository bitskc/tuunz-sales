import { Handler, HandlerEvent } from '@netlify/functions';
import { GoogleSpreadsheet } from 'google-spreadsheet';
import { JWT } from 'google-auth-library';
import { createClient, User } from '@supabase/supabase-js';
import crypto from 'crypto';
import { addDays, format, isValid, parseISO } from 'date-fns';

export interface GarageSale {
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
  createdAt: string;
  images?: string[];
  userId?: string;
  email?: string;
  zip?: string;
  liveStatus?: string;
  approved?: string;
  approvalNotes?: string;
}

const EXPECTED_HEADERS = ['id', 'title', 'description', 'address', 'lat', 'lng', 'startDate', 'endDate', 'startTime', 'endTime', 'createdAt', 'images', 'userId', 'email', 'liveStatus', 'approved', 'approvalNotes', 'zip'];

const SHEET_TITLE = 'sales';

/** Shared cache headers for all public (unauthenticated) GET responses. */
const PUBLIC_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
  'Netlify-CDN-Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
} as const;

// --- Input validation ---

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HHMM_REGEX = /^\d{2}:\d{2}$/;
const MAX_IMAGES = 4;

/**
 * Validates fields common to both POST and PUT sale handlers.
 * `clientId` is only checked on POST (omit the key on PUT).
 * Returns a human-readable error string, or null if all fields pass.
 */
function validateSaleFields({
  clientId,
  title,
  description,
  address,
  lat,
  lng,
  startTime,
  endTime,
  images,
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
    console.warn('Google Sheets credentials not found. Set ALLOW_MOCK_DATA=1 to enable mock data in dev.');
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

    // Ensure the sheet has the correct headers
    // Fall back to first sheet if no tab matches SHEET_TITLE
    const sheet = doc.sheetsByTitle[SHEET_TITLE] ?? doc.sheetsByIndex[0];
    await sheet.loadHeaderRow();
    const currentHeaders = sheet.headerValues;
    const hasCorrectHeaders = EXPECTED_HEADERS.every((h) => currentHeaders.includes(h));
    if (!hasCorrectHeaders) {
      console.log('Setting up correct sheet headers. Current:', currentHeaders);
      await sheet.setHeaderRow(EXPECTED_HEADERS);
    }

    return doc;
  } catch (error) {
    console.error('Failed to initialize Google Sheets:', error);
    return null;
  }
}

function getSalesSheet(doc: GoogleSpreadsheet) {
  return doc.sheetsByTitle[SHEET_TITLE] ?? doc.sheetsByIndex[0];
}

async function findRowById(sheet: any, id: string) {
  const rows = await sheet.getRows();
  return rows.find((r: any) => r.get('id') === id) ?? null;
}

function createMockSales(): GarageSale[] {
  const now = new Date();
  const day1 = format(addDays(now, 1), 'yyyy-MM-dd');
  const day2 = format(addDays(now, 2), 'yyyy-MM-dd');
  const day3 = format(addDays(now, 3), 'yyyy-MM-dd');

  return [
    {
      id: 'mock-1',
      title: 'Huge Multi-Family Garage Sale',
      description: 'Furniture, clothes, electronics, and more!',
      address: '123 Main St, Anytown, USA',
      lat: 37.7749,
      lng: -122.4194,
      startDate: day1,
      endDate: day1,
      startTime: '08:00',
      endTime: '14:00',
      createdAt: now.toISOString(),
    },
    {
      id: 'mock-2',
      title: 'Neighborhood Moving Sale',
      description: 'Tools, garden equipment, and kitchenware.',
      address: '456 Oak Ave, Anytown, USA',
      lat: 37.7849,
      lng: -122.4094,
      startDate: day2,
      endDate: day3,
      startTime: '09:00',
      endTime: '16:00',
      createdAt: now.toISOString(),
    },
  ];
}

function extractZip(address: string): string {
  const match = address.match(/\b(\d{5})(?:-\d{4})?\b/);
  return match ? match[1] : '';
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
 * Returns a copy of a GarageSale containing only the fields safe for public
 * consumption. Intentionally omits email, userId, approved, and approvalNotes.
 */
function toPublicSale(sale: GarageSale): GarageSale {
  return {
    id: sale.id,
    title: sale.title,
    description: sale.description,
    address: sale.address,
    lat: sale.lat,
    lng: sale.lng,
    startDate: sale.startDate,
    endDate: sale.endDate,
    startTime: sale.startTime,
    endTime: sale.endTime,
    createdAt: sale.createdAt,
    images: sale.images,
    zip: sale.zip,
    liveStatus: sale.liveStatus,
    // email, userId, approved, approvalNotes intentionally omitted
  };
}


function rowToSale(row: any): GarageSale {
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
    startTime: row.get('startTime'),
    endTime: row.get('endTime'),
    createdAt: row.get('createdAt'),
    images: (() => { try { return JSON.parse(row.get('images') || '[]'); } catch { return []; } })(),
    userId: row.get('userId') || undefined,
    email: row.get('email') || undefined,
    zip: row.get('zip') || undefined,
    liveStatus: row.get('liveStatus') || undefined,
    approved: row.get('approved') || undefined,
    approvalNotes: row.get('approvalNotes') || undefined,
  };
}

async function getSales(): Promise<GarageSale[]> {
  const sheetDoc = await initGoogleSheets();
  if (!sheetDoc) {
    if (process.env.ALLOW_MOCK_DATA === '1') return createMockSales();
    console.error('Google Sheets unavailable and mock data disabled');
    return [];
  }

  const today = toChicagoDateString();

  try {
    const sheet = getSalesSheet(sheetDoc);
    const rows = await sheet.getRows();
    return rows
      .filter((row) => {
        if (row.get('approved') !== 'y') return false;
        const endDate = normalizeIsoDate(row.get('endDate')) || normalizeIsoDate(row.get('startDate'));
        if (!endDate) return false;
        return endDate >= today;
      })
      .map((row) => toPublicSale(rowToSale(row)));
  } catch (error) {
    console.error('Error fetching sales:', error);
    if (process.env.ALLOW_MOCK_DATA === '1') return createMockSales();
    return [];
  }
}

function isAdmin(user: { id: string }): boolean {
  const ids = (process.env.ADMIN_USER_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return ids.includes(user.id);
}

async function getAllListings(): Promise<GarageSale[]> {
  const sheetDoc = await initGoogleSheets();
  if (!sheetDoc) return [];
  try {
    const sheet = getSalesSheet(sheetDoc);
    const rows = await sheet.getRows();
    return rows.filter((row: any) => row.get('id')).map(rowToSale);
  } catch (error) {
    console.error('Error fetching all listings:', error);
    return [];
  }
}

async function getMyListings(userId: string): Promise<GarageSale[]> {
  const sheetDoc = await initGoogleSheets();
  if (!sheetDoc) return [];

  try {
    const sheet = getSalesSheet(sheetDoc);
    const rows = await sheet.getRows();
    return rows.filter((row) => row.get('userId') === userId).map(rowToSale);
  } catch (error) {
    console.error('Error fetching my listings:', error);
    return [];
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}


// --- IP / rate-limit helpers ---

function getClientIp(event: HandlerEvent): string {
  // Netlify sets x-nf-client-connection-ip as the verified client IP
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

async function sendConfirmationEmail(email: string, sale: GarageSale) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    console.warn('RESEND_API_KEY not set — skipping confirmation email');
    return;
  }
  try {
    const dateStr = sale.startDate === sale.endDate || !sale.endDate
      ? sale.startDate
      : `${sale.startDate} – ${sale.endDate}`;
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: 'Tuunz <noreply@email.tuunz.com>',
        to: email,
        subject: 'Your garage sale listing has been submitted!',
        html: `
          <p>Hi there,</p>
          <p>We received your garage sale listing: <strong>${escapeHtml(sale.title)}</strong></p>
          <p><strong>Address:</strong> ${escapeHtml(sale.address)}<br/>
          <strong>Date:</strong> ${escapeHtml(dateStr)}</p>
          <p>Your listing is pending review. Once approved, it will appear on <a href="https://sales.tuunz.com">sales.tuunz.com</a>.</p>
          <p>View your listing (available once approved): <a href="https://sales.tuunz.com/sale/${sale.id}">https://sales.tuunz.com/sale/${sale.id}</a></p>
          <p>Thanks for posting!</p>
          <p>— The Tuunz Team</p>
        `,
      }),
    });
  } catch (e) {
    console.error('Failed to send confirmation email', e);
  }
}

async function sendAdminNotification(submitterEmail: string, sale: GarageSale, clientIp: string) {
  const resendKey = process.env.RESEND_API_KEY;
  const adminEmails = (process.env.ADMIN_NOTIFICATION_EMAIL ?? '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  if (!resendKey || adminEmails.length === 0) {
    console.warn('Admin notification skipped: RESEND_API_KEY or ADMIN_NOTIFICATION_EMAIL not set');
    return;
  }
  const dateStr = sale.startDate === sale.endDate || !sale.endDate
    ? sale.startDate
    : `${sale.startDate} – ${sale.endDate}`;
  const sheetUrl = process.env.GOOGLE_SPREADSHEET_ID
    ? `https://docs.google.com/spreadsheets/d/${process.env.GOOGLE_SPREADSHEET_ID}`
    : null;

  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: 'Tuunz <noreply@email.tuunz.com>',
        to: adminEmails,
        subject: `New listing pending approval: ${sale.title.replace(/[\r\n]/g, ' ')}`,
        html: `
          <p><strong>New garage sale listing submitted and awaiting approval.</strong></p>
          <table cellpadding="6" style="border-collapse:collapse">
            <tr><td><strong>Title</strong></td><td>${escapeHtml(sale.title)}</td></tr>
            <tr><td><strong>Address</strong></td><td>${escapeHtml(sale.address)}</td></tr>
            <tr><td><strong>Date</strong></td><td>${escapeHtml(dateStr)}</td></tr>
            <tr><td><strong>Submitted by</strong></td><td>${escapeHtml(submitterEmail)}</td></tr>
            <tr><td><strong>Listing ID</strong></td><td>${escapeHtml(sale.id)}</td></tr>
            <tr><td><strong>Client IP</strong></td><td>${escapeHtml(clientIp || 'unknown')}</td></tr>
          </table>
          ${sale.images && sale.images.length > 0
            ? `<p style="margin-top:16px"><strong>Photos (${sale.images.length}):</strong></p>
               <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">
                 ${sale.images.map((url) => `<img src="${escapeHtml(url)}" alt="listing photo" style="width:160px;height:120px;object-fit:cover;border-radius:4px;border:1px solid #e4e4e7">`).join('')}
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
    console.error('Failed to send admin notification', e);
  }
}

async function saveSale(sale: GarageSale, sheetDoc: Awaited<ReturnType<typeof initGoogleSheets>>) {
  if (!sheetDoc) {
    throw new Error('Google Sheets is not configured. Cannot save listing.');
  }

  const sheet = getSalesSheet(sheetDoc);
  await sheet.addRow(
    { ...sale, images: JSON.stringify(sale.images ?? []) } as any,
    { raw: true } as any
  );
}

const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, body: 'ok' };
  }

  if (event.httpMethod === 'GET') {
    if (event.queryStringParameters?.admin_check === 'true') {
      const token = extractBearer(event);
      const user = token ? await verifySupabaseToken(token) : null;
      if (!user || !isAdmin(user)) return { statusCode: 403, body: 'Forbidden' };
      return { statusCode: 200, body: 'ok' };
    }
    if (event.queryStringParameters?.admin === 'true') {
      const token = extractBearer(event);
      const user = token ? await verifySupabaseToken(token) : null;
      if (!user || !isAdmin(user)) return { statusCode: 403, body: 'Forbidden' };
      const listings = await getAllListings();
      return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(listings) };
    }
    if (event.queryStringParameters?.mine === 'true') {
      const token = extractBearer(event);
      const user = token ? await verifySupabaseToken(token) : null;
      if (!user) return { statusCode: 401, body: 'Unauthorized' };
      const listings = await getMyListings(user.id);
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(listings),
      };
    }
    // Single sale by ID
    const saleId = event.queryStringParameters?.id;
    if (saleId) {
      const sales = await getSales();
      const sale = sales.find((s) => s.id === saleId);
      if (!sale) return { statusCode: 404, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify({ error: 'Sale not found' }) };
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json', ...PUBLIC_CACHE_HEADERS },
        body: JSON.stringify(sale),
      };
    }
    // Public: return only approved sales
    const sales = await getSales();
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', ...PUBLIC_CACHE_HEADERS },
      body: JSON.stringify(sales),
    };
  }

  if (event.httpMethod === 'POST') {
    // IP blocklist check — reject before any auth work
    const clientIp = getClientIp(event);
    if (isBlockedIp(clientIp)) {
      console.warn(`Blocked submission from IP: ${clientIp}`);
      return { statusCode: 403, body: 'Forbidden' };
    }

    const token = extractBearer(event);
    if (!token) return { statusCode: 401, body: 'Unauthorized' };

    if (!process.env.VITE_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      console.error('Missing Supabase env vars on server');
      return { statusCode: 500, body: 'Server misconfiguration' };
    }

    const user = await verifySupabaseToken(token);
    if (!user) return { statusCode: 401, body: 'Unauthorized' };

    if (!event.body) return { statusCode: 400, body: 'Missing body' };
    if (event.body.length > 1_000_000) return { statusCode: 413, body: 'Request body too large' };

    try {
      const parsed = JSON.parse(event.body);
      const { id: clientId, title, description, address, lat, lng, startDate, endDate, startTime, endTime, images } = parsed;

      const normalizedStartDate = normalizeIsoDate(startDate);
      const normalizedEndDate = endDate ? normalizeIsoDate(endDate) : normalizedStartDate;

      const fieldError = validateSaleFields({ clientId, title, description, address, lat, lng, startTime, endTime, images });
      if (fieldError) return { statusCode: 400, body: fieldError };
      if (!normalizedStartDate) return { statusCode: 400, body: 'Invalid or missing startDate' };
      if (endDate && !normalizedEndDate) {
        return { statusCode: 400, body: 'Invalid endDate' };
      }
      if (normalizedEndDate && normalizedEndDate < normalizedStartDate) {
        return { statusCode: 400, body: 'End date cannot be before start date' };
      }

      // Per-user rate limit check (sheet initialised once and reused for saveSale)
      const sheetDoc = await initGoogleSheets();
      if (!sheetDoc) {
        return { statusCode: 503, body: 'Sheet unavailable' };
      }
      const limited = await isRateLimited(getSalesSheet(sheetDoc), user.id);
      if (limited) {
        return { statusCode: 429, body: 'You have submitted too many listings today. Please try again tomorrow.' };
      }

      const newSale: GarageSale = {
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
        createdAt: new Date().toISOString(),
        images: Array.isArray(images) ? images : [],
        userId: user.id,
        email: user.email || undefined,
        zip: extractZip(address),
        liveStatus: undefined,
        approved: '',
      };

      await saveSale(newSale, sheetDoc);
      if (user.email) {
        sendConfirmationEmail(user.email, newSale).catch(() => {});
        sendAdminNotification(user.email, newSale, clientIp).catch(() => {});
      }

      return {
        statusCode: 201,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSale),
      };
    } catch (error: any) {
      console.error('Error adding sale:', error);
      return { statusCode: 500, body: 'Failed to add sale' };
    }
  }

  if (event.httpMethod === 'PUT') {
    const token = extractBearer(event);
    if (!token) return { statusCode: 401, body: 'Unauthorized' };
    const user = await verifySupabaseToken(token);
    if (!user) return { statusCode: 401, body: 'Unauthorized' };

    const id = event.queryStringParameters?.id;
    if (!id) return { statusCode: 400, body: 'Missing sale id' };
    if (!event.body) return { statusCode: 400, body: 'Missing body' };
    if (event.body.length > 1_000_000) return { statusCode: 413, body: 'Request body too large' };

    try {
      const { title, description, address, lat, lng, startDate, endDate, startTime, endTime, images } = JSON.parse(event.body);

      const normalizedStartDate = normalizeIsoDate(startDate);
      const normalizedEndDate = endDate ? normalizeIsoDate(endDate) : normalizedStartDate;

      const fieldError = validateSaleFields({ title, description, address, lat, lng, startTime, endTime, images });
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

      const sheet = getSalesSheet(sheetDoc);
      const row = await findRowById(sheet, id);
      if (!row) return { statusCode: 404, body: 'Sale not found' };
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
        images: JSON.stringify(Array.isArray(images) ? images : []),
        zip: extractZip(address),
        approved: '',
      });
      await row.save({ raw: true } as any);

      const updated: GarageSale = {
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
        createdAt: row.get('createdAt'),
        images: Array.isArray(images) ? images : [],
        userId: user.id,
        zip: extractZip(address),
        liveStatus: row.get('liveStatus') || undefined,
      };

      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      };
    } catch (error: any) {
      console.error('Error updating sale:', error);
      return { statusCode: 500, body: 'Failed to update sale' };
    }
  }

  if (event.httpMethod === 'PATCH') {
    const token = extractBearer(event);
    if (!token) return { statusCode: 401, body: 'Unauthorized' };
    const user = await verifySupabaseToken(token);
    if (!user) return { statusCode: 401, body: 'Unauthorized' };

    const id = event.queryStringParameters?.id;
    if (!id) return { statusCode: 400, body: 'Missing sale id' };
    if (!event.body) return { statusCode: 400, body: 'Missing body' };

    // Admin: approve or reject
    const action = event.queryStringParameters?.action;
    if (action === 'approve' || action === 'reject') {
      if (!isAdmin(user)) return { statusCode: 403, body: 'Forbidden' };
      try {
        const { notes } = JSON.parse(event.body);
        const sheetDoc = await initGoogleSheets();
        if (!sheetDoc) return { statusCode: 503, body: 'Sheet unavailable' };
        const sheet = getSalesSheet(sheetDoc);
        const row = await findRowById(sheet, id);
        if (!row) return { statusCode: 404, body: 'Sale not found' };
        row.assign({ approved: action === 'approve' ? 'y' : 'n', approvalNotes: notes || '' });
        await row.save({ raw: true } as any);
        return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true }) };
      } catch (error: any) {
        return { statusCode: 500, body: 'Failed to update approval' };
      }
    }

    try {
      const { liveStatus } = JSON.parse(event.body);
      const validStatuses = ['opening-soon', 'open', 'busy', 'winding-down', 'closed', ''];
      if (liveStatus !== undefined && !validStatuses.includes(liveStatus)) {
        return { statusCode: 400, body: 'Invalid status value' };
      }

      const sheetDoc = await initGoogleSheets();
      if (!sheetDoc) return { statusCode: 503, body: 'Sheet unavailable' };

      const sheet = getSalesSheet(sheetDoc);
      const row = await findRowById(sheet, id);
      if (!row) return { statusCode: 404, body: 'Sale not found' };
      if (row.get('userId') !== user.id) return { statusCode: 403, body: 'Forbidden' };

      row.assign({ liveStatus: liveStatus || '' });
      await row.save({ raw: true } as any);

      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, liveStatus: liveStatus || undefined }),
      };
    } catch (error: any) {
      console.error('Error updating status:', error);
      return { statusCode: 500, body: 'Failed to update status' };
    }
  }

  if (event.httpMethod === 'DELETE') {
    const token = extractBearer(event);
    if (!token) return { statusCode: 401, body: 'Unauthorized' };
    const user = await verifySupabaseToken(token);
    if (!user) return { statusCode: 401, body: 'Unauthorized' };

    const id = event.queryStringParameters?.id;
    if (!id) return { statusCode: 400, body: 'Missing sale id' };

    try {
      const sheetDoc = await initGoogleSheets();
      if (!sheetDoc) return { statusCode: 503, body: 'Sheet unavailable' };

      const sheet = getSalesSheet(sheetDoc);
      const row = await findRowById(sheet, id);
      if (!row) return { statusCode: 404, body: 'Sale not found' };
      if (row.get('userId') !== user.id) return { statusCode: 403, body: 'Forbidden' };

      await row.delete();

      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: true }),
      };
    } catch (error: any) {
      console.error('Error deleting sale:', error);
      return { statusCode: 500, body: 'Failed to delete sale' };
    }
  }

  return { statusCode: 405, body: 'Method not allowed' };
};

export { handler };
