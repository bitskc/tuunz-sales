import { useEffect, useMemo, useState } from 'react';
import { Event, EventFilters, EVENT_CATEGORIES } from '../types';
import { Link } from 'react-router-dom';
import { MapPin, Calendar, Clock, Navigation, ExternalLink, Tag, DollarSign, Heart } from 'lucide-react';
import { setPageSeo } from '../utils/seo';
import { extractZip } from '../utils/location';
import { formatEventDateRange, eventTimeDisplay, isEventUpcoming, eventMatchesFilters } from '../utils/events';
import { useIdentity } from '../identity';
import { useSavedEvents } from '../hooks/useSavedEvents';

export default function EventCardPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [filters, setFilters] = useState<EventFilters>({ search: '', city: '', zip: '', category: '' });
  const [groupByZip, setGroupByZip] = useState(false);
  const { user, login } = useIdentity();
  const { toggleSave, isSaved } = useSavedEvents();

  useEffect(() => {
    setPageSeo('Events – Card View', 'Search local events by category, city, and date.', '/events');
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/.netlify/functions/events', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`events: ${res.status} ${res.statusText}`);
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

  const filteredEvents = useMemo(
    () => events.filter(isEventUpcoming).filter((e) => eventMatchesFilters(e, filters)),
    [events, filters]
  );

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

  const renderCard = (event: Event) => (
    <div
      key={event.id}
      className="bg-white rounded-xl border border-zinc-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col"
    >
      {event.images?.[0] && (
        <img src={event.images[0]} alt={event.title} className="w-full aspect-video object-cover" />
      )}
      <div className="p-6 flex-1">
        <div className="flex items-start justify-between gap-2 mb-2">
          <Link to={`/events/${event.id}`} className="font-bold text-xl line-clamp-2 text-zinc-900 hover:underline">{event.title}</Link>
          <button
            type="button"
            onClick={() => user ? toggleSave(event.id) : login()}
            className="flex-shrink-0 p-1 -mt-1 -mr-1"
            aria-label={isSaved(event.id) ? 'Remove from saved' : 'Save event'}
          >
            <Heart className={`w-5 h-5 ${isSaved(event.id) ? 'fill-red-500 text-red-500' : 'text-zinc-300 hover:text-red-400'}`} />
          </button>
        </div>
        {event.category && (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100 mb-3">
            <Tag className="w-3 h-3" />
            {event.category}
          </span>
        )}
        <p className="text-zinc-600 text-sm mb-4 line-clamp-3">{event.description}</p>
        <div className="space-y-2 mb-4">
          <div className="flex items-start gap-2 text-sm text-zinc-500">
            <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span className="line-clamp-2">{event.address}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-zinc-500">
            <Calendar className="w-4 h-4 flex-shrink-0" />
            <span>{formatEventDateRange(event, { weekday: true, fallback: 'Date TBD' })}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-zinc-500">
            <Clock className="w-4 h-4 flex-shrink-0" />
            <span>{eventTimeDisplay(event)}</span>
          </div>
          {event.cost && (
            <div className="flex items-center gap-2 text-sm text-zinc-500">
              <DollarSign className="w-4 h-4 flex-shrink-0" />
              <span>{event.cost}</span>
            </div>
          )}
        </div>
      </div>
      <div className="p-4 border-t border-zinc-100 bg-zinc-50 mt-auto flex gap-2">
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${event.lat},${event.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 flex items-center justify-center gap-2 bg-white text-zinc-900 border border-zinc-300 py-2 px-4 rounded-md text-sm font-medium hover:bg-zinc-100 transition-colors"
        >
          <Navigation className="w-4 h-4" />
          Directions
        </a>
        {event.websiteUrl && (
          <a
            href={event.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 bg-white text-zinc-900 border border-zinc-300 py-2 px-3 rounded-md text-sm font-medium hover:bg-zinc-100 transition-colors"
            aria-label="Event website"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex-1 bg-zinc-50 py-8">
      <div className="max-w-5xl mx-auto px-4">
        <div className="flex flex-col gap-4 mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Local Events</h1>
          <p className="text-sm text-zinc-600">
            Discover upcoming community events — markets, concerts, festivals, and more.
          </p>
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
            <p className="text-zinc-600 text-sm mt-2">Post an event and share it with your community.</p>
          </div>
        ) : groupedEvents ? (
          <div className="space-y-8">
            {groupedEvents.map(([zip, zipEvents]) => (
              <div key={zip}>
                <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mb-4">
                  ZIP {zip} <span className="font-normal normal-case">· {zipEvents.length} {zipEvents.length === 1 ? 'event' : 'events'}</span>
                </h2>
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {zipEvents.map(renderCard)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map(renderCard)}
          </div>
        )}
      </div>
    </div>
  );
}
