import React, { useEffect, useRef, useState } from 'react';
import { GarageSale } from '../types';
import { X, MapPin, Calendar, Clock, AlignLeft, Type, Loader2, ImagePlus, AlertCircle } from 'lucide-react';
import { useIdentity } from '../identity';
import { resizeImage } from '../utils/resizeImage';
import { supabase } from '../supabase';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface Suggestion {
  label: string;
  lat: string;
  lon: string;
}

const TIME_OPTIONS: { value: string; label: string }[] = (() => {
  const opts: { value: string; label: string }[] = [];
  for (let h = 6; h <= 20; h++) {
    for (const m of [0, 30]) {
      if (h === 20 && m === 30) continue;
      const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const hour12 = h % 12 === 0 ? 12 : h % 12;
      const ampm = h < 12 ? 'AM' : 'PM';
      const label = `${hour12}:${String(m).padStart(2, '0')} ${ampm}`;
      opts.push({ value, label });
    }
  }
  return opts;
})();

interface Props {
  sale: GarageSale;
  onClose: () => void;
  onSave: (updated: GarageSale) => void;
}

export default function EditListingModal({ sale, onClose, onSave }: Props) {
  const { getToken } = useIdentity();

  const [title, setTitle] = useState(sale.title);
  const [description, setDescription] = useState(sale.description);
  const [address, setAddress] = useState(sale.address);
  const [startDate, setStartDate] = useState(sale.startDate);
  const [endDate, setEndDate] = useState(sale.endDate ?? sale.startDate);
  const [startTime, setStartTime] = useState(sale.startTime ?? '');
  const [endTime, setEndTime] = useState(sale.endTime ?? '');

  const [query, setQuery] = useState(sale.address);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number }>({ lat: sale.lat, lng: sale.lng });
  const [addressFocused, setAddressFocused] = useState(false);

  const [existingImages, setExistingImages] = useState<string[]>(sale.images ?? []);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [newPreviews, setNewPreviews] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const newPreviewsRef = useRef<string[]>([]);
  const dialogRef = useRef<HTMLDivElement>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const totalPhotos = existingImages.length + newFiles.length;

  useFocusTrap(dialogRef);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      if (query.length < 3) { setSuggestions([]); return; }
      fetch(`/.netlify/functions/geocode?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then((r) => r.json())
        .then((data: Suggestion[]) => setSuggestions(data))
        .catch(() => {});
    }, 250);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [query]);

  // Revoke URLs for previews removed during the modal's lifetime, and keep ref in sync
  useEffect(() => {
    const previous = newPreviewsRef.current;
    const removedUrls = previous.filter((url) => !newPreviews.includes(url));
    removedUrls.forEach((url) => URL.revokeObjectURL(url));
    newPreviewsRef.current = newPreviews;
  }, [newPreviews]);

  // Revoke any remaining new preview object URLs on unmount
  useEffect(() => {
    return () => { newPreviewsRef.current.forEach((url) => URL.revokeObjectURL(url)); };
  }, []);

  // Escape key + body scroll lock
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape' && !saving) onClose(); };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [onClose, saving]);

  const handleAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setAddress(val);
    setQuery(val);
    setSelectedCoords({ lat: 0, lng: 0 });
  };

  const handleSuggestionPick = (s: Suggestion) => {
    setAddress(s.label);
    setQuery(s.label);
    setSelectedCoords({ lat: parseFloat(s.lat), lng: parseFloat(s.lon) });
    setSuggestions([]);
  };

  const handleRemoveExisting = (index: number) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files ?? []);
    setNewFiles((prev) => {
      const remaining = 4 - existingImages.length - prev.length;
      if (remaining <= 0) return prev;
      const nextAdd = files.slice(0, remaining);
      setNewPreviews((prevPreviews) => [
        ...prevPreviews,
        ...nextAdd.map((f) => URL.createObjectURL(f)),
      ]);
      return [...prev, ...nextAdd];
    });
    e.target.value = '';
  };

  const handleRemoveNew = (index: number) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== index));
    setNewPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    try {
      let lat = selectedCoords.lat;
      let lng = selectedCoords.lng;
      if (!lat && !lng) {
        const geoRes = await fetch(`/.netlify/functions/geocode?q=${encodeURIComponent(address)}`);
        if (!geoRes.ok) throw new Error('Failed to geocode address.');
        const geoData = await geoRes.json();
        if (!geoData?.length) throw new Error('Could not find that address. Please be more specific.');
        lat = parseFloat(geoData[0].lat);
        lng = parseFloat(geoData[0].lon);
      }

      const { data: { user: currentUser } } = await supabase.auth.getUser();
      const newUrls: string[] = [];
      if (newFiles.length > 0 && currentUser) {
        for (let i = 0; i < newFiles.length; i++) {
          const blob = await resizeImage(newFiles[i]);
          const path = `${currentUser.id}/${sale.id}/${Date.now()}_${i}.jpg`;
          const { error: uploadErr } = await supabase.storage
            .from('sale-images')
            .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
          if (!uploadErr) {
            const { data: { publicUrl } } = supabase.storage.from('sale-images').getPublicUrl(path);
            newUrls.push(publicUrl);
          }
        }
      }

      const finalImages = [...existingImages, ...newUrls];

      const body = JSON.stringify({
        title, description, address, lat, lng,
        startDate, endDate: endDate || startDate,
        startTime, endTime, images: finalImages,
      });

      const makeRequest = async (token: string) =>
        fetch(`/.netlify/functions/sales?id=${sale.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body,
        });

      let token = await getToken();
      if (!token) throw new Error('Not authenticated.');

      let res = await makeRequest(token);
      if (res.status === 401) {
        const refreshed = await getToken(true);
        if (refreshed) res = await makeRequest(refreshed);
      }
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'Failed to save changes.');
      }

      const updated: GarageSale = await res.json();
      onSave(updated);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => e.target === e.currentTarget && !saving && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-listing-title"
        className="bg-white w-full sm:max-w-2xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[95dvh] overflow-hidden"
      >

        <div className="flex items-center justify-between p-6 border-b border-zinc-100 flex-shrink-0">
          <h2 id="edit-listing-title" className="text-xl font-bold text-zinc-900">Edit Listing</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {error && (
              <div role="alert" className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                {error}
              </div>
            )}

            <div>
              <label htmlFor="edit-title" className="block text-sm font-medium text-zinc-700 mb-1">Sale Title</label>
              <div className="relative">
                <Type className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-400 pointer-events-none" />
                <input
                  id="edit-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="pl-10 block w-full border border-zinc-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-desc" className="block text-sm font-medium text-zinc-700 mb-1">Description</label>
              <div className="relative">
                <AlignLeft className="absolute left-3 top-3 h-5 w-5 text-zinc-400 pointer-events-none" />
                <textarea
                  id="edit-desc"
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="pl-10 block w-full border border-zinc-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Photos <span className="text-zinc-400 font-normal">(up to 4 total)</span>
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleAddFiles}
              />
              <div className="flex flex-wrap gap-2">
                {existingImages.map((url, i) => (
                  <div key={url} className="relative w-20 h-20 rounded-lg overflow-hidden border border-zinc-200 flex-shrink-0">
                    <img src={url} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      aria-label={`Remove photo ${i + 1}`}
                      onClick={() => handleRemoveExisting(i)}
                      className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 hover:bg-black/80"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {newPreviews.map((src, i) => (
                  <div key={src} className="relative w-20 h-20 rounded-lg overflow-hidden border border-zinc-200 flex-shrink-0">
                    <img src={src} alt={`New photo ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      aria-label={`Remove new photo ${i + 1}`}
                      onClick={() => handleRemoveNew(i)}
                      className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 hover:bg-black/80"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {totalPhotos < 4 && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-20 h-20 rounded-lg border-2 border-dashed border-zinc-300 hover:border-zinc-400 flex flex-col items-center justify-center gap-1 text-zinc-400 hover:text-zinc-500 transition-colors flex-shrink-0"
                  >
                    <ImagePlus className="w-5 h-5" />
                    <span className="text-xs">Add</span>
                  </button>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="edit-address" className="block text-sm font-medium text-zinc-700 mb-1">Full Address</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-400 pointer-events-none" />
                <input
                  id="edit-address"
                  type="text"
                  required
                  value={address}
                  onChange={handleAddressChange}
                  onFocus={() => setAddressFocused(true)}
                  onBlur={() => setTimeout(() => setAddressFocused(false), 200)}
                  className="pl-10 block w-full border border-zinc-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
                />
              </div>
              {suggestions.length > 0 && addressFocused && (
                <div className="mt-1 border border-zinc-200 rounded-lg bg-white shadow-sm divide-y divide-zinc-100">
                  {suggestions.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      className="w-full text-left px-3 py-2 text-sm hover:bg-zinc-50"
                      onClick={() => handleSuggestionPick(s)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-startDate" className="block text-sm font-medium text-zinc-700 mb-1">Start Date</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-400 pointer-events-none" />
                  <input
                    id="edit-startDate"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="pl-10 block w-full border border-zinc-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="edit-endDate" className="block text-sm font-medium text-zinc-700 mb-1">End Date <span className="text-zinc-400 font-normal">(optional)</span></label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-400 pointer-events-none" />
                  <input
                    id="edit-endDate"
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="pl-10 block w-full border border-zinc-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-startTime" className="block text-sm font-medium text-zinc-700 mb-1">Start Time <span className="text-zinc-400 font-normal">(optional)</span></label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-400 pointer-events-none" />
                  <select
                    id="edit-startTime"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="pl-10 block w-full border border-zinc-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent appearance-none bg-white"
                  >
                    <option value="">Select time</option>
                    {TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="edit-endTime" className="block text-sm font-medium text-zinc-700 mb-1">End Time <span className="text-zinc-400 font-normal">(optional)</span></label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-400 pointer-events-none" />
                  <select
                    id="edit-endTime"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="pl-10 block w-full border border-zinc-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent appearance-none bg-white"
                  >
                    <option value="">Select time</option>
                    {TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="rounded-md bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-amber-600" />
              <span>Saving changes will send your listing back for re-approval. It won't be publicly visible until it's approved again.</span>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full flex justify-center items-center gap-2 py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-zinc-900 disabled:opacity-50 transition-colors"
              >
                {saving && <Loader2 className="animate-spin w-5 h-5" />}
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
