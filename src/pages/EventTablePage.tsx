import { useEffect, useMemo, useState } from 'react';
import { endOfDay, isBefore, isAfter, isValid, parseISO } from 'date-fns';
import { Event, EventFilters, EVENT_CATEGORIES } from '../types';
import { Navigation, ChevronUp, ChevronDown, ArrowUpDown, MapPin, Calendar, Clock, ExternalLink, Tag, DollarSign } from 'lucide-react';
import { setPageSeo } from '../utils/seo';
import { extractZip } from '../utils/sales';

type SortKey = 'title' | 'startDate' | 'category';
type SortDir = 'asc' | 'desc';

function formatDateRange(event: Event): string {
  if (!event.startDate) return 'TBD';
  const start = parseISO(event.startDate);
  if (!isValid(start)) return 'TBD';
  const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  if (!event.endDate || event.endDate === event.startDate) return fmt(start);
  const end = parseISO(event.endDate);
  if (!isValid(end)) return fmt(start);
  return `${fmt(start)} – ${fmt(end)}`;
}

function formatTime(t: string): string {
  const [h, m] = t.split(':').map(Number);
  const ampm = h < 12 ? 'AM' : 'PM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${ampm}`;
}

function timeDisplay(event: Event): string {
  if (event.startTime && event.endTime) return `${formatTime(event.startTime)} – ${formatTime(event.endTime)}`;
  if (event.startTime) return formatTime(event.startTime);
  return '—';
}

function isEventUpcoming(event: Event): boolean {
  const endDate = event.endDate || event.startDate;
  const parsed = parseISO(endDate);
  return isValid(parsed) ? endOfDay(parsed) >= new Date() : true;
}

function eventMatchesFilters(event: Event, filters: EventFilters): boolean {
  const { search, city, zip, category, startDate, endDate } = filters;
  const haystack = [event.title, event.description, event.address].join(' ').toLowerCase();
  if (search && !haystack.includes(search.toLowerCase())) return false;
  if (city && !event.address.toLowerCase().includes(city.toLowerCase())) return false;
  if (zip && !(event.zip || event.address).toLowerCase().includes(zip.toLowerCase())) return false;
  if (category && event.category !== category) return false;
  if (startDate) {
    const es = parseISO(event.startDate);
    const fs = parseISO(startDate);
    if (isValid(es) && isValid(fs) && isBefore(es, fs)) return false;
  }
  if (endDate) {
    const ee = parseISO(event.endDate || event.startDate);
    const fe = parseISO(endDate);
    if (isValid(ee) && isValid(fe) && isAfter(ee, fe)) return false;
  }
  return true;
}

export default function EventTablePage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [filters, setFilters] = useState<EventFilters>({ search: '', city: '', zip: '', category: '' });
  const [sortKey, setSortKey] = useState<SortKey>('startDate');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [groupByZip, setGroupByZip] = useState(false);

  useEffect(() => {
    setPageSeo('Events – List View', 'Browse and sort local events in a list view.', '/events/table');
  }, []);

  useEffect(() => {
    fetch('/.netlify/functions/events')
      .then((res) => {
        if (!res.ok) throw new Error(`events: ${res.status}`);
        return res.json();
      })
      .then((data) => { setEvents(data); setLoading(false); })
      .catch((err) => {
        console.error('Failed to fetch events', err);
        setFetchError('Failed to load events. Please try again.');
        setLoading(false);
      });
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
              <th className="text-left px-4 py-3 font-medium text-zinc-500">
                <button className="flex items-center gap-1 hover:text-zinc-900" onClick={() => toggleSort('title')}>
                  Event <SortIcon k="title" />
                </button>
              </th>
              <th className="text-left px-4 py-3 font-medium text-zinc-500">
                <button className="flex items-center gap-1 hover:text-zinc-900" onClick={() => toggleSort('category')}>
                  Category <SortIcon k="category" />
                </button>
              </th>
              <th className="text-left px-4 py-3 font-medium text-zinc-500">
                <button className="flex items-center gap-1 hover:text-zinc-900" onClick={() => toggleSort('startDate')}>
                  Date <SortIcon k="startDate" />
                </button>
              </th>
              <th className="text-left px-4 py-3 font-medium text-zinc-500 hidden md:table-cell">Time</th>
              <th className="text-left px-4 py-3 font-medium text-zinc-500 hidden lg:table-cell">Cost</th>
              <th className="text-left px-4 py-3 font-medium text-zinc-500 hidden sm:table-cell">Address</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {evts.map((event) => (
              <tr key={event.id} className="hover:bg-zinc-50 transition-colors">
                <td className="px-4 py-3 max-w-xs">
                  <div className="font-medium text-zinc-900 line-clamp-1">{event.title}</div>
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
                    {formatDateRange(event)}
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap hidden md:table-cell">
                  <div className="flex items-center gap-1.5 text-zinc-500">
                    <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                    {timeDisplay(event)}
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
                      title="Get directions"
                      className="p-1.5 rounded-md hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 transition-colors"
                    >
                      <Navigation className="w-4 h-4" />
                    </a>
                    {event.websiteUrl && (
                      <a
                        href={event.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Event website"
                        className="p-1.5 rounded-md hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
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
              placeholder="Search events..."
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
              className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <input
              type="text"
              placeholder="City"
              value={filters.city}
              onChange={(e) => setFilter('city', e.target.value)}
              className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <input
              type="text"
              placeholder="ZIP"
              value={filters.zip}
              onChange={(e) => setFilter('zip', e.target.value)}
              className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <select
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
                value={filters.startDate || ''}
                onChange={(e) => setFilter('startDate', e.target.value)}
                className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
              />
              <input
                type="date"
                value={filters.endDate || ''}
                onChange={(e) => setFilter('endDate', e.target.value)}
                className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
              />
            </div>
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
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-900" />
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
