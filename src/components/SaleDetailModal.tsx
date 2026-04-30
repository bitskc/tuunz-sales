import { useEffect, useRef, useState } from 'react';
import { GarageSale } from '../types';
import { X, MapPin, Calendar, Clock, Navigation, Heart, Share2, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { saleTimeDisplay, formatDateRange } from '../utils/sales';
import { useIdentity } from '../identity';
import { useSavedSales } from '../hooks/useSavedSales';
import { shareSale } from '../utils/share';
import { getStatusBadge } from '../utils/liveStatus';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface Props {
  sale: GarageSale;
  onClose: () => void;
}

export default function SaleDetailModal({ sale, onClose }: Props) {
  const { user, login } = useIdentity();
  const { toggleSave, isSaved } = useSavedSales();
  const [photoIndex, setPhotoIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const photos = sale.images ?? [];
  const dialogRef = useRef<HTMLDivElement>(null);

  const saved = isSaved(sale.id);

  useFocusTrap(dialogRef);

  // Escape key closes modal; body scroll lock
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sale-detail-title"
        className="bg-white w-full sm:max-w-2xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[95dvh] overflow-hidden"
      >

        {/* Photo gallery */}
        {photos.length > 0 ? (
          <div className="relative bg-black flex-shrink-0">
            <img
              src={photos[photoIndex]}
              alt={`${sale.title} photo ${photoIndex + 1} of ${photos.length}`}
              className="w-full max-h-72 object-contain"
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
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="absolute top-3 right-3 bg-black/50 text-white rounded-full p-1.5 hover:bg-black/70"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-end p-4 border-b border-zinc-100 flex-shrink-0">
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Content */}
        <div className="overflow-y-auto flex-1 p-6">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 id="sale-detail-title" className="text-2xl font-bold text-zinc-900 leading-tight">{sale.title}</h2>
              {(() => {
                const badge = getStatusBadge(sale.liveStatus);
                return badge ? (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold mt-2 ${badge.className}`}>
                    {badge.icon} {badge.label}
                  </span>
                ) : null;
              })()}
            </div>
            <button
              type="button"
              onClick={() => user ? toggleSave(sale.id) : login()}
              className="flex-shrink-0 flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-full border transition-colors"
              style={saved
                ? { borderColor: '#fca5a5', color: '#dc2626', background: '#fef2f2' }
                : { borderColor: '#d4d4d8', color: '#52525b', background: 'white' }
              }
            >
              <Heart className={`w-4 h-4 ${saved ? 'fill-red-500 text-red-500' : ''}`} />
              {saved ? 'Saved' : 'Save'}
            </button>
          </div>

          <p className="text-zinc-600 mb-5 leading-relaxed">{sale.description}</p>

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

          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${sale.lat},${sale.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full bg-zinc-900 text-white py-3 px-4 rounded-xl text-sm font-semibold hover:bg-zinc-800 transition-colors"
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
            className="flex items-center justify-center gap-2 w-full bg-white text-zinc-900 border border-zinc-300 py-3 px-4 rounded-xl text-sm font-semibold hover:bg-zinc-50 transition-colors mt-2"
          >
            {copied ? <Check className="w-4 h-4 text-green-600" /> : <Share2 className="w-4 h-4" />}
            {copied ? 'Link Copied!' : 'Share This Sale'}
          </button>
          <span aria-live="polite" className="sr-only">{copied ? 'Link copied to clipboard' : ''}</span>
        </div>
      </div>
    </div>
  );
}
