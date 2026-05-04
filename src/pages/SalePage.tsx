import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MapPin, Calendar, Clock, Navigation, Heart, Share2, ArrowLeft, ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { GarageSale } from '../types';
import { saleTimeDisplay, formatDateRange } from '../utils/sales';
import { useIdentity } from '../identity';
import { useSavedSales } from '../hooks/useSavedSales';
import { setPageSeo } from '../utils/seo';
import { shareSale } from '../utils/share';
import { getStatusBadge } from '../utils/liveStatus';

export default function SalePage() {
  const { id } = useParams<{ id: string }>();
  const [sale, setSale] = useState<GarageSale | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [photoIndex, setPhotoIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const { user, login } = useIdentity();
  const { toggleSave, isSaved } = useSavedSales();

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    fetch(`/.netlify/functions/sales?id=${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((res) => {
        if (res.status === 404) {
          const e: any = new Error('not_found');
          e.notFound = true;
          throw e;
        }
        if (!res.ok) throw new Error(`sales: ${res.status} ${res.statusText}`);
        return res.json();
      })
      .then((data: GarageSale) => {
        setSale(data);
        setLoading(false);
        setPageSeo(
          data.title,
          `${data.description.slice(0, 120)} — ${data.address}`,
          `/sale/${data.id}`
        );
      })
      .catch((err: any) => {
        if (err.name === 'AbortError') return;
        setLoading(false);
        if (err.notFound) {
          setError('not_found');
        } else {
          setError('network_error');
        }
      });
    return () => controller.abort();
  }, [id]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-900" />
      </div>
    );
  }

  if (error || !sale) {
    return (
      <div role="alert" className="flex-1 flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-zinc-500">
          {error === 'not_found'
            ? 'This listing is not currently available. It may still be pending review, expired, or no longer public.'
            : error
            ? 'Failed to load this listing.'
            : 'Sale not found.'}
        </p>
        <Link to="/table" className="text-sm font-medium text-zinc-900 hover:underline flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back to sales
        </Link>
      </div>
    );
  }

  const photos = sale.images ?? [];
  const saved = isSaved(sale.id);

  return (
    <div className="flex-1 bg-zinc-50 py-8">
      <div className="max-w-2xl mx-auto px-4">
        <Link to="/table" className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to sales
        </Link>

        <div className="bg-white rounded-2xl shadow-sm border border-zinc-200 overflow-hidden">
          {/* Photo gallery */}
          {photos.length > 0 && (
            <div className="relative bg-black">
              <img
                src={photos[photoIndex]}
                alt={`${sale.title} photo ${photoIndex + 1}`}
                className="w-full max-h-96 object-contain"
              />
              {photos.length > 1 && (
                <>
                   <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() => setPhotoIndex((i) => (i - 1 + photos.length) % photos.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 text-white rounded-full p-1.5 hover:bg-black/70"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() => setPhotoIndex((i) => (i + 1) % photos.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 text-white rounded-full p-1.5 hover:bg-black/70"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5">
                    {photos.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={`Photo ${i + 1} of ${photos.length}`}
                        aria-current={i === photoIndex ? true : undefined}
                        onClick={() => setPhotoIndex(i)}
                        className={`w-2 h-2 rounded-full transition-colors ${i === photoIndex ? 'bg-white' : 'bg-white/40'}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Content */}
          <div className="p-6 sm:p-8">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 leading-tight">{sale.title}</h1>
                {(() => {
                  const badge = getStatusBadge(sale.liveStatus);
                  return badge ? (
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold mt-2 ${badge.className}`}>
                      {badge.icon} {badge.label}
                    </span>
                  ) : null;
                })()}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => user ? toggleSave(sale.id) : login()}
                  className="flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-full border transition-colors"
                  style={saved
                    ? { borderColor: '#fca5a5', color: '#dc2626', background: '#fef2f2' }
                    : { borderColor: '#d4d4d8', color: '#52525b', background: 'white' }
                  }
                >
                  <Heart className={`w-4 h-4 ${saved ? 'fill-red-500 text-red-500' : ''}`} />
                  {saved ? 'Saved' : 'Save'}
                </button>
              </div>
            </div>

            <p className="text-zinc-600 mb-6 leading-relaxed">{sale.description}</p>

            <div className="space-y-3 mb-6">
              <div className="flex items-start gap-3 text-zinc-700">
                <MapPin className="w-5 h-5 mt-0.5 flex-shrink-0 text-zinc-400" />
                <span>{sale.address}</span>
              </div>
              <div className="flex items-center gap-3 text-zinc-700">
                <Calendar className="w-5 h-5 flex-shrink-0 text-zinc-400" />
                <span>{formatDateRange(sale)}</span>
              </div>
              <div className="flex items-center gap-3 text-zinc-700">
                <Clock className="w-5 h-5 flex-shrink-0 text-zinc-400" />
                <span>{saleTimeDisplay(sale)}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${sale.lat},${sale.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 flex-1 bg-zinc-900 text-white py-3 px-4 rounded-xl text-sm font-semibold hover:bg-zinc-800 transition-colors"
              >
                <Navigation className="w-4 h-4" />
                Get Directions
              </a>
              <button
                type="button"
                onClick={async () => {
                  await shareSale(sale);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="flex items-center justify-center gap-2 flex-1 bg-white text-zinc-900 border border-zinc-300 py-3 px-4 rounded-xl text-sm font-semibold hover:bg-zinc-50 transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-green-600" /> : <Share2 className="w-4 h-4" />}
                {copied ? 'Link Copied!' : 'Share This Sale'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
