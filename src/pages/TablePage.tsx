import { useEffect, useMemo, useState } from 'react';
import { GarageSale, SaleFilters } from '../types';
import { Navigation, ChevronUp, ChevronDown, ArrowUpDown, MapPin, Calendar, Clock, Heart } from 'lucide-react';
import { isSaleActive, saleMatchesFilters, saleTimeDisplay, formatDateRange, extractZip } from '../utils/sales';
import { setPageSeo } from '../utils/seo';
import { useIdentity } from '../identity';
import { useSavedSales } from '../hooks/useSavedSales';
import SaleDetailModal from '../components/SaleDetailModal';
import { getStatusBadge } from '../utils/liveStatus';

type SortKey = 'title' | 'address' | 'startDate';
type SortDir = 'asc' | 'desc';

export default function TablePage() {
  const [sales, setSales] = useState<GarageSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [filters, setFilters] = useState<SaleFilters>({ search: '', city: '', zip: '' });
  const [sortKey, setSortKey] = useState<SortKey>('startDate');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [groupByZip, setGroupByZip] = useState(false);
  const [selectedSale, setSelectedSale] = useState<GarageSale | null>(null);
  const { user, login } = useIdentity();
  const { toggleSave, isSaved } = useSavedSales();

  useEffect(() => {
    setPageSeo(
      'Garage Sales – List View',
      'Browse and sort local garage sales in a list view.',
      '/table'
    );
  }, []);

  useEffect(() => {
    fetch('/.netlify/functions/sales')
      .then((res) => {
        if (!res.ok) throw new Error(`/.netlify/functions/sales: ${res.status} ${res.statusText}`);
        return res.json();
      })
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

  const filteredSales = useMemo(() => {
    const filtered = sales
      .filter((s) => isSaleActive(s))
      .filter((s) => saleMatchesFilters(s, filters));

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'title') cmp = a.title.localeCompare(b.title);
      else if (sortKey === 'address') cmp = a.address.localeCompare(b.address);
      else cmp = (a.startDate || '').localeCompare(b.startDate || '');
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [sales, filters, sortKey, sortDir]);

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
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const SortIcon = ({ column }: { column: SortKey }) => {
    if (sortKey !== column) return <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400" />;
    return sortDir === 'asc'
      ? <ChevronUp className="w-3.5 h-3.5 text-zinc-900" />
      : <ChevronDown className="w-3.5 h-3.5 text-zinc-900" />;
  };

  return (
    <div className="flex-1 bg-zinc-50 py-8">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex flex-col gap-4 mb-8">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
              Garage Sales
            </h1>
          </div>
          <p className="text-sm text-zinc-600">
            Discover nearby garage sales, then help grow the map by posting your own and asking friends to list theirs on tuunz.com.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Search title, description, address..."
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
              className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm sm:col-span-2"
            />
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
          <label className="inline-flex items-center gap-2 cursor-pointer select-none w-fit">
            <input
              type="checkbox"
              checked={groupByZip}
              onChange={(e) => setGroupByZip(e.target.checked)}
              className="w-4 h-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
            />
            <span className="text-sm text-zinc-600">Group by ZIP code</span>
          </label>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-900"></div>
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
                {/* Desktop */}
                <div className="hidden md:block bg-white rounded-xl border border-zinc-200 overflow-hidden mb-3">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-zinc-50 border-b border-zinc-200">
                        <tr>
                          <th className="px-4 py-3 font-semibold text-zinc-700">Title</th>
                          <th className="px-4 py-3 font-semibold text-zinc-700">Address</th>
                          <th className="px-4 py-3 font-semibold text-zinc-700">Dates</th>
                          <th className="px-4 py-3 font-semibold text-zinc-700">Time</th>
                          <th className="px-4 py-3 font-semibold text-zinc-700 text-right">Directions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {zipSales.map((sale) => (
                          <tr key={sale.id} className="hover:bg-zinc-50 transition-colors cursor-pointer" onClick={() => setSelectedSale(sale)}>
                            <td className="px-5 py-4">
                              <div className="font-semibold text-zinc-900">{sale.title}</div>
                              <div className="text-zinc-500 text-sm line-clamp-2 mt-0.5 max-w-md">{sale.description}</div>
                              {(() => { const badge = getStatusBadge(sale.liveStatus); return badge ? <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium mt-1 ${badge.className}`}>{badge.icon} {badge.label}</span> : null; })()}
                            </td>
                            <td className="px-5 py-4 text-zinc-600 text-sm">{sale.address}</td>
                            <td className="px-5 py-4 text-zinc-600 text-sm whitespace-nowrap">{formatDateRange(sale, 'MMM d, yyyy')}</td>
                            <td className="px-5 py-4 text-zinc-600 text-sm whitespace-nowrap">{saleTimeDisplay(sale)}</td>
                            <td className="px-5 py-4 text-right">
                              <div className="flex items-center justify-end gap-3">
                                <button type="button" onClick={(e) => { e.stopPropagation(); user ? toggleSave(sale.id) : login(); }} title={isSaved(sale.id) ? 'Remove from saved' : 'Save this sale'}>
                                  <Heart className={`w-4 h-4 ${isSaved(sale.id) ? 'fill-red-500 text-red-500' : 'text-zinc-300 hover:text-red-400'} transition-colors`} />
                                </button>
                                <a href={`https://www.google.com/maps/dir/?api=1&destination=${sale.lat},${sale.lng}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-zinc-600 hover:text-zinc-900 text-sm font-medium">
                                  <Navigation className="w-3.5 h-3.5" />Directions
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                {/* Mobile */}
                <div className="md:hidden space-y-3">
                  {zipSales.map((sale) => (
                    <div key={sale.id} className="bg-white rounded-xl border border-zinc-200 p-4">
                      <h3 className="font-semibold text-zinc-900 line-clamp-1">{sale.title}</h3>
                      <p className="text-zinc-500 text-xs line-clamp-1 mt-0.5">{sale.description}</p>
                      {(() => { const badge = getStatusBadge(sale.liveStatus); return badge ? <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium mt-1.5 ${badge.className}`}>{badge.icon} {badge.label}</span> : null; })()}
                      <div className="mt-3 space-y-1.5 text-sm text-zinc-600">
                        <div className="flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 flex-shrink-0 text-zinc-400" /><span className="line-clamp-2">{sale.address}</span></div>
                        <div className="flex items-center gap-2"><Calendar className="w-4 h-4 flex-shrink-0 text-zinc-400" /><span>{formatDateRange(sale, 'MMM d, yyyy')}</span></div>
                        <div className="flex items-center gap-2"><Clock className="w-4 h-4 flex-shrink-0 text-zinc-400" /><span>{saleTimeDisplay(sale)}</span></div>
                      </div>
                      <a href={`https://www.google.com/maps/dir/?api=1&destination=${sale.lat},${sale.lng}`} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center justify-center gap-2 w-full bg-white text-zinc-900 border border-zinc-300 py-2 px-4 rounded-md text-sm font-medium hover:bg-zinc-100 transition-colors">
                        <Navigation className="w-4 h-4" />Get Directions
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block bg-white rounded-xl border border-zinc-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-zinc-50 border-b border-zinc-200">
                    <tr>
                      <th
                        className="px-4 py-3 font-semibold text-zinc-700 cursor-pointer hover:bg-zinc-100 transition-colors select-none"
                        onClick={() => toggleSort('title')}
                      >
                        <span className="inline-flex items-center gap-1">Title <SortIcon column="title" /></span>
                      </th>
                      <th
                        className="px-4 py-3 font-semibold text-zinc-700 cursor-pointer hover:bg-zinc-100 transition-colors select-none"
                        onClick={() => toggleSort('address')}
                      >
                        <span className="inline-flex items-center gap-1">Address <SortIcon column="address" /></span>
                      </th>
                      <th
                        className="px-4 py-3 font-semibold text-zinc-700 cursor-pointer hover:bg-zinc-100 transition-colors select-none"
                        onClick={() => toggleSort('startDate')}
                      >
                        <span className="inline-flex items-center gap-1">Dates <SortIcon column="startDate" /></span>
                      </th>
                      <th className="px-4 py-3 font-semibold text-zinc-700">Time</th>
                      <th className="px-4 py-3 font-semibold text-zinc-700 text-right">Directions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredSales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-zinc-50 transition-colors cursor-pointer" onClick={() => setSelectedSale(sale)}>
                        <td className="px-5 py-4">
                          <div className="font-semibold text-zinc-900">{sale.title}</div>
                          <div className="text-zinc-500 text-sm line-clamp-2 mt-0.5 max-w-md">{sale.description}</div>
                          {(() => {
                            const badge = getStatusBadge(sale.liveStatus);
                            return badge ? (
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium mt-1 ${badge.className}`}>
                                {badge.icon} {badge.label}
                              </span>
                            ) : null;
                          })()}
                        </td>
                        <td className="px-5 py-4 text-zinc-600 text-sm">{sale.address}</td>
                        <td className="px-5 py-4 text-zinc-600 text-sm whitespace-nowrap">{formatDateRange(sale, 'MMM d, yyyy')}</td>
                        <td className="px-5 py-4 text-zinc-600 text-sm whitespace-nowrap">{saleTimeDisplay(sale)}</td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-3">
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); user ? toggleSave(sale.id) : login(); }}
                              title={isSaved(sale.id) ? 'Remove from saved' : 'Save this sale'}
                            >
                              <Heart className={`w-4 h-4 ${isSaved(sale.id) ? 'fill-red-500 text-red-500' : 'text-zinc-300 hover:text-red-400'} transition-colors`} />
                            </button>
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&destination=${sale.lat},${sale.lng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-zinc-600 hover:text-zinc-900 text-sm font-medium"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              Directions
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile stacked layout */}
            <div className="md:hidden space-y-3">
              {filteredSales.map((sale) => (
                <div key={sale.id} className="bg-white rounded-xl border border-zinc-200 p-4">
                  <h3 className="font-semibold text-zinc-900 line-clamp-1">{sale.title}</h3>
                  <p className="text-zinc-500 text-xs line-clamp-1 mt-0.5">{sale.description}</p>
                  {(() => {
                    const badge = getStatusBadge(sale.liveStatus);
                    return badge ? (
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium mt-1.5 ${badge.className}`}>
                        {badge.icon} {badge.label}
                      </span>
                    ) : null;
                  })()}
                  <div className="mt-3 space-y-1.5 text-sm text-zinc-600">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0 text-zinc-400" />
                      <span className="line-clamp-2">{sale.address}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 flex-shrink-0 text-zinc-400" />
                      <span>{formatDateRange(sale, 'MMM d, yyyy')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 flex-shrink-0 text-zinc-400" />
                      <span>{saleTimeDisplay(sale)}</span>
                    </div>
                  </div>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${sale.lat},${sale.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 flex items-center justify-center gap-2 w-full bg-white text-zinc-900 border border-zinc-300 py-2 px-4 rounded-md text-sm font-medium hover:bg-zinc-100 transition-colors"
                  >
                    <Navigation className="w-4 h-4" />
                    Get Directions
                  </a>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      {selectedSale && (
        <SaleDetailModal sale={selectedSale} onClose={() => setSelectedSale(null)} />
      )}
    </div>
  );
}
