import { useEffect, useState } from 'react';
import { endOfDay, isValid, parseISO } from 'date-fns';
import { Event } from '../types';
import { CalendarDays, MapPin, Calendar, Clock, Pencil, Trash2, Loader2, AlertCircle, ExternalLink, Tag } from 'lucide-react';
import { setPageSeo } from '../utils/seo';
import { useIdentity } from '../identity';
import EditEventModal from '../components/EditEventModal';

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

export default function MyEventsPage() {
  const { user, login, getToken } = useIdentity();
  const [allEvents, setAllEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [editTarget, setEditTarget] = useState<Event | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Event | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setPageSeo('My Events', 'Manage the events you have posted on Tuunz.', '/events/my-events');
  }, []);

  useEffect(() => {
    if (!user) return;
    getToken().then((token) => {
      if (!token) { setFetchError('Session expired. Please sign in again.'); setLoading(false); return; }
      fetch('/.netlify/functions/events?mine=true', { headers: { Authorization: `Bearer ${token}` } })
        .then((res) => {
          if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
          return res.json();
        })
        .then((data: Event[]) => { setAllEvents(data); setLoading(false); })
        .catch((err) => {
          console.error('Failed to fetch events', err);
          setFetchError('Failed to load your events. Please try again.');
          setLoading(false);
        });
    });
  }, [user]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError('');
    try {
      const token = await getToken();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const res = await fetch(`/.netlify/functions/events?id=${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error((await res.text()) || 'Failed to delete');
      setAllEvents((prev) => prev.filter((e) => e.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete event.');
    } finally {
      setDeleteLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="flex-1 bg-zinc-50 py-8">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center py-16">
            <CalendarDays className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-zinc-900 mb-2">Sign in to manage your events</h2>
            <p className="text-zinc-500 mb-6">View, edit, and delete the events you have posted.</p>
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
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">My Events</h1>
          <p className="text-sm text-zinc-600">Events you've posted — including past ones.</p>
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
        ) : allEvents.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-zinc-200">
            <CalendarDays className="w-10 h-10 text-zinc-300 mx-auto mb-3" />
            <p className="text-zinc-500">You haven't posted any events yet.</p>
            <a href="/events/post" className="inline-block mt-4 bg-zinc-900 text-white px-5 py-2 rounded-md text-sm font-medium hover:bg-zinc-800 transition-colors">
              Post Your First Event
            </a>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {allEvents.map((event) => {
              const upcoming = isEventUpcoming(event);
              return (
                <div key={event.id} className="bg-white rounded-xl border border-zinc-200 overflow-hidden flex flex-col">
                  {event.images?.[0] && (
                    <img src={event.images[0]} alt={event.title} className="w-full aspect-video object-cover" />
                  )}
                  <div className="p-5 flex-1">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-bold text-lg line-clamp-2 text-zinc-900">{event.title}</h3>
                      <span className={`flex-shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${
                        event.approved === 'n'
                          ? 'bg-red-100 text-red-700'
                          : event.approved !== 'y'
                          ? 'bg-amber-100 text-amber-700'
                          : upcoming ? 'bg-green-100 text-green-700' : 'bg-zinc-100 text-zinc-500'
                      }`}>
                        {event.approved === 'n' ? 'Denied' : event.approved !== 'y' ? 'Pending' : upcoming ? 'Upcoming' : 'Past'}
                      </span>
                    </div>
                    {event.approved === 'n' && event.approvalNotes && (
                      <div className="mb-3 bg-red-50 border border-red-200 rounded-md px-3 py-2 text-xs text-red-700">
                        <span className="font-semibold">Reason: </span>{event.approvalNotes}
                      </div>
                    )}
                    {event.category && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 mb-2">
                        <Tag className="w-3 h-3" />{event.category}
                      </span>
                    )}
                    <p className="text-zinc-600 text-sm mb-3 line-clamp-2">{event.description}</p>
                    <div className="space-y-1.5 text-sm text-zinc-500">
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span className="line-clamp-1">{event.address}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 flex-shrink-0" />
                        <span>{formatDateRange(event)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 flex-shrink-0" />
                        <span>{timeDisplay(event)}</span>
                      </div>
                      {event.websiteUrl && (
                        <div className="flex items-center gap-2">
                          <ExternalLink className="w-4 h-4 flex-shrink-0" />
                          <a href={event.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline truncate">
                            Event website
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="p-4 border-t border-zinc-100 bg-zinc-50 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditTarget(event)}
                      className="flex-1 flex items-center justify-center gap-2 bg-white text-zinc-900 border border-zinc-300 py-2 px-3 rounded-md text-sm font-medium hover:bg-zinc-50 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => { setDeleteTarget(event); setDeleteError(''); }}
                      className="flex items-center justify-center gap-2 bg-white text-red-600 border border-red-200 py-2 px-3 rounded-md text-sm font-medium hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {editTarget && (
        <EditEventModal
          event={editTarget}
          onClose={() => setEditTarget(null)}
          onSave={(updated) => {
            setAllEvents((prev) => prev.map((e) => e.id === updated.id ? updated : e));
            setEditTarget(null);
          }}
        />
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={(e) => e.target === e.currentTarget && !deleteLoading && setDeleteTarget(null)}
        >
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
            <h2 className="text-lg font-bold text-zinc-900 mb-2">Delete event?</h2>
            <p className="text-zinc-600 text-sm mb-4">
              Are you sure you want to delete <span className="font-semibold">"{deleteTarget.title}"</span>? This cannot be undone.
            </p>
            {deleteError && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-md text-sm mb-4">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                {deleteError}
              </div>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2 px-4 border border-zinc-300 rounded-md text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={handleDelete}
                className="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700 disabled:opacity-50 transition-colors"
              >
                {deleteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {deleteLoading ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
