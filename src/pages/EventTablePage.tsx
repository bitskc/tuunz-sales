import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Event, EventFilters, EVENT_CATEGORIES } from '../types';
import { Navigation, ChevronUp, ChevronDown, ArrowUpDown, MapPin, Calendar, Clock, ExternalLink, Tag, DollarSign, Heart } from 'lucide-react';
import { setPageSeo } from '../utils/seo';
import { extractZip } from '../utils/location';
import { formatEventDateRange, eventTimeDisplay, isEventUpcoming, eventMatchesFilters } from '../utils/events';
import { useIdentity } from '../identity';
import { useSavedEvents } from '../hooks/useSavedEvents';

type SortKey = 'title' | 'startDate' | 'category';
type SortDir = 'asc' | 'desc';

export default function EventTablePage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const { user, login } = useIdentity();
  const { toggleSave, isSaved } = useSavedEvents();
  const [filters, setFilters] = useState<EventFilters>({ search: '', city: '', zip: '', category: '' });
  const [sortKey, setSortKey] = useState<SortKey>('startDate');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [groupByZip, setGroupByZip] = useState(false);

  useEffect(() => {
    setPageSeo('Events – List View', 'Browse and sort local events in a list view.', '/events/table');
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/.netlify/functions/events', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`events: ${res.status}`);
        return res.json();
      })
      .then((data) => { setEvents(data); setLoading(false); })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        console.error('Failed to fetch events', err);
        setFetchError('Failed to load events. Please try again.');
        setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const filteredEvents = useMemo(() => {
    const filtered = events.filter(isEventUpcoming).filter((e) => eventMatchesFilters(e, filters));
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'title') cmp = a.title.localeCompare(b.title);
      else if (sortKey === 'category') cmp = (a.category || '').localeCompare(b.category || '');
      else cmp = (a.startDate || '').localeCompare(b.startDate || '');
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [events, filters, sortKey, sortDir]);

  const groupedEvents = useMemo(() => {
    if (!groupByZip) return null;
    const groups: Record<string, Event[]> = {};
    for (const event of filteredEvents) {
      const zip = event.zip || extractZip(event.address) || 'Unknown ZIP';
      (groups[zip] ??= []).push(event);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredEvents, groupByZip]);

  const setFilter = (key: keyof EventFilters, value: string) =>
    setFilters((prev) => ({ ...prev, [key]: value }));

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('asc'); }
  };

  const SortIcon = ({ k }: { k: SortKey }) => {
    if (sortKey !== k) return <ArrowUpDown className="w-3.5 h-3.5 text-zinc-300" />;
    return sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />;
  };

  const renderTable = (evts: Event[]) => (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 border-b border-zinc-200">
            <tr>
              <th scope="col" aria-sort={sortKey === 'title' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="text-left px-4 py-3 font-medium text-zinc-500">
                <button className="flex items-center gap-1 hover:text-zinc-900" onClick={() => toggleSort('title')}>
                  Event <SortIcon k="title" />
                </button>
              </th>
              <th scope="col" aria-sort={sortKey === 'category' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="text-left px-4 py-3 font-medium text-zinc-500">
                <button className="flex items-center gap-1 hover:text-zinc-900" onClick={() => toggleSort('category')}>
                  Category <SortIcon k="category" />
                </button>
              </th>
              <th scope="col" aria-sort={sortKey === 'startDate' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="text-left px-4 py-3 font-medium text-zinc-500">
                <button className="flex items-center gap-1 hover:text-zinc-900" onClick={() => toggleSort('startDate')}>
                  Date <SortIcon k="startDate" />
                </button>
              </th>
              <th scope="col" className="text-left px-4 py-3 font-medium text-zinc-500 hidden md:table-cell">Time</th>
              <th scope="col" className="text-left px-4 py-3 font-medium text-zinc-500 hidden lg:table-cell">Cost</th>
              <th scope="col" className="text-left px-4 py-3 font-medium text-zinc-500 hidden sm:table-cell">Address</th>
              <th scope="col" className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {evts.map((event) => (
              <tr key={event.id} className="hover:bg-zinc-50 transition-colors">
                <td className="px-4 py-3 max-w-xs">
                  <Link to={`/events/${event.id}`} className="font-medium text-zinc-900 line-clamp-1 hover:underline">{event.title}</Link>
                  <div className="text-zinc-500 text-xs line-clamp-1 mt-0.5">{event.description}</div>
                </td>
                <td className="px-4 py-3">
                  {event.category ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                      <Tag className="w-3 h-3" />
                      {event.category}
                    </span>
                  ) : <span className="text-zinc-400">—</span>}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="flex items-center gap-1.5 text-zinc-700">
                    <Calendar className="w-3.5 h-3.5 flex-shrink-0 text-zinc-400" />
                    {formatEventDateRange(event)}
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap hidden md:table-cell">
                  <div className="flex items-center gap-1.5 text-zinc-500">
                    <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                    {eventTimeDisplay(event, '—')}
                  </div>
                </td>
                <td className="px-4 py-3 hidden lg:table-cell">
                  {event.cost ? (
                    <div className="flex items-center gap-1 text-zinc-600">
                      <DollarSign className="w-3.5 h-3.5 flex-shrink-0 text-zinc-400" />
                      {event.cost}
                    </div>
                  ) : <span className="text-zinc-400">—</span>}
                </td>
                <td className="px-4 py-3 max-w-xs hidden sm:table-cell">
                  <div className="flex items-start gap-1.5 text-zinc-500">
                    <MapPin className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{event.address}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${event.lat},${event.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Get directions"
                      className="p-1.5 rounded-md hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 transition-colors"
                    >
                      <Navigation className="w-4 h-4" />
                    </a>
                    {event.websiteUrl && (
                      <a
                        href={event.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Event website"
                        className="p-1.5 rounded-md hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => user ? toggleSave(event.id) : login()}
                      className="p-1.5 rounded-md hover:bg-zinc-100 transition-colors"
                      aria-label={isSaved(event.id) ? 'Remove from saved' : 'Save event'}
                    >
                      <Heart className={`w-4 h-4 ${isSaved(event.id) ? 'fill-red-500 text-red-500' : 'text-zinc-300 hover:text-red-400'}`} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="flex-1 bg-zinc-50 py-8">
      <div className="max-w-5xl mx-auto px-4">
        <div className="flex flex-col gap-4 mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Local Events</h1>
          <p className="text-sm text-zinc-600">Upcoming community events — markets, concerts, festivals, and more.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              aria-label="Search events"
              placeholder="Search events..."
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
              className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <input
              type="text"
              aria-label="City"
              placeholder="City"
              value={filters.city}
              onChange={(e) => setFilter('city', e.target.value)}
              className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <input
              type="text"
              aria-label="ZIP code"
              placeholder="ZIP"
              value={filters.zip}
              onChange={(e) => setFilter('zip', e.target.value)}
              className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <select
              aria-label="Filter by category"
              value={filters.category}
              onChange={(e) => setFilter('category', e.target.value)}
              className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm bg-white"
            >
              <option value="">All categories</option>
              {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <div className="flex gap-2">
              <input
                type="date"
                aria-label="Start date"
                value={filters.startDate || ''}
                onChange={(e) => setFilter('startDate', e.target.value)}
                className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
              />
              <input
                type="date"
                aria-label="End date"
                value={filters.endDate || ''}
                onChange={(e) => setFilter('endDate', e.target.value)}
                className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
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
          <div role="status" aria-label="Loading" className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-900" aria-hidden="true" />
            <span className="sr-only">Loading…</span>
          </div>
        ) : fetchError ? (
          <div className="text-center py-12 bg-white rounded-xl border border-red-200">
            <p className="text-red-600 text-sm mb-3">{fetchError}</p>
            <button onClick={() => window.location.reload()} className="text-sm text-zinc-600 underline">Try Again</button>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-zinc-200">
            <p className="text-zinc-500">No events found matching your search.</p>
          </div>
        ) : groupedEvents ? (
          <div className="space-y-8">
            {groupedEvents.map(([zip, zipEvents]) => (
              <div key={zip}>
                <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-4">
                  ZIP {zip} <span className="font-normal normal-case">· {zipEvents.length} {zipEvents.length === 1 ? 'event' : 'events'}</span>
                </h2>
                {renderTable(zipEvents)}
              </div>
            ))}
          </div>
        ) : renderTable(filteredEvents)}
      </div>
    </div>
  );
}
