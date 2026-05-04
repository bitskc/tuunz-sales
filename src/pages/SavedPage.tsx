import { useEffect, useMemo, useState } from 'react';
import { GarageSale } from '../types';
import { MapPin, Calendar, Clock, Navigation, Bookmark, Heart, Share2, Check } from 'lucide-react';
import { saleTimeDisplay, formatDateRange } from '../utils/sales';
import { setPageSeo } from '../utils/seo';
import { useIdentity } from '../identity';
import { useSavedSales } from '../hooks/useSavedSales';
import SaleDetailModal from '../components/SaleDetailModal';
import { shareCollection } from '../utils/share';

export default function SavedPage() {
  const [sales, setSales] = useState<GarageSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [selectedSale, setSelectedSale] = useState<GarageSale | null>(null);
  const [copied, setCopied] = useState(false);
  const { user, login } = useIdentity();
  const { savedIds, toggleSave, isSaved } = useSavedSales();

  useEffect(() => {
    setPageSeo('Saved Garage Sales', 'Your saved garage sales to visit.', '/saved');
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/.netlify/functions/sales', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`sales: ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setSales(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setFetchError('Failed to load sales. Please try again.');
        setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const savedSales = useMemo(
    () => sales.filter((s) => savedIds.has(s.id)),
    [sales, savedIds]
  );

  if (!user) {
    return (
      <div className="flex-1 bg-zinc-50 py-8">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center py-16">
            <Bookmark className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-zinc-900 mb-2">Sign in to save sales</h2>
            <p className="text-zinc-500 mb-6">Save garage sales you want to visit and view them all in one place.</p>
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
            Saved Sales
          </h1>
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-zinc-600">
              Your saved garage sales to visit. Tap the heart icon on any sale to add or remove it.
            </p>
            {savedSales.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await shareCollection(savedSales.map((s) => s.id), savedSales.length);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="flex-shrink-0 inline-flex items-center gap-2 px-4 py-2 bg-white border border-zinc-300 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-green-600" /> : <Share2 className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Share All'}
              </button>
            )}
          </div>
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
        ) : savedSales.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-zinc-200">
            <Heart className="w-10 h-10 text-zinc-300 mx-auto mb-3" />
            <p className="text-zinc-500">You haven't saved any sales yet.</p>
            <p className="text-zinc-600 text-sm mt-2">Browse the Cards or List view and tap the heart icon to save sales you want to visit.</p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {savedSales.map((sale) => (
              <div
                key={sale.id}
                className="bg-white rounded-xl border border-zinc-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col cursor-pointer"
                onClick={() => setSelectedSale(sale)}
              >
                {sale.images?.[0] && (
                  <img src={sale.images[0]} alt={sale.title} className="w-full aspect-video object-cover" />
                )}
                <div className="p-6 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-xl mb-2 line-clamp-2 text-zinc-900">{sale.title}</h3>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); toggleSave(sale.id); }}
                      className="flex-shrink-0 p-1 -mt-1 -mr-1"
                      title="Remove from saved"
                    >
                      <Heart className="w-5 h-5 fill-red-500 text-red-500" />
                    </button>
                  </div>
                  <p className="text-zinc-600 text-sm mb-4 line-clamp-3">{sale.description}</p>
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
      {selectedSale && (
        <SaleDetailModal sale={selectedSale} onClose={() => setSelectedSale(null)} />
      )}
    </div>
  );
}
