import { Handler } from '@netlify/functions';

const BASE_URL = 'https://nominatim.openstreetmap.org/search';

export interface Suggestion {
  label: string;
  lat: string;
  lon: string;
}

const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, body: 'ok' };

  const q = event.queryStringParameters?.q;
  if (!q) {
    return { statusCode: 400, body: 'Missing query' };
  }

  try {
    const url = `${BASE_URL}?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'TuunzGarageSales/1.0' },
    });
    const data = (await res.json()) as any[];
    const suggestions: Suggestion[] = data.map((item) => ({
      label: item.display_name,
      lat: item.lat,
      lon: item.lon,
    }));
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(suggestions),
    };
  } catch (error) {
    console.error('Geocode failed', error);
    return { statusCode: 500, body: 'Geocoding failed' };
  }
};

export { handler };
