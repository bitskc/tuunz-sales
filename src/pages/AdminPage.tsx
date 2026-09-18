import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, Clock, Loader2, AlertCircle, ShieldAlert, MapPin, Calendar, Tag, DollarSign, Globe, Eye, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useIdentity } from '../identity';
import { GarageSale, Event } from '../types';
import { formatDateRange, saleTimeDisplay } from '../utils/sales';
import SaleDetailModal from '../components/SaleDetailModal';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useToast } from '../hooks/useToast';

type Filter = 'pending' | 'approved' | 'rejected' | 'all';

function statusBadge(approved?: string) {
  if (approved === 'y') return <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-700">Approved</span>;
  if (approved === 'n') return <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-100 text-red-700">Rejected</span>;
  return <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Pending</span>;
}

function filterItems<T extends { approved?: string }>(items: T[], filter: Filter): T[] {
  if (filter === 'all') return items;
  if (filter === 'approved') return items.filter((i) => i.approved === 'y');
  if (filter === 'rejected') return items.filter((i) => i.approved === 'n');
  return items.filter((i) => i.approved !== 'y' && i.approved !== 'n');
}

interface RejectModalProps {
  title: string;
  onConfirm: (notes: string) => void;
  onCancel: () => void;
  loading: boolean;
}

function RejectModal({ title, onConfirm, onCancel, loading }: RejectModalProps) {
  const [notes, setNotes] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" role="dialog" aria-modal="true" aria-labelledby="reject-modal-title">
      <div ref={dialogRef} className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
        <h2 id="reject-modal-title" className="text-lg font-bold text-zinc-900 mb-1">Reject listing?</h2>
        <p className="text-sm text-zinc-500 mb-4">"{title}"</p>
        <label className="block text-sm font-medium text-zinc-700 mb-1">
          Reason <span className="text-zinc-400 font-normal">(optional — shown to the submitter)</span>
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className="w-full border border-zinc-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-400 mb-4"
          placeholder="e.g. Inappropriate content, missing details..."
        />
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-2 border border-zinc-300 rounded-md text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(notes)}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 py-2 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
            Reject
          </button>
        </div>
      </div>
    </div>
  );
}

interface SaleCardProps {
  key?: string;
  sale: GarageSale;
  onApprove: (id: string) => void;
  onReject: (id: string, title: string) => void;
  onView: (sale: GarageSale) => void;
  actionLoading: string | null;
}

function SaleCard({ sale, onApprove, onReject, onView, actionLoading }: SaleCardProps) {
  const busy = actionLoading === sale.id;
  return (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden flex flex-col">
      {sale.images && sale.images.length > 0 && (
        <div className="flex gap-1 overflow-x-auto p-2 bg-zinc-50 border-b border-zinc-100">
          {sale.images.map((url, i) => (
            <img key={i} src={url} alt={`Photo ${i + 1}`} className="h-32 w-44 object-cover rounded flex-shrink-0" />
          ))}
        </div>
      )}
      <div className="p-5 flex-1 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-lg text-zinc-900 leading-tight">{sale.title}</h3>
          {statusBadge(sale.approved)}
        </div>
        {sale.approved === 'n' && sale.approvalNotes && (
          <div className="bg-red-50 border border-red-200 rounded px-3 py-2 text-xs text-red-700">
            <span className="font-semibold">Rejection note: </span>{sale.approvalNotes}
          </div>
        )}
        <p className="text-sm text-zinc-600 whitespace-pre-line">{sale.description}</p>
        <div className="space-y-1 text-sm text-zinc-500">
          <div className="flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" /><span>{sale.address}</span></div>
          <div className="flex items-center gap-2"><Calendar className="w-4 h-4 flex-shrink-0" /><span>{formatDateRange(sale, 'MMM d, yyyy')}</span></div>
          {(sale.startTime || sale.endTime) && (
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 flex-shrink-0" />
              <span>{[sale.startTime, sale.endTime].filter(Boolean).join(' – ')}</span>
            </div>
          )}
        </div>
        {sale.email && <p className="text-xs text-zinc-600 font-medium">Submitter: {sale.email}</p>}
        <p className="text-xs text-zinc-400">Submitted: {new Date(sale.createdAt).toLocaleString()}</p>
      </div>
      <div className="p-4 border-t border-zinc-100 bg-zinc-50 flex gap-2">
        <button
          type="button"
          onClick={() => onView(sale)}
          className="flex items-center justify-center gap-1.5 py-2 px-3 bg-white border border-zinc-300 text-zinc-700 rounded-md text-sm font-medium hover:bg-zinc-50 transition-colors"
        >
          <Eye className="w-4 h-4" />
          View
        </button>
        <button
          type="button"
          disabled={busy || sale.approved === 'y'}
          onClick={() => onApprove(sale.id)}
          className="flex-1 flex items-center justify-center gap-2 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 disabled:opacity-40 transition-colors"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
          Approve
        </button>
        <button
          type="button"
          disabled={busy || sale.approved === 'n'}
          onClick={() => onReject(sale.id, sale.title)}
          className="flex-1 flex items-center justify-center gap-2 py-2 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700 disabled:opacity-40 transition-colors"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
          Reject
        </button>
      </div>
    </div>
  );
}

function EventDetailModal({ event, onClose }: { event: Event; onClose: () => void }) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef);
  const photos = event.images ?? [];
  const dateRange = event.startDate === event.endDate || !event.endDate
    ? event.startDate
    : `${event.startDate} – ${event.endDate}`;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', handler); document.body.style.overflow = ''; };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialogRef} className="bg-white w-full sm:max-w-2xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[95dvh] overflow-hidden" role="dialog" aria-modal="true" aria-labelledby="event-detail-title">
        {photos.length > 0 ? (
          <div className="relative bg-black flex-shrink-0">
            <img src={photos[photoIndex]} alt={`${event.title} photo ${photoIndex + 1}`} className="w-full max-h-72 object-contain" />
            {photos.length > 1 && (
              <>
                <button type="button" onClick={() => setPhotoIndex((i) => (i - 1 + photos.length) % photos.length)} className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 text-white rounded-full p-1.5 hover:bg-black/70"><ChevronLeft className="w-5 h-5" /></button>
                <button type="button" onClick={() => setPhotoIndex((i) => (i + 1) % photos.length)} className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 text-white rounded-full p-1.5 hover:bg-black/70"><ChevronRight className="w-5 h-5" /></button>
              </>
            )}
            <button type="button" onClick={onClose} className="absolute top-3 right-3 bg-black/50 text-white rounded-full p-1.5 hover:bg-black/70"><X className="w-4 h-4" /></button>
          </div>
        ) : (
          <div className="flex items-center justify-end p-4 border-b border-zinc-100 flex-shrink-0">
            <button type="button" onClick={onClose} className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100"><X className="w-5 h-5" /></button>
          </div>
        )}
        <div className="overflow-y-auto flex-1 p-6 space-y-4">
          <h2 id="event-detail-title" className="text-2xl font-bold text-zinc-900">{event.title}</h2>
          {event.category && <span className="inline-block bg-zinc-100 text-zinc-600 text-xs font-medium px-2.5 py-1 rounded-full">{event.category}</span>}
          <p className="text-zinc-600 leading-relaxed">{event.description}</p>
          <div className="space-y-2 text-sm text-zinc-700">
            <div className="flex items-start gap-3"><MapPin className="w-4 h-4 mt-0.5 flex-shrink-0 text-zinc-400" /><span>{event.address}</span></div>
            <div className="flex items-center gap-3"><Calendar className="w-4 h-4 flex-shrink-0 text-zinc-400" /><span>{dateRange}</span></div>
            {(event.startTime || event.endTime) && <div className="flex items-center gap-3"><Clock className="w-4 h-4 flex-shrink-0 text-zinc-400" /><span>{[event.startTime, event.endTime].filter(Boolean).join(' – ')}</span></div>}
            {event.cost && <div className="flex items-center gap-3"><DollarSign className="w-4 h-4 flex-shrink-0 text-zinc-400" /><span>{event.cost}</span></div>}
            {event.websiteUrl && <div className="flex items-center gap-3"><Globe className="w-4 h-4 flex-shrink-0 text-zinc-400" /><a href={event.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">{event.websiteUrl}</a></div>}
          </div>
        </div>
      </div>
    </div>
  );
}
interface EventCardProps {
  key?: string;
  event: Event;
  onApprove: (id: string) => void;
  onReject: (id: string, title: string) => void;
  onView: (event: Event) => void;
  actionLoading: string | null;
}

function EventCard({ event, onApprove, onReject, onView, actionLoading }: EventCardProps) {
  const busy = actionLoading === event.id;
  const dateRange = event.startDate === event.endDate || !event.endDate
    ? event.startDate
    : `${event.startDate} – ${event.endDate}`;
  return (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden flex flex-col">
      {event.images && event.images.length > 0 && (
        <div className="flex gap-1 overflow-x-auto p-2 bg-zinc-50 border-b border-zinc-100">
          {event.images.map((url, i) => (
            <img key={i} src={url} alt={`Photo ${i + 1}`} className="h-32 w-44 object-cover rounded flex-shrink-0" />
          ))}
        </div>
      )}
      <div className="p-5 flex-1 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-lg text-zinc-900 leading-tight">{event.title}</h3>
          {statusBadge(event.approved)}
        </div>
        {event.approved === 'n' && event.approvalNotes && (
          <div className="bg-red-50 border border-red-200 rounded px-3 py-2 text-xs text-red-700">
            <span className="font-semibold">Rejection note: </span>{event.approvalNotes}
          </div>
        )}
        <p className="text-sm text-zinc-600 whitespace-pre-line">{event.description}</p>
        <div className="space-y-1 text-sm text-zinc-500">
          <div className="flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" /><span>{event.address}</span></div>
          <div className="flex items-center gap-2"><Calendar className="w-4 h-4 flex-shrink-0" /><span>{dateRange}</span></div>
          {(event.startTime || event.endTime) && (
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 flex-shrink-0" />
              <span>{[event.startTime, event.endTime].filter(Boolean).join(' – ')}</span>
            </div>
          )}
          {event.category && <div className="flex items-center gap-2"><Tag className="w-4 h-4 flex-shrink-0" /><span>{event.category}</span></div>}
          {event.cost && <div className="flex items-center gap-2"><DollarSign className="w-4 h-4 flex-shrink-0" /><span>{event.cost}</span></div>}
          {event.websiteUrl && (
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 flex-shrink-0" />
              <a href={event.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline truncate">{event.websiteUrl}</a>
            </div>
          )}
        </div>
        {event.email && <p className="text-xs text-zinc-600 font-medium">Submitter: {event.email}</p>}
        <p className="text-xs text-zinc-400">Submitted: {new Date(event.createdAt).toLocaleString()}</p>
      </div>
      <div className="p-4 border-t border-zinc-100 bg-zinc-50 flex gap-2">
        <button
          type="button"
          onClick={() => onView(event)}
          className="flex items-center justify-center gap-1.5 py-2 px-3 bg-white border border-zinc-300 text-zinc-700 rounded-md text-sm font-medium hover:bg-zinc-50 transition-colors"
        >
          <Eye className="w-4 h-4" />
          View
        </button>
        <button
          type="button"
          disabled={busy || event.approved === 'y'}
          onClick={() => onApprove(event.id)}
          className="flex-1 flex items-center justify-center gap-2 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 disabled:opacity-40 transition-colors"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
          Approve
        </button>
        <button
          type="button"
          disabled={busy || event.approved === 'n'}
          onClick={() => onReject(event.id, event.title)}
          className="flex-1 flex items-center justify-center gap-2 py-2 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700 disabled:opacity-40 transition-colors"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
          Reject
        </button>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const { user, authReady, getToken, login } = useIdentity();
  const navigate = useNavigate();
  const toast = useToast();

  const [tab, setTab] = useState<'sales' | 'events'>('sales');
  const [filter, setFilter] = useState<Filter>('pending');
  const [sales, setSales] = useState<GarageSale[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{ id: string; title: string; type: 'sale' | 'event' } | null>(null);
  const [rejectLoading, setRejectLoading] = useState(false);
  const [previewSale, setPreviewSale] = useState<GarageSale | null>(null);
  const [previewEvent, setPreviewEvent] = useState<Event | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      login();
      return;
    }
    setLoading(true);
    setFetchError('');
    getToken().then(async (token) => {
      if (!token) { setFetchError('Session expired.'); setLoading(false); return; }
      try {
        const [salesRes, eventsRes] = await Promise.all([
          fetch('/.netlify/functions/sales?admin=true', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/.netlify/functions/events?admin=true', { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        if (salesRes.status === 403 || eventsRes.status === 403) {
          navigate('/', { replace: true });
          return;
        }
        if (!salesRes.ok || !eventsRes.ok) throw new Error('Failed to fetch admin data');
        const [salesData, eventsData] = await Promise.all([salesRes.json(), eventsRes.json()]);
        setSales(salesData);
        setEvents(eventsData);
        setIsAdmin(true);
      } catch (err: any) {
        setFetchError(err.message || 'Failed to load listings.');
      } finally {
        setLoading(false);
      }
    });
  }, [user, authReady, navigate, login]);

  const handleApprove = async (id: string, type: 'sale' | 'event') => {
    setActionLoading(id);
    try {
      const token = await getToken();
      if (!token) throw new Error('Session expired.');
      const fn = type === 'sale' ? 'sales' : 'events';
      const res = await fetch(`/.netlify/functions/${fn}?id=${id}&action=approve`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error(await res.text());
      if (type === 'sale') setSales((prev) => prev.map((s) => s.id === id ? { ...s, approved: 'y', approvalNotes: undefined } : s));
      else setEvents((prev) => prev.map((e) => e.id === id ? { ...e, approved: 'y', approvalNotes: undefined } : e));
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectConfirm = async (notes: string) => {
    if (!rejectTarget) return;
    setRejectLoading(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('Session expired.');
      const fn = rejectTarget.type === 'sale' ? 'sales' : 'events';
      const res = await fetch(`/.netlify/functions/${fn}?id=${rejectTarget.id}&action=reject`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ notes }),
      });
      if (!res.ok) throw new Error(await res.text());
      if (rejectTarget.type === 'sale') setSales((prev) => prev.map((s) => s.id === rejectTarget.id ? { ...s, approved: 'n', approvalNotes: notes } : s));
      else setEvents((prev) => prev.map((e) => e.id === rejectTarget.id ? { ...e, approved: 'n', approvalNotes: notes } : e));
      setRejectTarget(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to reject.');
    } finally {
      setRejectLoading(false);
    }
  };

  if (!authReady || !isAdmin) {
    return (
      <div className="flex-1 flex items-center justify-center py-16">
        <div className="text-center">
          <ShieldAlert className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
          <p className="text-zinc-500">{fetchError || 'Checking access...'}</p>
        </div>
      </div>
    );
  }

  const filteredSales = filterItems(sales, filter);
  const filteredEvents = filterItems(events, filter);
  const items = tab === 'sales' ? filteredSales : filteredEvents;

  const pendingSalesCount = sales.filter((s) => s.approved !== 'y' && s.approved !== 'n').length;
  const pendingEventsCount = events.filter((e) => e.approved !== 'y' && e.approved !== 'n').length;

  return (
    <div className="flex-1 bg-zinc-50 py-8">
      <div className="max-w-6xl mx-auto px-4">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Admin Review</h1>
          <p className="text-sm text-zinc-500 mt-1">Review and approve or reject submitted listings before they go live.</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-4">
          {(['sales', 'events'] as const).map((t) => {
            const count = t === 'sales' ? pendingSalesCount : pendingEventsCount;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${
                  tab === t ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-700 border border-zinc-300 hover:bg-zinc-50'
                }`}
              >
                {t === 'sales' ? 'Garage Sales' : 'Events'}
                {count > 0 && (
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${tab === t ? 'bg-white text-zinc-900' : 'bg-amber-100 text-amber-700'}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Filter */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {(['pending', 'approved', 'rejected', 'all'] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                filter === f
                  ? f === 'pending' ? 'bg-amber-100 text-amber-800'
                  : f === 'approved' ? 'bg-green-100 text-green-800'
                  : f === 'rejected' ? 'bg-red-100 text-red-800'
                  : 'bg-zinc-200 text-zinc-800'
                  : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
              }`}
            >
              {f === 'pending' && <Clock className="w-3 h-3 inline mr-1" />}
              {f === 'approved' && <CheckCircle className="w-3 h-3 inline mr-1" />}
              {f === 'rejected' && <XCircle className="w-3 h-3 inline mr-1" />}
              {f}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-zinc-400" />
          </div>
        ) : fetchError ? (
          <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            {fetchError}
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-zinc-200">
            <CheckCircle className="w-10 h-10 text-zinc-300 mx-auto mb-3" />
            <p className="text-zinc-500">No {filter} {tab} to review.</p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {tab === 'sales'
              ? (filteredSales as GarageSale[]).map((sale) => (
                  <SaleCard
                    key={sale.id}
                    sale={sale}
                    onApprove={(id) => handleApprove(id, 'sale')}
                    onReject={(id, title) => setRejectTarget({ id, title, type: 'sale' })}
                    onView={setPreviewSale}
                    actionLoading={actionLoading}
                  />
                ))
              : (filteredEvents as Event[]).map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    onApprove={(id) => handleApprove(id, 'event')}
                    onReject={(id, title) => setRejectTarget({ id, title, type: 'event' })}
                    onView={setPreviewEvent}
                    actionLoading={actionLoading}
                  />
                ))
            }
          </div>
        )}
      </div>

      {rejectTarget && (
        <RejectModal
          title={rejectTarget.title}
          onConfirm={handleRejectConfirm}
          onCancel={() => setRejectTarget(null)}
          loading={rejectLoading}
        />
      )}

      {previewSale && (
        <SaleDetailModal sale={previewSale} onClose={() => setPreviewSale(null)} />
      )}

      {previewEvent && (
        <EventDetailModal event={previewEvent} onClose={() => setPreviewEvent(null)} />
      )}
    </div>
  );
}
