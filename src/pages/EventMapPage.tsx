import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { endOfDay, isBefore, isAfter, isValid, parseISO } from 'date-fns';
import { Event, EventFilters, EVENT_CATEGORIES } from '../types';
import { MapPin, Navigation, Filter, ExternalLink, Tag } from 'lucide-react';
import L from 'leaflet';
import { setPageSeo } from '../utils/seo';

// Fix for default marker icons in react-leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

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
  return 'Time TBD';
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

function MapClickHandler() {
  const map = useMapEvents({ click() { map.closePopup(); } });
  return null;
}

export default function EventMapPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [filters, setFilters] = useState<EventFilters>({ search: '', city: '', zip: '', category: '' });
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    setPageSeo('Events Map', 'Explore local events on the map.', '/events/map');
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

  const filteredEvents = useMemo(
    () => events.filter(isEventUpcoming).filter((e) => eventMatchesFilters(e, filters)),
    [events, filters]
  );

  const setFilter = (key: keyof EventFilters, value: string) =>
    setFilters((prev) => ({ ...prev, [key]: value }));

  const center: [number, number] = useMemo(() => {
    if (filteredEvents.length === 0) return [39.8283, -98.5795];
    const lat = filteredEvents.reduce((s, e) => s + e.lat, 0) / filteredEvents.length;
    const lng = filteredEvents.reduce((s, e) => s + e.lng, 0) / filteredEvents.length;
    return [lat, lng];
  }, [filteredEvents]);

  return (
    <div className="flex-1 flex flex-col relative" style={{ minHeight: 0 }}>
      {/* Filter bar */}
      <div className="bg-white border-b border-zinc-200 px-4 py-2 z-10">
        <div className="max-w-5xl mx-auto flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-300 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            <Filter className="w-3.5 h-3.5" />
            Filters
          </button>
          {showFilters && (
            <>
              <input
                type="text"
                placeholder="Search..."
                value={filters.search}
                onChange={(e) => setFilter('search', e.target.value)}
                className="px-2.5 py-1.5 border border-zinc-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-zinc-900 w-36"
              />
              <input
                type="text"
                placeholder="City"
                value={filters.city}
                onChange={(e) => setFilter('city', e.target.value)}
                className="px-2.5 py-1.5 border border-zinc-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-zinc-900 w-28"
              />
              <input
                type="text"
                placeholder="ZIP"
                value={filters.zip}
                onChange={(e) => setFilter('zip', e.target.value)}
                className="px-2.5 py-1.5 border border-zinc-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-zinc-900 w-24"
              />
              <select
                value={filters.category}
                onChange={(e) => setFilter('category', e.target.value)}
                className="px-2.5 py-1.5 border border-zinc-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-zinc-900 bg-white"
              >
                <option value="">All categories</option>
                {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </>
          )}
          <span className="text-xs text-zinc-400 ml-auto">{filteredEvents.length} event{filteredEvents.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {loading ? (
        <div className="flex-1 flex justify-center items-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-900" />
        </div>
      ) : fetchError ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <p className="text-red-600 text-sm mb-3">{fetchError}</p>
            <button onClick={() => window.location.reload()} className="text-sm text-zinc-600 underline">Try Again</button>
          </div>
        </div>
      ) : (
        <div className="flex-1" style={{ minHeight: '400px' }}>
          <MapContainer
            key={center.join(',')}
            center={center}
            zoom={filteredEvents.length > 0 ? 10 : 4}
            style={{ height: '100%', width: '100%' }}
          >
            <MapClickHandler />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {filteredEvents.map((event) => (
              <Marker key={event.id} position={[event.lat, event.lng]}>
                <Popup>
                  <div className="min-w-[200px] max-w-[260px]">
                    <h3 className="font-semibold text-zinc-900 mb-1 leading-tight">{event.title}</h3>
                    {event.category && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 mb-1.5">
                        <Tag className="w-2.5 h-2.5" />{event.category}
                      </span>
                    )}
                    <p className="text-xs text-zinc-600 mb-2 line-clamp-2">{event.description}</p>
                    <div className="space-y-1 text-xs text-zinc-500 mb-3">
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                        <span>{event.address}</span>
                      </div>
                      <div>{formatDateRange(event)}</div>
                      <div>{timeDisplay(event)}</div>
                      {event.cost && <div>{event.cost}</div>}
                    </div>
                    <div className="flex gap-2">
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${event.lat},${event.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 flex items-center justify-center gap-1.5 text-xs font-medium bg-zinc-900 text-white px-3 py-1.5 rounded-md hover:bg-zinc-800 transition-colors"
                      >
                        <Navigation className="w-3 h-3" />
                        Directions
                      </a>
                      {event.websiteUrl && (
                        <a
                          href={event.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-center gap-1.5 text-xs font-medium border border-zinc-300 text-zinc-700 px-3 py-1.5 rounded-md hover:bg-zinc-50 transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      )}
    </div>
  );
}
