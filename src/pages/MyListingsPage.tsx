import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GarageSale, LiveStatus } from '../types';
import { ClipboardList, MapPin, Calendar, Clock, Pencil, Trash2, Loader2, AlertCircle, Radio } from 'lucide-react';
import { isSaleActive, saleTimeDisplay, formatDateRange } from '../utils/sales';
import { setPageSeo } from '../utils/seo';
import { useIdentity } from '../identity';
import EditListingModal from '../components/EditListingModal';
import { STATUS_OPTIONS, getStatusOption } from '../utils/liveStatus';

export default function MyListingsPage() {
  const { user, login, getToken } = useIdentity();
  const [allSales, setAllSales] = useState<GarageSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [editTarget, setEditTarget] = useState<GarageSale | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GarageSale | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [statusLoading, setStatusLoading] = useState<string | null>(null);

  useEffect(() => {
    setPageSeo('My Sales', 'Manage the garage sales you have posted on Tuunz.', '/my-listings');
  }, []);

  useEffect(() => {
    if (!user) return;
    getToken().then((token) => {
      if (!token) { setFetchError('Session expired. Please sign in again.'); setLoading(false); return; }
      fetch('/.netlify/functions/sales?mine=true', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => {
          if (!res.ok) throw new Error(`/.netlify/functions/sales?mine=true: ${res.status} ${res.statusText}`);
          return res.json();
        })
        .then((data: GarageSale[]) => {
          setAllSales(data);
          setLoading(false);
        })
        .catch((err) => {
          console.error('Failed to fetch sales', err);
          setFetchError('Failed to load your listings. Please try again.');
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
      const res = await fetch(`/.netlify/functions/sales?id=${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || 'Failed to delete');
      }
      setAllSales((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete listing.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleSaveEdit = (updated: GarageSale) => {
    setAllSales((prev) => prev.map((s) => s.id === updated.id ? updated : s));
    setEditTarget(null);
  };

  const handleStatusChange = async (saleId: string, newStatus: LiveStatus | '') => {
    setStatusLoading(saleId);
    try {
      const token = await getToken();
      if (!token) throw new Error('Session expired.');
      const res = await fetch(`/.netlify/functions/sales?id=${saleId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ liveStatus: newStatus }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      setAllSales((prev) =>
        prev.map((s) => s.id === saleId ? { ...s, liveStatus: newStatus || undefined } : s)
      );
    } catch (err) {
      console.error('Status update failed', err);
    } finally {
      setStatusLoading(null);
    }
  };

  if (!user) {
    return (
      <div className="flex-1 bg-zinc-50 py-8">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center py-16">
            <ClipboardList className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-zinc-900 mb-2">Sign in to manage your listings</h2>
            <p className="text-zinc-500 mb-6">View, edit, and delete the garage sales you have posted.</p>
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
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">My Sales</h1>
          <p className="text-sm text-zinc-600">
            Listings you've posted — including expired ones. Set your live status so buyers know when you're open and when you're done.
          </p>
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
        ) : allSales.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-zinc-200">
            <ClipboardList className="w-10 h-10 text-zinc-300 mx-auto mb-3" />
            <p className="text-zinc-500">You haven't posted any sales yet.</p>
            <Link
              to="/post"
              className="inline-block mt-4 bg-zinc-900 text-white px-5 py-2 rounded-md text-sm font-medium hover:bg-zinc-800 transition-colors"
            >
              Post Your First Sale
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {allSales.map((sale) => {
              const active = isSaleActive(sale);
              return (
                <div
                  key={sale.id}
                  className="bg-white rounded-xl border border-zinc-200 overflow-hidden flex flex-col"
                >
                  {sale.images?.[0] && (
                    <img src={sale.images[0]} alt={sale.title} className="w-full aspect-video object-cover" />
                  )}
                  <div className="p-5 flex-1">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-bold text-lg line-clamp-2">
                        {sale.approved === 'y' ? (
                          <Link to={`/sale/${sale.id}`} className="text-zinc-900 hover:underline">
                            {sale.title}
                          </Link>
                        ) : (
                          <span className="text-zinc-900">{sale.title}</span>
                        )}
                      </h3>
                      <span className={`flex-shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${
                        sale.approved === 'n'
                          ? 'bg-red-100 text-red-700'
                          : sale.approved !== 'y'
                          ? 'bg-amber-100 text-amber-700'
                          : active ? 'bg-green-100 text-green-700' : 'bg-zinc-100 text-zinc-500'
                      }`}>
                        {sale.approved === 'n' ? 'Listing Denied' : sale.approved !== 'y' ? 'Pending Approval' : active ? 'Active' : 'Expired'}
                      </span>
                    </div>
                    {sale.approved === 'n' && sale.approvalNotes && (
                      <div className="mb-3 bg-red-50 border border-red-200 rounded-md px-3 py-2 text-xs text-red-700">
                        <span className="font-semibold">Reason: </span>{sale.approvalNotes}
                      </div>
                    )}
                    <p className="text-zinc-600 text-sm mb-3 line-clamp-2">{sale.description}</p>
                    <div className="space-y-1.5 text-sm text-zinc-500">
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span className="line-clamp-1">{sale.address}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 flex-shrink-0" />
                        <span>{formatDateRange(sale, 'MMM d, yyyy')}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 flex-shrink-0" />
                        <span>{saleTimeDisplay(sale)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Live Pulse status controls */}
                  {active && (
                    <div className="px-5 pb-4">
                      <div className="flex items-center gap-1.5 mb-2">
                        <Radio className="w-3.5 h-3.5 text-zinc-400" />
                        <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Live Status</span>
                        {statusLoading === sale.id && (
                          <Loader2 className="w-3 h-3 animate-spin text-zinc-400" />
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 mb-2">
                        {sale.liveStatus
                          ? getStatusOption(sale.liveStatus)?.description
                          : 'Tap a status to let buyers know if you\'re open or closed'}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {STATUS_OPTIONS.map((opt) => {
                          const selected = sale.liveStatus === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={statusLoading === sale.id}
                              onClick={() => handleStatusChange(sale.id, selected ? '' : opt.value as LiveStatus)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-all disabled:opacity-50 ${
                                selected
                                  ? `${opt.bg} ${opt.color} ${opt.border} ring-2 ring-offset-1 ring-current`
                                  : 'bg-white text-zinc-500 border-zinc-200 hover:border-zinc-300'
                              }`}
                            >
                              <span>{opt.icon}</span>
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="p-4 border-t border-zinc-100 bg-zinc-50 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditTarget(sale)}
                      className="flex-1 flex items-center justify-center gap-2 bg-white text-zinc-900 border border-zinc-300 py-2 px-3 rounded-md text-sm font-medium hover:bg-zinc-50 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => { setDeleteTarget(sale); setDeleteError(''); }}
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
        <EditListingModal
          sale={editTarget}
          onClose={() => setEditTarget(null)}
          onSave={handleSaveEdit}
        />
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={(e) => e.target === e.currentTarget && !deleteLoading && setDeleteTarget(null)}
        >
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
            <h2 className="text-lg font-bold text-zinc-900 mb-2">Delete listing?</h2>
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
