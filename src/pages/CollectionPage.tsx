import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { GarageSale } from '../types';
import { MapPin, Calendar, Clock, Navigation, Heart, PlusCircle, Share2, Check, ArrowLeft } from 'lucide-react';
import { saleTimeDisplay, formatDateRange } from '../utils/sales';
import { setPageSeo } from '../utils/seo';
import { useIdentity } from '../identity';
import { useSavedSales } from '../hooks/useSavedSales';
import { getStatusBadge } from '../utils/liveStatus';

// Fix default Leaflet icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

function FitBounds({ sales }: { sales: GarageSale[] }) {
  const map = useMap();
  useEffect(() => {
    if (sales.length === 0) return;
    const bounds = L.latLngBounds(sales.map((s) => [s.lat, s.lng]));
    map.fitBounds(bounds, { padding: [40, 40] });
  }, [sales, map]);
  return null;
}

export function buildCollectionUrl(saleIds: string[]): string {
  return `${window.location.origin}/collection?ids=${saleIds.join(',')}`;
}

export async function shareCollection(saleIds: string[], count: number): Promise<boolean> {
  const url = buildCollectionUrl(saleIds);
  const text = `Check out ${count} garage sale${count !== 1 ? 's' : ''} on Tuunz!`;

  if (navigator.share) {
    try {
      await navigator.share({ title: 'Garage Sale Collection – Tuunz', text, url });
      return true;
    } catch (err: any) {
      if (err?.name === 'AbortError') return false;
    }
  }

  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
  return false;
}

export default function CollectionPage() {
  const [searchParams] = useSearchParams();
  const ids = useMemo(() => {
    const raw = searchParams.get('ids') || '';
    return raw.split(',').filter(Boolean);
  }, [searchParams]);

  const [allSales, setAllSales] = useState<GarageSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const { user, login } = useIdentity();
  const { toggleSave, isSaved } = useSavedSales();

  useEffect(() => {
    setPageSeo(
      'Garage Sale Collection – Tuunz',
      `Browse ${ids.length} garage sale${ids.length !== 1 ? 's' : ''} shared on Tuunz.`,
      `/collection?ids=${ids.join(',')}`
    );
  }, [ids]);

  useEffect(() => {
    fetch('/.netlify/functions/sales')
      .then((res) => res.json())
      .then((data: GarageSale[]) => {
        setAllSales(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const collectionSales = useMemo(
    () => allSales.filter((s) => ids.includes(s.id)),
    [allSales, ids]
  );

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-900" />
      </div>
    );
  }

  if (ids.length === 0 || collectionSales.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-zinc-500">No sales found in this collection.</p>
        <Link to="/cards" className="text-sm font-medium text-zinc-900 hover:underline flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Browse all sales
        </Link>
      </div>
    );
  }

  const defaultCenter: [number, number] = [collectionSales[0].lat, collectionSales[0].lng];

  return (
    <div className="flex-1 bg-zinc-50">
      {/* Header */}
      <div className="bg-white border-b border-zinc-200">
        <div className="max-w-5xl mx-auto px-4 py-6">
          <Link to="/cards" className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 mb-4">
            <ArrowLeft className="w-4 h-4" /> Browse all sales
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 mb-2">
            {collectionSales.length} Garage Sale{collectionSales.length !== 1 ? 's' : ''} Shared With You
          </h1>
          <p className="text-zinc-600 text-sm">
            Someone put together this collection of local garage sales on Tuunz. Browse below and plan your route!
          </p>
          <div className="flex flex-wrap gap-3 mt-4">
            <button
              type="button"
              onClick={async () => {
                await shareCollection(ids, collectionSales.length);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-zinc-300 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-green-600" /> : <Share2 className="w-4 h-4" />}
              {copied ? 'Link Copied!' : 'Share Collection'}
            </button>
          </div>
        </div>
      </div>

      {/* Map */}
      <div className="h-64 sm:h-80 relative">
        <MapContainer
          center={defaultCenter}
          zoom={12}
          scrollWheelZoom={true}
          style={{ position: 'absolute', inset: 0 }}
          className="z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitBounds sales={collectionSales} />
          {collectionSales.map((sale) => (
            <Marker key={sale.id} position={[sale.lat, sale.lng]}>
              <Popup>
                <strong>{sale.title}</strong><br />
                {sale.address}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* Sale cards */}
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {collectionSales.map((sale) => (
            <div
              key={sale.id}
              className="bg-white rounded-xl border border-zinc-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col"
            >
              {sale.images?.[0] && (
                <img src={sale.images[0]} alt={sale.title} className="w-full aspect-video object-cover" />
              )}
              <div className="p-5 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/sale/${sale.id}`}
                    className="font-bold text-lg mb-2 line-clamp-2 text-zinc-900 hover:underline"
                  >
                    {sale.title}
                  </Link>
                  <button
                    type="button"
                    onClick={() => user ? toggleSave(sale.id) : login()}
                    className="flex-shrink-0 p-1 -mt-1 -mr-1"
                    title={isSaved(sale.id) ? 'Remove from saved' : 'Save this sale'}
                  >
                    <Heart className={`w-5 h-5 ${isSaved(sale.id) ? 'fill-red-500 text-red-500' : 'text-zinc-300 hover:text-red-400'} transition-colors`} />
                  </button>
                </div>
                {(() => {
                  const badge = getStatusBadge(sale.liveStatus);
                  return badge ? (
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium mb-1 ${badge.className}`}>
                      {badge.icon} {badge.label}
                    </span>
                  ) : null;
                })()}
                <p className="text-zinc-600 text-sm mb-3 line-clamp-2">{sale.description}</p>
                <div className="space-y-1.5 text-sm text-zinc-500">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span className="line-clamp-2">{sale.address}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 flex-shrink-0" />
                    <span>{formatDateRange(sale)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 flex-shrink-0" />
                    <span>{saleTimeDisplay(sale)}</span>
                  </div>
                </div>
              </div>
              <div className="p-4 border-t border-zinc-100 bg-zinc-50 mt-auto">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${sale.lat},${sale.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full bg-white text-zinc-900 border border-zinc-300 py-2 px-4 rounded-md text-sm font-medium hover:bg-zinc-100 transition-colors"
                >
                  <Navigation className="w-4 h-4" />
                  Get Directions
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* CTA: encourage viewers to post their own sale */}
        <div className="mt-12 bg-gradient-to-br from-zinc-900 to-zinc-800 rounded-2xl p-8 sm:p-10 text-center text-white">
          <h2 className="text-xl sm:text-2xl font-bold mb-3">Having a garage sale too?</h2>
          <p className="text-zinc-300 text-sm sm:text-base mb-6 max-w-lg mx-auto">
            Tuunz works better when more neighbors list their sales. Post yours in under a minute and share it with friends —
            the more sales on the map, the more buyers show up for everyone.
          </p>
          <Link
            to="/post"
            className="inline-flex items-center gap-2 bg-white text-zinc-900 px-6 py-3 rounded-xl text-sm font-semibold hover:bg-zinc-100 transition-colors"
          >
            <PlusCircle className="w-5 h-5" />
            Post Your Garage Sale
          </Link>
          <p className="text-zinc-400 text-xs mt-4">
            It's free — just add your address, dates, and a quick description.
          </p>
        </div>
      </div>
    </div>
  );
}
