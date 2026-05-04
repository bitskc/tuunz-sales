import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Event } from '../types';
import { MapPin, Calendar, Clock, Navigation, Bookmark, Heart, Tag, DollarSign } from 'lucide-react';
import { formatEventDateRange, eventTimeDisplay, isEventUpcoming } from '../utils/events';
import { setPageSeo } from '../utils/seo';
import { useIdentity } from '../identity';
import { useSavedEvents } from '../hooks/useSavedEvents';

export default function SavedEventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const { user, login } = useIdentity();
  const { savedIds, toggleSave } = useSavedEvents();

  useEffect(() => {
    setPageSeo('Saved Events', 'Your saved events to attend.', '/events/saved');
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/.netlify/functions/events', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`events: ${res.status} ${res.statusText}`);
        return res.json();
      })
      .then((data) => {
        setEvents(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setFetchError('Failed to load events. Please try again.');
        setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const savedEvents = useMemo(
    () => events.filter((e) => savedIds.has(e.id) && isEventUpcoming(e)),
    [events, savedIds]
  );

  if (!user) {
    return (
      <div className="flex-1 bg-zinc-50 py-8">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center py-16">
            <Bookmark className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-zinc-900 mb-2">Sign in to save events</h2>
            <p className="text-zinc-500 mb-6">Save events you want to attend and view them all in one place.</p>
            <button
              onClick={() => login()}
              className="bg-zinc-900 text-white px-6 py-2 rounded-md text-sm font-medium hover:bg-zinc-800 transition-colors"
            >
              Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-zinc-50 py-8">
      <div className="max-w-5xl mx-auto px-4">
        <div className="flex flex-col gap-4 mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-zinc-500" />
            Saved Events
          </h1>
          <p className="text-sm text-zinc-600">
            Your saved events to attend. Tap the heart icon on any event to add or remove it.
          </p>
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
        ) : savedEvents.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-zinc-200">
            <Heart className="w-10 h-10 text-zinc-300 mx-auto mb-3" />
            <p className="text-zinc-500">You haven't saved any events yet.</p>
            <p className="text-zinc-600 text-sm mt-2">Browse events and tap the heart icon to save ones you want to attend.</p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {savedEvents.map((event) => (
              <div
                key={event.id}
                className="bg-white rounded-xl border border-zinc-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col"
              >
                {event.images?.[0] && (
                  <img src={event.images[0]} alt={event.title} className="w-full aspect-video object-cover" />
                )}
                <div className="p-6 flex-1">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <Link to={`/events/${event.id}`} className="font-bold text-xl line-clamp-2 text-zinc-900 hover:underline">
                      {event.title}
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleSave(event.id)}
                      className="flex-shrink-0 p-1 -mt-1 -mr-1"
                      title="Remove from saved"
                    >
                      <Heart className="w-5 h-5 fill-red-500 text-red-500" />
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
                <div className="p-4 border-t border-zinc-100 bg-zinc-50 mt-auto">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${event.lat},${event.lng}`}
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
        )}
      </div>
    </div>
  );
}
