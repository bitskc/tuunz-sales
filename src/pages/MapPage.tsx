import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { GarageSale, SaleFilters } from '../types';
import { MapPin, Navigation, Filter } from 'lucide-react';
import L from 'leaflet';
import { isSaleActive, saleMatchesFilters, saleTimeDisplay, formatDateRange } from '../utils/sales';
import { setPageSeo } from '../utils/seo';
import SaleDetailModal from '../components/SaleDetailModal';
import { getStatusBadge } from '../utils/liveStatus';

// Fix for default marker icons in react-leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const defaultIcon = new L.Icon.Default();

function makeLiveIcon(status: string): L.DivIcon {
  return L.divIcon({
    className: `live-marker-wrapper live-marker-${status}`,
    html: `<div class="pulse-ring"></div><div class="live-marker-dot"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    popupAnchor: [0, -10],
  });
}

function getMarkerIcon(sale: GarageSale): L.Icon | L.DivIcon {
  if (sale.liveStatus) return makeLiveIcon(sale.liveStatus);
  return defaultIcon;
}

function MapClickHandler() {
  const map = useMapEvents({
    click() { map.closePopup(); },
  });
  return null;
}

export default function MapPage() {
  const [sales, setSales] = useState<GarageSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [filters, setFilters] = useState<SaleFilters>({ search: '', city: '', zip: '' });
  const [selectedSale, setSelectedSale] = useState<GarageSale | null>(null);

  useEffect(() => {
    setPageSeo(
      'Garage Sales Map',
      'Explore garage sales on the map and get directions to nearby neighborhood sales.',
      '/map'
    );
  }, []);

  useEffect(() => {
    fetch('/.netlify/functions/sales')
      .then((res) => res.json())
      .then((data) => {
        setSales(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to fetch sales', err);
        setFetchError('Failed to load sales. Please try again.');
        setLoading(false);
      });
  }, []);

  const filteredSales = useMemo(
    () =>
      sales
        .filter((s) => isSaleActive(s))
        .filter((s) => saleMatchesFilters(s, filters)),
    [sales, filters]
  );

  const setFilter = (key: keyof SaleFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  // Default center (US)
  const center: [number, number] = [39.8283, -98.5795];
  const zoom = 4;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="bg-white border-b border-zinc-200 p-4">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-2 mb-3">
            <Filter className="w-4 h-4 text-zinc-500" />
            <h2 className="text-lg font-semibold text-zinc-900">Filter sales</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Search keywords"
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
              className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <input
              type="text"
              placeholder="City"
              value={filters.city}
              onChange={(e) => setFilter('city', e.target.value)}
              className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <input
              type="text"
              placeholder="ZIP"
              value={filters.zip}
              onChange={(e) => setFilter('zip', e.target.value)}
              className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={filters.startDate || ''}
                onChange={(e) => setFilter('startDate', e.target.value)}
                className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
              />
              <input
                type="date"
                value={filters.endDate || ''}
                onChange={(e) => setFilter('endDate', e.target.value)}
                className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-900"></div>
        </div>
      ) : fetchError ? (
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="text-center">
            <p className="text-red-600 text-sm mb-3">{fetchError}</p>
            <button onClick={() => window.location.reload()} className="text-sm text-zinc-600 underline">Try Again</button>
          </div>
        </div>
      ) : (
        <div className="flex-1 relative">
          {(() => {
            const firstValid = filteredSales.find((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
            return (
          <MapContainer
            center={firstValid ? [firstValid.lat, firstValid.lng] : center}
            zoom={firstValid ? 12 : zoom}
            scrollWheelZoom={true}
            style={{ position: 'absolute', inset: 0 }}
            className="z-0"
          >
            <MapClickHandler />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {filteredSales.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng)).map((sale) => (
              <Marker key={sale.id} position={[sale.lat, sale.lng]} icon={getMarkerIcon(sale)}>
                <Popup className="custom-popup">
                  <div className="p-1">
                    {sale.images?.[0] && (
                      <img src={sale.images[0]} alt={sale.title} className="w-full max-h-32 object-cover rounded mb-2" />
                    )}
                    <h3 className="font-bold text-lg mb-1">{sale.title}</h3>
                    {(() => {
                      const badge = getStatusBadge(sale.liveStatus);
                      return badge ? (
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium mb-2 ${badge.className}`}>
                          {badge.icon} {badge.label}
                        </span>
                      ) : null;
                    })()}
                    <p className="text-sm text-zinc-600 mb-2">{sale.description}</p>
                    <div className="flex items-start gap-2 text-sm text-zinc-500 mb-1">
                      <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <span>{sale.address}</span>
                    </div>
                    <div className="text-sm font-medium text-zinc-800 mb-1">{formatDateRange(sale, 'MMM d, yyyy')}</div>
                    <div className="text-sm text-zinc-700 mb-3">{saleTimeDisplay(sale)}</div>
                    <button
                      type="button"
                      onClick={() => setSelectedSale(sale)}
                      className="flex items-center justify-center gap-2 w-full bg-zinc-900 text-white py-2 px-4 rounded-md text-sm font-medium hover:bg-zinc-800 transition-colors mb-2"
                    >
                      View Full Listing
                    </button>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${sale.lat},${sale.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 w-full bg-white text-zinc-900 border border-zinc-300 py-2 px-4 rounded-md text-sm font-medium hover:bg-zinc-50 transition-colors"
                    >
                      <Navigation className="w-4 h-4" />
                      Get Directions
                    </a>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
            );
          })()}
        </div>
      )}
      {selectedSale && (
        <SaleDetailModal sale={selectedSale} onClose={() => setSelectedSale(null)} />
      )}
    </div>
  );
}
