import { useEffect, useMemo, useState } from 'react';
import { GarageSale, SaleFilters } from '../types';
import { MapPin, Calendar, Clock, Navigation, Heart, Share2 } from 'lucide-react';
import { isSaleActive, saleMatchesFilters, saleTimeDisplay, formatDateRange, extractZip } from '../utils/sales';
import { setPageSeo } from '../utils/seo';
import { useIdentity } from '../identity';
import { useSavedSales } from '../hooks/useSavedSales';
import { usePersistedFilters } from '../hooks/usePersistedFilters';
import { SkeletonCard } from '../components/SkeletonLoader';
import LazyImage from '../components/LazyImage';
import SaleDetailModal from '../components/SaleDetailModal';
import { shareSale } from '../utils/share';
import { getStatusBadge } from '../utils/liveStatus';

export default function CardPage() {
  const [sales, setSales] = useState<GarageSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [filters, setFilters] = usePersistedFilters<SaleFilters>('card_filters', { search: '', city: '', zip: '' });
  const [groupByZip, setGroupByZip] = useState(false);
  const [selectedSale, setSelectedSale] = useState<GarageSale | null>(null);
  const { user, login } = useIdentity();
  const { toggleSave, isSaved } = useSavedSales();

  useEffect(() => {
    setPageSeo(
      'Garage Sales – Card View',
      'Search local garage sales by city, ZIP, and date to find nearby deals.',
      '/cards'
    );
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/.netlify/functions/sales', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`/.netlify/functions/sales: ${res.status} ${res.statusText}`);
        return res.json();
      })
      .then((data) => {
        setSales(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        console.error('Failed to fetch sales', err);
        setFetchError('Failed to load sales. Please try again.');
        setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const filteredSales = useMemo(
    () =>
      sales
        .filter((s) => isSaleActive(s))
        .filter((s) => saleMatchesFilters(s, filters)),
    [sales, filters]
  );

  const groupedSales = useMemo(() => {
    if (!groupByZip) return null;
    const groups: Record<string, GarageSale[]> = {};
    for (const sale of filteredSales) {
      const zip = sale.zip || extractZip(sale.address) || 'Unknown ZIP';
      (groups[zip] ??= []).push(sale);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredSales, groupByZip]);

  const setFilter = (key: keyof SaleFilters, value: string) => {
    setFilters((prevFilters) => ({ ...prevFilters, [key]: value }));
  };

  const renderCard = (sale: GarageSale) => (
    <div
      key={sale.id}
      role="button"
      tabIndex={0}
      className="bg-white rounded-xl border border-zinc-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
      onClick={() => setSelectedSale(sale)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedSale(sale); } }}
    >
      {sale.images?.[0] && (
        <LazyImage src={sale.images[0]} alt={sale.title} className="w-full aspect-video object-cover" />
      )}
      <div className="p-6 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-xl mb-2 line-clamp-2 text-zinc-900">
            {sale.title}
          </h3>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); user ? toggleSave(sale.id) : login(); }}
            className="flex-shrink-0 p-1 -mt-1 -mr-1"
            aria-label={isSaved(sale.id) ? 'Remove from saved' : 'Save this sale'}
          >
            <Heart className={`w-5 h-5 ${isSaved(sale.id) ? 'fill-red-500 text-red-500' : 'text-zinc-300 hover:text-red-400'} transition-colors`} />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); shareSale(sale); }}
            className="flex-shrink-0 p-1 -mt-1"
            aria-label="Share this sale"
          >
            <Share2 className="w-5 h-5 text-zinc-300 hover:text-zinc-600 transition-colors" />
          </button>
        </div>
        {(() => {
          const badge = getStatusBadge(sale.liveStatus);
          return badge ? (
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium mb-2 ${badge.className}`}>
              {badge.icon} {badge.label}
            </span>
          ) : null;
        })()}
        <p className="text-zinc-600 text-sm mb-4 line-clamp-3">
          {sale.description}
        </p>
        <div className="space-y-2 mb-4">
          <div className="flex items-start gap-2 text-sm text-zinc-500">
            <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span className="line-clamp-2">{sale.address}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-zinc-500">
            <Calendar className="w-4 h-4 flex-shrink-0" />
            <span>{formatDateRange(sale)}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-zinc-500">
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
          onClick={(e) => e.stopPropagation()}
          className="flex items-center justify-center gap-2 w-full bg-white text-zinc-900 border border-zinc-300 py-2 px-4 rounded-md text-sm font-medium hover:bg-zinc-100 transition-colors"
        >
          <Navigation className="w-4 h-4" />
          Get Directions
        </a>
      </div>
    </div>
  );

  return (
    <div className="flex-1 bg-zinc-50 py-8">
      <div className="max-w-5xl mx-auto px-4">
        <div className="flex flex-col gap-4 mb-8">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
              Garage Sales
            </h1>
          </div>
          <p className="text-sm text-zinc-600">
            Discover nearby garage sales, then help grow the map by posting your own and asking friends to list theirs on tuunz.com.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              aria-label="Search title, description, address"
              placeholder="Search title, description, address..."
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
              className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <input
              type="text"
              aria-label="City"
              placeholder="City"
              value={filters.city}
              onChange={(e) => setFilter('city', e.target.value)}
              className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <input
              type="text"
              aria-label="ZIP code"
              placeholder="ZIP"
              value={filters.zip}
              onChange={(e) => setFilter('zip', e.target.value)}
              className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <div className="flex gap-2">
              <input
                type="date"
                aria-label="Start date"
                value={filters.startDate || ''}
                onChange={(e) => setFilter('startDate', e.target.value)}
                className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
              />
              <input
                type="date"
                aria-label="End date"
                value={filters.endDate || ''}
                onChange={(e) => setFilter('endDate', e.target.value)}
                className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer select-none w-fit self-center">
              <input
                type="checkbox"
                checked={groupByZip}
                onChange={(e) => setGroupByZip(e.target.checked)}
                className="w-4 h-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
              />
              <span className="text-sm text-zinc-600">Group by ZIP code</span>
            </label>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : fetchError ? (
          <div className="text-center py-12 bg-white rounded-xl border border-red-200">
            <p className="text-red-600 text-sm mb-3">{fetchError}</p>
            <button onClick={() => window.location.reload()} className="text-sm text-zinc-600 underline">Try Again</button>
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-zinc-200">
            <p className="text-zinc-500">No garage sales found matching your search.</p>
            <p className="text-zinc-600 text-sm mt-2">Post a sale and share tuunz.com with friends. The more listings we have, the better results everyone gets.</p>
          </div>
        ) : groupedSales ? (
          <div className="space-y-8">
            {groupedSales.map(([zip, zipSales]) => (
              <div key={zip}>
                <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-4">ZIP {zip} <span className="font-normal normal-case">· {zipSales.length} {zipSales.length === 1 ? 'sale' : 'sales'}</span></h2>
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {zipSales.map((sale) => renderCard(sale))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredSales.map(renderCard)}
          </div>
        )}
      </div>
      {selectedSale && (
        <SaleDetailModal sale={selectedSale} onClose={() => setSelectedSale(null)} />
      )}
    </div>
  );
}
