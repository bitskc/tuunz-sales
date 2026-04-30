import { Handler } from '@netlify/functions';

const BASE_URL = 'https://nominatim.openstreetmap.org/search';
const MAX_GEOCODE_QUERY_LENGTH = 300;

const NO_STORE = { 'Cache-Control': 'no-store' };
const PUBLIC_CACHE = {
  'Cache-Control': 'public, max-age=86400, stale-while-revalidate=3600',
  'Netlify-CDN-Cache-Control': 'public, max-age=86400, stale-while-revalidate=3600',
};

export interface Suggestion {
  label: string;
  fullLabel: string;
  lat: string;
  lon: string;
}

function buildLabel(addr: Record<string, string> | undefined, displayName: string): string {
  if (!addr) return displayName;
  const parts: string[] = [];
  const house = [addr.house_number, addr.road].filter(Boolean).join(' ');
  if (house) parts.push(house);
  const city = addr.city || addr.town || addr.village || addr.hamlet;
  if (city) parts.push(city);
  if (addr.state) parts.push(addr.state);
  if (addr.postcode) parts.push(addr.postcode);
  return parts.length >= 2 ? parts.join(', ') : displayName;
}

const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, body: 'ok' };

  const raw = event.queryStringParameters?.q ?? '';
  const q = raw.trim();

  if (!q) {
    return { statusCode: 400, headers: NO_STORE, body: 'Query is required' };
  }
  if (q.length > MAX_GEOCODE_QUERY_LENGTH) {
    return { statusCode: 400, headers: NO_STORE, body: 'Query too long' };
  }

  try {
    const url = `${BASE_URL}?format=json&addressdetails=1&limit=5&countrycodes=us&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'TuunzGarageSales/1.0' },
    });
    const data = (await res.json()) as any[];
    const suggestions: Suggestion[] = data.map((item) => ({
      label: buildLabel(item.address, item.display_name),
      fullLabel: item.display_name,
      lat: item.lat,
      lon: item.lon,
    }));
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', ...PUBLIC_CACHE },
      body: JSON.stringify(suggestions),
    };
  } catch (error) {
    console.error('Geocode failed', error);
    return { statusCode: 500, headers: NO_STORE, body: 'Geocoding failed' };
  }
};

export { handler };
