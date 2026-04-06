import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Calendar, Clock, AlignLeft, Type, Loader2, ArrowRight, ImagePlus, X, CheckCircle2, Globe, DollarSign, Tag } from 'lucide-react';
import { format } from 'date-fns';
import { useIdentity } from '../identity';
import { setPageSeo } from '../utils/seo';
import { resizeImage } from '../utils/resizeImage';
import { supabase } from '../supabase';
import { EVENT_CATEGORIES } from '../types';

interface Suggestion {
  label: string;
  lat: string;
  lon: string;
}

interface FormDataState {
  title: string;
  description: string;
  address: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  category: string;
  websiteUrl: string;
  cost: string;
}

interface DraftSubmission {
  formData: FormDataState;
  selectedCoords: { lat: number; lng: number } | null;
  imageDataUrls?: string[];
}

const DRAFT_KEY = 'tuunz_post_event_draft_v1';
const PENDING_SUBMIT_KEY = 'tuunz_post_event_pending_v1';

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

export default function PostEventPage() {
  const navigate = useNavigate();
  const { user, login, getToken, authReady, authEnabled, authError } = useIdentity();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [query, setQuery] = useState('');
  const [addressFocused, setAddressFocused] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewsRef = useRef<string[]>([]);
  const autoSubmitStartedRef = useRef(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loginDismissedRef = useRef(false);

  previewsRef.current = previews;

  const [formData, setFormData] = useState<FormDataState>({
    title: '',
    description: '',
    address: '',
    startDate: '',
    endDate: '',
    startTime: '',
    endTime: '',
    category: '',
    websiteUrl: '',
    cost: '',
  });

  const saveDraft = async (nextForm: FormDataState, nextCoords: { lat: number; lng: number } | null, files?: File[]) => {
    const imageDataUrls: string[] = [];
    if (files && files.length > 0) {
      for (const file of files) {
        try {
          const reader = new FileReader();
          const dataUrl = await new Promise<string>((resolve, reject) => {
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          imageDataUrls.push(dataUrl);
        } catch (e) {
          console.error('Failed to save image to draft', e);
        }
      }
    }
    const draft: DraftSubmission = { formData: nextForm, selectedCoords: nextCoords, imageDataUrls };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  };

  const clearDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    localStorage.removeItem(PENDING_SUBMIT_KEY);
  };

  // Require authentication before allowing access to the form
  useEffect(() => {
    if (!authReady) return;
    if (!user && !loginDismissedRef.current) {
      loginDismissedRef.current = true;
      login(undefined, 'Please sign in to continue posting your event');
    } else if (!user && loginDismissedRef.current) {
      navigate('/');
    }
  }, [authReady, user, login, navigate]);

  useEffect(() => {
    setPageSeo('Post an Event', 'Post your local event on Tuunz and share it with the community.', '/events/post');
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    (async () => {
      try {
        const draft = JSON.parse(raw) as DraftSubmission;
        if (draft?.formData) setFormData(draft.formData);
        if (draft?.selectedCoords) setSelectedCoords(draft.selectedCoords);
        if (draft?.imageDataUrls && draft.imageDataUrls.length > 0) {
          const files: File[] = [];
          const previewUrls: string[] = [];
          for (let i = 0; i < draft.imageDataUrls.length; i++) {
            try {
              const dataUrl = draft.imageDataUrls[i];
              const response = await fetch(dataUrl);
              const blob = await response.blob();
              const file = new File([blob], `image-${i}.jpg`, { type: blob.type });
              files.push(file);
              previewUrls.push(URL.createObjectURL(file));
            } catch (e) {
              console.error('Failed to restore image', i, e);
            }
          }
          setSelectedFiles(files);
          setPreviews(previewUrls);
        }
        if (localStorage.getItem(PENDING_SUBMIT_KEY) === '1') {
          setInfo('Saved draft found. Sign in to submit it automatically.');
        }
      } catch {
        localStorage.removeItem(DRAFT_KEY);
      }
    })();
  }, []);

  useEffect(() => {
    return () => { previewsRef.current.forEach((url) => URL.revokeObjectURL(url)); };
  }, []);

  useEffect(() => {
    return () => { if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      if (query.length < 3) { setSuggestions([]); setSuggestionsLoading(false); return; }
      setSuggestionsLoading(true);
      fetch(`/.netlify/functions/geocode?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then((res) => { if (!res.ok) throw new Error('Failed'); return res.json(); })
        .then((data: Suggestion[]) => setSuggestions(data))
        .catch(() => {})
        .finally(() => setSuggestionsLoading(false));
    }, 250);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [query]);

  const wordCount = formData.description.trim() === '' ? 0 : formData.description.trim().split(/\s+/).length;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === 'description') {
      const words = value.trim() === '' ? [] : value.trim().split(/\s+/);
      if (words.length > 200) return;
    }
    let next = { ...formData, [name]: value };
    if (name === 'startDate' && value && !next.endDate) next = { ...next, endDate: value };
    setFormData(next);
    saveDraft(next, selectedCoords, selectedFiles);
  };

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const submitEvent = async (fd: FormDataState, coords: { lat: number; lng: number } | null, filesToUpload: File[] = []) => {
    if (fd.endDate && fd.startDate && fd.endDate < fd.startDate) {
      throw new Error('End date cannot be before start date.');
    }

    let lat = coords?.lat;
    let lng = coords?.lng;

    if (lat == null || lng == null) {
      const geocodeRes = await fetch(`/.netlify/functions/geocode?q=${encodeURIComponent(fd.address)}`);
      if (!geocodeRes.ok) throw new Error('Failed to geocode address.');
      const geocodeData = await geocodeRes.json();
      if (!geocodeData || geocodeData.length === 0) throw new Error('Could not find that address. Please be more specific.');
      lat = parseFloat(geocodeData[0].lat);
      lng = parseFloat(geocodeData[0].lon);
    }

    const token = await getToken();
    if (!token) throw new Error('Please log in to submit your event.');

    const eventId = crypto.randomUUID();
    const imageUrls: string[] = [];

    if (filesToUpload.length > 0) {
      setUploading(true);
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (currentUser) {
        for (let i = 0; i < filesToUpload.length; i++) {
          try {
            const blob = await resizeImage(filesToUpload[i]);
            const path = `${currentUser.id}/events/${eventId}/${i}.jpg`;
            const { error: uploadErr } = await supabase.storage
              .from('sale-images')
              .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
            if (!uploadErr) {
              const { data: { publicUrl } } = supabase.storage.from('sale-images').getPublicUrl(path);
              imageUrls.push(publicUrl);
            }
          } catch (e) {
            console.error('Failed to upload image', i, e);
          }
        }
      }
      setUploading(false);
    }

    const makeRequest = async (jwt: string) =>
      fetch('/.netlify/functions/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({ id: eventId, ...fd, lat, lng, endDate: fd.endDate || fd.startDate, images: imageUrls }),
      });

    let res = await makeRequest(token);
    if (res.status === 401) {
      const refreshed = await getToken(true);
      if (refreshed) res = await makeRequest(refreshed);
    }
    if (res.status === 401) throw new Error('Session expired or invalid. Please log out and log in again.');
    if (!res.ok) {
      const body = await res.text();
      throw new Error(body || 'Failed to post event.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    saveDraft(formData, selectedCoords, selectedFiles);

    if (formData.endDate && formData.startDate && formData.endDate < formData.startDate) {
      setError('End date cannot be before start date.');
      return;
    }

    if (!authReady) { setError('Login is still loading. Try again in a moment.'); return; }

    if (!user) {
      localStorage.setItem(PENDING_SUBMIT_KEY, '1');
      await saveDraft(formData, selectedCoords, selectedFiles);
      const opened = login();
      if (!opened) { setError(authError || 'Login is not available right now.'); return; }
      setInfo('We saved your submission. Finish login and it will post automatically.');
      return;
    }

    setLoading(true);
    try {
      await submitEvent(formData, selectedCoords, selectedFiles);
      clearDraft();
      setSubmitted(true);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user || !authReady || autoSubmitStartedRef.current) return;
    if (localStorage.getItem(PENDING_SUBMIT_KEY) !== '1') return;
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) { clearDraft(); return; }
    (async () => {
      try {
        const draft = JSON.parse(raw) as DraftSubmission;
        autoSubmitStartedRef.current = true;
        setInfo('Logged in. Submitting your saved event now...');
        setLoading(true);
        setError('');

        const filesToUpload: File[] = [];
        if (draft.imageDataUrls && draft.imageDataUrls.length > 0) {
          for (let i = 0; i < draft.imageDataUrls.length; i++) {
            try {
              const dataUrl = draft.imageDataUrls[i];
              const response = await fetch(dataUrl);
              const blob = await response.blob();
              const file = new File([blob], `image-${i}.jpg`, { type: blob.type });
              filesToUpload.push(file);
            } catch (e) {
              console.error('Failed to restore image for upload', i, e);
            }
          }
        }

        submitEvent(draft.formData, draft.selectedCoords, filesToUpload)
          .then(() => { clearDraft(); setSubmitted(true); })
          .catch((err: any) => {
            autoSubmitStartedRef.current = false;
            setError(err.message || 'Failed to submit your saved event.');
            setInfo('Your event is still saved. You can try submitting again.');
          })
          .finally(() => setLoading(false));
      } catch {
        autoSubmitStartedRef.current = false;
        clearDraft();
      }
    })();
  }, [user, authReady]);

  useEffect(() => {
    if (!submitted) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') navigate('/events'); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [submitted, navigate]);

  return (
    <div className="flex-1 bg-zinc-50 py-12">
      {submitted && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" role="dialog" aria-modal="true" aria-labelledby="event-submitted-title">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-9 h-9 text-green-600" />
            </div>
            <h2 id="event-submitted-title" className="text-2xl font-bold text-zinc-900 mb-3">Congratulations!</h2>
            <p className="text-zinc-600 mb-6">Your event has been submitted and will be listed soon!</p>
            <Link to="/events" className="inline-block bg-zinc-900 text-white px-6 py-2.5 rounded-md text-sm font-medium hover:bg-zinc-800 transition-colors">
              View Events
            </Link>
          </div>
        </div>
      )}

      <div className="max-w-2xl mx-auto px-4">
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-200 overflow-hidden">
          <div className="p-8 border-b border-zinc-100">
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900 mb-2">Post an Event</h1>
            <div className="mt-4 space-y-1 text-sm text-zinc-600">
              <p>Fill in all the details so people can find and attend your event.</p>
              <ul className="list-disc list-inside space-y-0.5 text-zinc-500 ml-1">
                <li>Choose the right category to reach the right audience.</li>
                <li>Be specific about time and location.</li>
                <li>Add a website or ticket link if available.</li>
                <li>Your listing will be reviewed before going live.</li>
              </ul>
            </div>
            {!user && (
              <div className="mt-4 inline-flex items-center gap-2 text-sm text-zinc-700 bg-zinc-100 px-3 py-2 rounded-md">
                {authError ? (
                  <span className="text-red-600">{authError}</span>
                ) : (
                  <>
                    Please log in to post.{' '}
                    <button
                      type="button"
                      disabled={!authReady || !authEnabled}
                      onClick={() => { const opened = login(); if (!opened) setError(authError || 'Login is not available right now.'); }}
                      className="font-semibold text-zinc-900 inline-flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Open login <ArrowRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">{error}</div>
            )}
            {info && (
              <div className="bg-blue-50 border border-blue-200 text-blue-800 px-4 py-3 rounded-md text-sm">{info}</div>
            )}

            <div className="space-y-4">
              {/* Title */}
              <div>
                <label htmlFor="title" className="block text-sm font-medium text-zinc-700 mb-1">Event Title</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Type className="h-5 w-5 text-zinc-400" />
                  </div>
                  <input
                    type="text" name="title" id="title" required
                    value={formData.title} onChange={handleChange}
                    className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    placeholder="e.g., Downtown Farmers Market"
                  />
                </div>
              </div>

              {/* Category */}
              <div>
                <label htmlFor="category" className="block text-sm font-medium text-zinc-700 mb-1">Category</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Tag className="h-5 w-5 text-zinc-400" />
                  </div>
                  <select
                    name="category" id="category"
                    value={formData.category} onChange={handleChange}
                    className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm appearance-none bg-white"
                  >
                    <option value="">Select a category</option>
                    {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label htmlFor="description" className="block text-sm font-medium text-zinc-700 mb-1">Description</label>
                <div className="relative">
                  <div className="absolute top-3 left-3 pointer-events-none">
                    <AlignLeft className="h-5 w-5 text-zinc-400" />
                  </div>
                  <textarea
                    name="description" id="description" required rows={4}
                    value={formData.description} onChange={handleChange}
                    className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    placeholder="Describe your event — what's happening, who it's for, what to expect..."
                  />
                </div>
                <p className={`text-xs mt-1 text-right ${wordCount >= 200 ? 'text-red-500 font-medium' : 'text-zinc-400'}`}>
                  {wordCount}/200 words
                </p>
              </div>

              {/* Photos */}
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">
                  Photos <span className="text-zinc-400 font-normal">(optional, up to 4)</span>
                </label>
                <input
                  ref={fileInputRef} type="file" accept="image/*" multiple className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    setSelectedFiles((prev) => {
                      const remaining = 4 - prev.length;
                      if (remaining <= 0) return prev;
                      const nextAdd = files.slice(0, remaining);
                      const nextFiles = [...prev, ...nextAdd as File[]];
                      setPreviews((p) => [...p, ...nextAdd.map((f) => URL.createObjectURL(f as File))]);
                      saveDraft(formData, selectedCoords, nextFiles);
                      return nextFiles;
                    });
                    e.target.value = '';
                  }}
                />
                <div className="flex flex-wrap gap-2">
                  {previews.map((src, i) => (
                    <div key={i} className="relative w-24 h-24 rounded-lg overflow-hidden border border-zinc-200 flex-shrink-0">
                      <img src={src} alt={`Preview ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          const nextFiles = selectedFiles.filter((_, j) => j !== i);
                          const nextPreviews = previews.filter((_, j) => j !== i);
                          URL.revokeObjectURL(previews[i]);
                          setSelectedFiles(nextFiles);
                          setPreviews(nextPreviews);
                          saveDraft(formData, selectedCoords, nextFiles);
                        }}
                        className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 hover:bg-black/80"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {selectedFiles.length < 4 && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-24 h-24 rounded-lg border-2 border-dashed border-zinc-300 hover:border-zinc-400 flex flex-col items-center justify-center gap-1 text-zinc-400 hover:text-zinc-500 transition-colors flex-shrink-0"
                    >
                      <ImagePlus className="w-6 h-6" />
                      <span className="text-xs">Add photo</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Address */}
              <div>
                <label htmlFor="address" className="block text-sm font-medium text-zinc-700 mb-1">Venue / Address</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <MapPin className="h-5 w-5 text-zinc-400" />
                  </div>
                  <input
                    type="text" name="address" id="address" required
                    value={formData.address}
                    onChange={(e) => {
                      handleChange(e);
                      setQuery(e.target.value);
                      setSelectedCoords(null);
                    }}
                    onFocus={() => setAddressFocused(true)}
                    onBlur={() => setTimeout(() => setAddressFocused(false), 200)}
                    className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    placeholder="123 Main St, Anytown, CA 12345"
                  />
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  {selectedCoords ? '✓ Address mapped successfully.' : 'Please provide a complete address so we can map it accurately.'}
                </p>
                {suggestionsLoading && query.length >= 3 && suggestions.length === 0 && (
                  <div className="mt-2 border border-zinc-200 rounded-lg bg-white shadow-sm px-3 py-2 text-sm text-zinc-400">Searching...</div>
                )}
                {suggestions.length > 0 && (
                  <div className="mt-2 border border-zinc-200 rounded-lg bg-white shadow-sm divide-y divide-zinc-100">
                    {suggestions.map((s) => (
                      <button
                        key={s.label} type="button"
                        className="w-full text-left px-3 py-2 text-sm hover:bg-zinc-50"
                        onClick={() => {
                          const next = { ...formData, address: s.label };
                          setFormData(next);
                          setQuery(s.label);
                          setSelectedCoords({ lat: parseFloat(s.lat), lng: parseFloat(s.lon) });
                          setSuggestions([]);
                          saveDraft(next, { lat: parseFloat(s.lat), lng: parseFloat(s.lon) }, selectedFiles);
                        }}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="startDate" className="block text-sm font-medium text-zinc-700 mb-1">Start Date</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Calendar className="h-5 w-5 text-zinc-400" />
                    </div>
                    <input
                      type="date" name="startDate" id="startDate" required
                      min={todayStr} value={formData.startDate} onChange={handleChange}
                      className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="endDate" className="block text-sm font-medium text-zinc-700 mb-1">End Date <span className="text-zinc-400 font-normal">(optional)</span></label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Calendar className="h-5 w-5 text-zinc-400" />
                    </div>
                    <input
                      type="date" name="endDate" id="endDate"
                      min={formData.startDate || todayStr} value={formData.endDate} onChange={handleChange}
                      className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Times */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="startTime" className="block text-sm font-medium text-zinc-700 mb-1">Start Time <span className="text-zinc-400 font-normal">(optional)</span></label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Clock className="h-5 w-5 text-zinc-400" />
                    </div>
                    <select
                      name="startTime" id="startTime" value={formData.startTime} onChange={handleChange}
                      className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm appearance-none bg-white"
                    >
                      <option value="">Select time</option>
                      {TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="endTime" className="block text-sm font-medium text-zinc-700 mb-1">End Time <span className="text-zinc-400 font-normal">(optional)</span></label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Clock className="h-5 w-5 text-zinc-400" />
                    </div>
                    <select
                      name="endTime" id="endTime" value={formData.endTime} onChange={handleChange}
                      className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm appearance-none bg-white"
                    >
                      <option value="">Select time</option>
                      {TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {/* Website URL */}
              <div>
                <label htmlFor="websiteUrl" className="block text-sm font-medium text-zinc-700 mb-1">
                  Website / Ticket URL <span className="text-zinc-400 font-normal">(optional)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Globe className="h-5 w-5 text-zinc-400" />
                  </div>
                  <input
                    type="url" name="websiteUrl" id="websiteUrl"
                    value={formData.websiteUrl} onChange={handleChange}
                    className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    placeholder="https://example.com/tickets"
                  />
                </div>
              </div>

              {/* Cost */}
              <div>
                <label htmlFor="cost" className="block text-sm font-medium text-zinc-700 mb-1">
                  Cost <span className="text-zinc-400 font-normal">(optional)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <DollarSign className="h-5 w-5 text-zinc-400" />
                  </div>
                  <input
                    type="text" name="cost" id="cost"
                    value={formData.cost} onChange={handleChange}
                    className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    placeholder="Free, $10, $5–$15..."
                  />
                </div>
              </div>
            </div>

            <div className="pt-2">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox" required checked={authorized} onChange={(e) => setAuthorized(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 flex-shrink-0"
                />
                <span className="text-sm text-zinc-600">
                  I confirm the information above is accurate and I am authorized to post this event.
                </span>
              </label>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading || uploading || !authorized}
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-zinc-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {uploading ? (
                  <><Loader2 className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" />Uploading photos...</>
                ) : loading ? (
                  <><Loader2 className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" />Posting...</>
                ) : 'Post Event'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
