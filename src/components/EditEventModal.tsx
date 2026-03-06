import React, { useEffect, useRef, useState } from 'react';
import { Event, EVENT_CATEGORIES } from '../types';
import { X, MapPin, Calendar, Clock, AlignLeft, Type, Loader2, AlertCircle, Globe, DollarSign, Tag } from 'lucide-react';
import { useIdentity } from '../identity';
import { format } from 'date-fns';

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

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const suggestionsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const todayStr = format(new Date(), 'yyyy-MM-dd');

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
      const res = await fetch(`/.netlify/functions/events?id=${event.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title, description, address,
          lat: selectedCoords.lat, lng: selectedCoords.lng,
          startDate, endDate: endDate || startDate,
          startTime, endTime, category, websiteUrl, cost,
          images: event.images ?? [],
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
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-zinc-100">
          <h2 className="text-xl font-bold text-zinc-900">Edit Event</h2>
          <button type="button" onClick={onClose} disabled={loading} className="p-1 rounded-md hover:bg-zinc-100 disabled:opacity-50">
            <X className="w-5 h-5 text-zinc-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-md text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Title</label>
            <div className="relative">
              <Type className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <input
                type="text" required value={title} onChange={(e) => setTitle(e.target.value)}
                className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Category</label>
            <div className="relative">
              <Tag className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <select
                value={category} onChange={(e) => setCategory(e.target.value)}
                className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm appearance-none bg-white"
              >
                <option value="">No category</option>
                {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Description</label>
            <div className="relative">
              <AlignLeft className="absolute left-3 top-3 h-4 w-4 text-zinc-400 pointer-events-none" />
              <textarea
                required rows={3} value={description} onChange={(e) => setDescription(e.target.value)}
                className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Venue / Address</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <input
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
              <label className="block text-sm font-medium text-zinc-700 mb-1">Start Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                <input type="date" required min={todayStr} value={startDate}
                  onChange={(e) => { setStartDate(e.target.value); if (!endDate) setEndDate(e.target.value); }}
                  className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">End Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                <input type="date" min={startDate || todayStr} value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Start Time</label>
              <div className="relative">
                <Clock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                <select value={startTime} onChange={(e) => setStartTime(e.target.value)}
                  className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm appearance-none bg-white">
                  <option value="">No time</option>
                  {TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">End Time</label>
              <div className="relative">
                <Clock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                <select value={endTime} onChange={(e) => setEndTime(e.target.value)}
                  className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm appearance-none bg-white">
                  <option value="">No time</option>
                  {TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Website / Ticket URL</label>
            <div className="relative">
              <Globe className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <input type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)}
                className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                placeholder="https://..." />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Cost</label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <input type="text" value={cost} onChange={(e) => setCost(e.target.value)}
                className="pl-9 block w-full border border-zinc-300 rounded-md py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                placeholder="Free, $10..." />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" disabled={loading} onClick={onClose}
              className="flex-1 py-2 px-4 border border-zinc-300 rounded-md text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-zinc-900 text-white rounded-md text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 transition-colors">
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Saving...</> : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
