import React, { useEffect, useRef, useState } from 'react';
import { Event, EVENT_CATEGORIES } from '../types';
import { X, MapPin, Calendar, Clock, AlignLeft, Type, Loader2, AlertCircle, Globe, DollarSign, Tag, ImagePlus } from 'lucide-react';
import { useIdentity } from '../identity';
import { format } from 'date-fns';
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
  for (let h = 6; h <= 23; h++) {
    for (const m of [0, 30]) {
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
  event: Event;
  onClose: () => void;
  onSave: (updated: Event) => void;
}

export default function EditEventModal({ event, onClose, onSave }: Props) {
  const { getToken } = useIdentity();

  const [title, setTitle] = useState(event.title);
  const [description, setDescription] = useState(event.description);
  const [category, setCategory] = useState(event.category ?? '');
  const [address, setAddress] = useState(event.address);
  const [startDate, setStartDate] = useState(event.startDate);
  const [endDate, setEndDate] = useState(event.endDate ?? event.startDate);
  const [startTime, setStartTime] = useState(event.startTime ?? '');
  const [endTime, setEndTime] = useState(event.endTime ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(event.websiteUrl ?? '');
  const [cost, setCost] = useState(event.cost ?? '');

  const [query, setQuery] = useState(event.address);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number }>({ lat: event.lat, lng: event.lng });

  const [existingImages, setExistingImages] = useState<string[]>(event.images ?? []);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [newPreviews, setNewPreviews] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const newPreviewsRef = useRef<string[]>([]);
  const dialogRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const suggestionsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const totalPhotos = existingImages.length + newFiles.length;

  useFocusTrap(dialogRef);

  // Escape key + scroll lock
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape' && !loading) onClose(); };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [onClose, loading]);

  useEffect(() => {
    if (suggestionsTimerRef.current) clearTimeout(suggestionsTimerRef.current);
    if (query.length < 3) { setSuggestions([]); return; }
    suggestionsTimerRef.current = setTimeout(() => {
      fetch(`/.netlify/functions/geocode?q=${encodeURIComponent(query)}`)
        .then((r) => r.json())
        .then((data: Suggestion[]) => setSuggestions(data))
        .catch(() => {});
    }, 250);
    return () => { if (suggestionsTimerRef.current) clearTimeout(suggestionsTimerRef.current); };
  }, [query]);

  // Revoke preview URLs that were removed, and keep ref in sync
  useEffect(() => {
    const previous = newPreviewsRef.current;
    const removedUrls = previous.filter((url) => !newPreviews.includes(url));
    removedUrls.forEach((url) => URL.revokeObjectURL(url));
    newPreviewsRef.current = newPreviews;
  }, [newPreviews]);

  // Revoke any remaining preview URLs on unmount
  useEffect(() => {
    return () => { newPreviewsRef.current.forEach((url) => URL.revokeObjectURL(url)); };
  }, []);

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
    if (endDate && startDate && endDate < startDate) {
      setError('End date cannot be before start date.');
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('Session expired. Please sign in again.');

      // Upload new photos
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      const newUrls: string[] = [];
      if (newFiles.length > 0 && currentUser) {
        for (let i = 0; i < newFiles.length; i++) {
          const blob = await resizeImage(newFiles[i]);
          const path = `${currentUser.id}/events/${event.id}/${Date.now()}_${i}.jpg`;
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

      const res = await fetch(`/.netlify/functions/events?id=${event.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title, description, address,
          lat: selectedCoords.lat, lng: selectedCoords.lng,
          startDate, endDate: endDate || startDate,
          startTime, endTime, category, websiteUrl, cost,
          images: finalImages,
        }),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || 'Failed to update event');
      }
      const updated: Event = await res.json();
      onSave(updated);
    } catch (err: any) {
      setError(err.message || 'Failed to save changes.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && !loading && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-event-title"
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between p-6 border-b border-zinc-100">
          <h2 id="edit-event-title" className="text-xl font-bold text-zinc-900">Edit Event</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            disabled={loading}
            className="p-1 rounded-md hover:bg-zinc-100 disabled:opacity-50"
          >
            <X className="w-5 h-5 text-zinc-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div role="alert" className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-md text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              {error}
            </div>
          )}

          <div>
            <label htmlFor="edit-event-title-input" className="block text-sm font-medium text-zinc-700 mb-1">Title</label>
            <div className="relative">
              <Type className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <input
                id="edit-event-title-input"
                type="text" required value={title} onChange={(e) => setTitle(e.target.value)}
                className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-event-category" className="block text-sm font-medium text-zinc-700 mb-1">Category</label>
            <div className="relative">
              <Tag className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <select
                id="edit-event-category"
                value={category} onChange={(e) => setCategory(e.target.value)}
                className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm appearance-none bg-white"
              >
                <option value="">No category</option>
                {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="edit-event-description" className="block text-sm font-medium text-zinc-700 mb-1">Description</label>
            <div className="relative">
              <AlignLeft className="absolute left-3 top-3 h-4 w-4 text-zinc-400 pointer-events-none" />
              <textarea
                id="edit-event-description"
                required rows={3} value={description} onChange={(e) => setDescription(e.target.value)}
                className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-event-address" className="block text-sm font-medium text-zinc-700 mb-1">Venue / Address</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <input
                id="edit-event-address"
                type="text" required value={address}
                onChange={(e) => { setAddress(e.target.value); setQuery(e.target.value); }}
                onBlur={() => setTimeout(() => setSuggestions([]), 200)}
                className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
              />
            </div>
            {suggestions.length > 0 && (
              <div className="mt-1 border border-zinc-200 rounded-lg bg-white shadow-sm divide-y divide-zinc-100">
                {suggestions.map((s) => (
                  <button key={s.label} type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-zinc-50"
                    onClick={() => { setAddress(s.label); setQuery(s.label); setSelectedCoords({ lat: parseFloat(s.lat), lng: parseFloat(s.lon) }); setSuggestions([]); }}>
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-event-start-date" className="block text-sm font-medium text-zinc-700 mb-1">Start Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                <input
                  id="edit-event-start-date"
                  type="date" required value={startDate}
                  onChange={(e) => { setStartDate(e.target.value); if (!endDate) setEndDate(e.target.value); }}
                  className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm" />
              </div>
            </div>
            <div>
              <label htmlFor="edit-event-end-date" className="block text-sm font-medium text-zinc-700 mb-1">End Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                <input
                  id="edit-event-end-date"
                  type="date" min={startDate || ''} value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-event-start-time" className="block text-sm font-medium text-zinc-700 mb-1">Start Time</label>
              <div className="relative">
                <Clock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                <select
                  id="edit-event-start-time"
                  value={startTime} onChange={(e) => setStartTime(e.target.value)}
                  className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm appearance-none bg-white">
                  <option value="">No time</option>
                  {TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="edit-event-end-time" className="block text-sm font-medium text-zinc-700 mb-1">End Time</label>
              <div className="relative">
                <Clock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                <select
                  id="edit-event-end-time"
                  value={endTime} onChange={(e) => setEndTime(e.target.value)}
                  className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm appearance-none bg-white">
                  <option value="">No time</option>
                  {TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="edit-event-website" className="block text-sm font-medium text-zinc-700 mb-1">Website / Ticket URL</label>
            <div className="relative">
              <Globe className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <input
                id="edit-event-website"
                type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)}
                className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                placeholder="https://..." />
            </div>
          </div>

          <div>
            <label htmlFor="edit-event-cost" className="block text-sm font-medium text-zinc-700 mb-1">Cost</label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <input
                id="edit-event-cost"
                type="text" value={cost} onChange={(e) => setCost(e.target.value)}
                className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                placeholder="Free, $10..." />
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

          <div className="flex gap-3 pt-2">
            <button type="button" disabled={loading} onClick={onClose}
              className="flex-1 py-2 px-4 border border-zinc-300 rounded-md text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-zinc-900 text-white rounded-md text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 transition-colors">
              {loading
                ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /><span className="sr-only">Saving…</span>Saving...</>
                : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
