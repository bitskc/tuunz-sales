import { Handler } from '@netlify/functions';
import { GoogleSpreadsheet } from 'google-spreadsheet';
import { JWT } from 'google-auth-library';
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
}

const TIME_FORMATS = ['HH:mm', 'H:mm', 'h:mm a', 'hh:mm a'];

let doc: GoogleSpreadsheet | null = null;
const inMemorySales: GarageSale[] = [];

async function initGoogleSheets() {
  if (doc) return doc;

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

    doc = new GoogleSpreadsheet(sheetId, serviceAccountAuth);
    await doc.loadInfo();
    return doc;
  } catch (error) {
    console.error('Failed to initialize Google Sheets:', error);
    doc = null;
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

  const endDateTime =
    parseTimeOnDate(endDate, sale.endTime) ||
    (isValid(parseISO(endDate)) ? endOfDay(parseISO(endDate)) : null);
  return endDateTime ? endDateTime >= now : true;
}

async function getSales(): Promise<GarageSale[]> {
  const sheetDoc = await initGoogleSheets();
  if (!sheetDoc) return [...createMockSales(), ...inMemorySales];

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
      startDate: row.get('startDate') || row.get('date'),
      endDate: row.get('endDate') || row.get('date'),
      startTime: row.get('startTime') || row.get('time'),
      endTime: row.get('endTime') || row.get('time'),
      createdAt: row.get('createdAt'),
    }));
  } catch (error) {
    console.error('Error fetching sales:', error);
    return [...createMockSales(), ...inMemorySales];
  }
}

async function saveSale(sale: GarageSale) {
  const sheetDoc = await initGoogleSheets();
  if (!sheetDoc) {
    throw new Error('Google Sheets is not configured. Cannot save listing.');
  }

  const sheet = sheetDoc.sheetsByIndex[0];

  // Detect actual column headers so we write to the right columns.
  // Sheets may use either "date"/"time" or "startDate"/"endDate"/"startTime"/"endTime".
  await sheet.loadHeaderRow();
  const headers = sheet.headerValues.map((h) => h.toLowerCase());

  const rowData: Record<string, string | number> = {
    id: sale.id,
    title: sale.title,
    description: sale.description,
    address: sale.address,
    lat: sale.lat,
    lng: sale.lng,
    createdAt: sale.createdAt,
  };

  if (headers.includes('startdate')) {
    rowData.startDate = sale.startDate;
    rowData.endDate = sale.endDate || sale.startDate;
    rowData.startTime = sale.startTime || '';
    rowData.endTime = sale.endTime || '';
  } else {
    // Legacy "date"/"time" columns
    rowData.date = sale.startDate;
    rowData.time = sale.startTime || '';
  }

  await sheet.addRow(rowData);
}

const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, body: 'ok' };
  }

  if (event.httpMethod === 'GET') {
    // Debug mode: ?debug=1 returns raw sheet data for troubleshooting
    if (event.queryStringParameters?.debug === '1') {
      try {
        const sheetDoc = await initGoogleSheets();
        if (!sheetDoc) return { statusCode: 200, body: JSON.stringify({ error: 'No sheet connection' }) };
        const sheet = sheetDoc.sheetsByIndex[0];
        await sheet.loadHeaderRow();
        const rows = await sheet.getRows();
        const raw = rows.map((row) => {
          const obj: Record<string, string> = {};
          for (const h of sheet.headerValues) {
            obj[h] = row.get(h) ?? '';
          }
          return obj;
        });
        return {
          statusCode: 200,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ headers: sheet.headerValues, rowCount: rows.length, rows: raw }),
        };
      } catch (e: any) {
        return { statusCode: 500, body: JSON.stringify({ error: e.message }) };
      }
    }

    const sales = await getSales();
    const active = sales.filter(isSaleActive);
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(active),
    };
  }

  if (event.httpMethod === 'POST') {
    // Netlify's automatic clientContext.user population can be unreliable,
    // so fall back to manually decoding the JWT from the Authorization header.
    let user = (event as any).clientContext?.user;
    if (!user) {
      const authHeader = event.headers?.authorization || event.headers?.Authorization;
      if (authHeader?.startsWith('Bearer ')) {
        try {
          const token = authHeader.slice(7);
          const payloadB64 = token.split('.')[1];
          if (payloadB64) {
            const payload = JSON.parse(Buffer.from(payloadB64, 'base64').toString());
            if (payload.sub) {
              user = { sub: payload.sub, email: payload.email };
            }
          }
        } catch (e) {
          console.error('Failed to decode JWT:', e);
        }
      }
    }
    if (!user) {
      return { statusCode: 401, body: 'Unauthorized' };
    }

    if (!event.body) {
      return { statusCode: 400, body: 'Missing body' };
    }

    try {
      const parsed = JSON.parse(event.body);
      const {
        title,
        description,
        address,
        lat,
        lng,
        startDate,
        endDate,
        startTime,
        endTime,
      } = parsed;

      if (!title || !description || !address || lat === undefined || lng === undefined || !startDate) {
        return { statusCode: 400, body: 'Missing required fields' };
      }

      const newSale: GarageSale = {
        id: crypto.randomUUID(),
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
