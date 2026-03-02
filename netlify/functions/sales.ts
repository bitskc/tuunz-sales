import { Handler } from '@netlify/functions';
import { GoogleSpreadsheet } from 'google-spreadsheet';
import { JWT } from 'google-auth-library';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import { addDays, endOfDay, format, isValid, parse, parseISO } from 'date-fns';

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
}

const TIME_FORMATS = ['HH:mm', 'H:mm', 'h:mm a', 'hh:mm a'];

const EXPECTED_HEADERS = ['id', 'title', 'description', 'address', 'lat', 'lng', 'startDate', 'endDate', 'startTime', 'endTime', 'createdAt', 'images'];

async function initGoogleSheets() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY;
  const sheetId = process.env.GOOGLE_SPREADSHEET_ID;

  if (!email || !key || !sheetId) {
    console.warn('Google Sheets credentials not found. Using mock data.');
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
    const sheet = doc.sheetsByIndex[0];
    await sheet.loadHeaderRow();
    const currentHeaders = sheet.headerValues;
    const hasCorrectHeaders = EXPECTED_HEADERS.every((h) =>
      currentHeaders.includes(h)
    );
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

function parseTimeOnDate(dateStr: string, timeStr?: string): Date | null {
  const baseDate = parseISO(dateStr);
  if (!isValid(baseDate)) return null;
  if (!timeStr) return null;

  const normalized = timeStr.trim().toUpperCase();
  for (const timeFormat of TIME_FORMATS) {
    const dt = parse(`${dateStr} ${normalized}`, `yyyy-MM-dd ${timeFormat}`, new Date());
    if (isValid(dt)) return dt;
  }
  return null;
}

function isSaleActive(sale: GarageSale): boolean {
  const now = new Date();
  const endDate = sale.endDate || sale.startDate;
  const parsed = parseISO(endDate);
  if (!isValid(parsed)) return true;
  return endOfDay(parsed) >= now;
}

async function getSales(): Promise<GarageSale[]> {
  const sheetDoc = await initGoogleSheets();
  if (!sheetDoc) return createMockSales();

  try {
    const sheet = sheetDoc.sheetsByIndex[0];
    const rows = await sheet.getRows();
    return rows.map((row) => ({
      id: row.get('id'),
      title: row.get('title'),
      description: row.get('description'),
      address: row.get('address'),
      lat: parseFloat(row.get('lat')),
      lng: parseFloat(row.get('lng')),
      startDate: row.get('startDate'),
      endDate: row.get('endDate'),
      startTime: row.get('startTime'),
      endTime: row.get('endTime'),
      createdAt: row.get('createdAt'),
      images: (() => { try { return JSON.parse(row.get('images') || '[]'); } catch { return []; } })(),
    }));
  } catch (error) {
    console.error('Error fetching sales:', error);
    return createMockSales();
  }
}

async function saveSale(sale: GarageSale) {
  const sheetDoc = await initGoogleSheets();
  if (!sheetDoc) {
    throw new Error('Google Sheets is not configured. Cannot save listing.');
  }

  const sheet = sheetDoc.sheetsByIndex[0];
  await sheet.addRow({ ...sale, images: JSON.stringify(sale.images ?? []) } as any);
}

const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, body: 'ok' };
  }

  if (event.httpMethod === 'GET') {
    const sales = await getSales();
    const active = sales.filter(isSaleActive);
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(active),
    };
  }

  if (event.httpMethod === 'POST') {
    const authHeader = event.headers?.authorization || event.headers?.Authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return { statusCode: 401, body: 'Unauthorized' };
    }

    const token = authHeader.slice(7);
    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error('Missing Supabase env vars on server');
      return { statusCode: 500, body: 'Server misconfiguration' };
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: { user }, error: authErr } = await adminClient.auth.getUser(token);
    if (authErr || !user) {
      return { statusCode: 401, body: 'Unauthorized' };
    }

    if (!event.body) {
      return { statusCode: 400, body: 'Missing body' };
    }

    try {
      const parsed = JSON.parse(event.body);
      const {
        id: clientId,
        title,
        description,
        address,
        lat,
        lng,
        startDate,
        endDate,
        startTime,
        endTime,
        images,
      } = parsed;

      if (!title || !description || !address || lat === undefined || lng === undefined || !startDate) {
        return { statusCode: 400, body: 'Missing required fields' };
      }

      const newSale: GarageSale = {
        id: clientId || crypto.randomUUID(),
        title,
        description,
        address,
        lat,
        lng,
        startDate,
        endDate: endDate || startDate,
        startTime,
        endTime,
        createdAt: new Date().toISOString(),
        images: Array.isArray(images) ? images : [],
      };

      await saveSale(newSale);

      return {
        statusCode: 201,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSale),
      };
    } catch (error: any) {
      console.error('Error adding sale:', error);
      return { statusCode: 500, body: error?.message || 'Failed to add sale' };
    }
  }

  return { statusCode: 405, body: 'Method not allowed' };
};

export { handler };
