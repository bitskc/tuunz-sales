import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Calendar, Clock, AlignLeft, Type, Loader2, ArrowRight } from 'lucide-react';
import { useIdentity } from '../identity';

interface Suggestion {
  label: string;
  lat: string;
  lon: string;
}

export default function PostPage() {
  const navigate = useNavigate();
  const { user, login, getToken } = useIdentity();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [query, setQuery] = useState('');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    address: '',
    startDate: '',
    endDate: '',
    startTime: '',
    endTime: '',
  });

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      if (query.length < 3) {
        setSuggestions([]);
        return;
      }
      fetch(`/.netlify/functions/geocode?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error('Failed to load suggestions');
          return res.json();
        })
        .then((data: Suggestion[]) => setSuggestions(data))
        .catch(() => {});
    }, 250);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      login();
      return;
    }

    setLoading(true);
    setError('');

    try {
      let lat = selectedCoords?.lat;
      let lng = selectedCoords?.lng;

      if (lat == null || lng == null) {
        const geocodeRes = await fetch(
          `/.netlify/functions/geocode?q=${encodeURIComponent(formData.address)}`
        );
        if (!geocodeRes.ok) throw new Error('Failed to geocode address.');
        const geocodeData = await geocodeRes.json();

        if (!geocodeData || geocodeData.length === 0) {
          throw new Error('Could not find that address. Please be more specific.');
        }

        lat = parseFloat(geocodeData[0].lat);
        lng = parseFloat(geocodeData[0].lon);
      }

      // Submit the sale
      const token = await getToken();

      const res = await fetch('/.netlify/functions/sales', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          ...formData,
          lat,
          lng,
          endDate: formData.endDate || formData.startDate,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to post garage sale.');
      }

      navigate('/list');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 bg-zinc-50 py-12">
      <div className="max-w-2xl mx-auto px-4">
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-200 overflow-hidden">
          <div className="p-8 border-b border-zinc-100">
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900 mb-2">
              Post a Garage Sale
            </h1>
            <p className="text-zinc-500">
              Fill out the details below to add your garage sale to the map.
            </p>
            {!user && (
              <div className="mt-4 inline-flex items-center gap-2 text-sm text-zinc-700 bg-zinc-100 px-3 py-2 rounded-md">
                Please log in to post.{' '}
                <button type="button" onClick={login} className="font-semibold text-zinc-900 inline-flex items-center gap-1">
                  Open login <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="title" className="block text-sm font-medium text-zinc-700 mb-1">
                  Sale Title
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Type className="h-5 w-5 text-zinc-400" />
                  </div>
                  <input
                    type="text"
                    name="title"
                    id="title"
                    required
                    value={formData.title}
                    onChange={handleChange}
                    className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    placeholder="e.g., Huge Multi-Family Moving Sale"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="description" className="block text-sm font-medium text-zinc-700 mb-1">
                  Description
                </label>
                <div className="relative">
                  <div className="absolute top-3 left-3 pointer-events-none">
                    <AlignLeft className="h-5 w-5 text-zinc-400" />
                  </div>
                  <textarea
                    name="description"
                    id="description"
                    required
                    rows={4}
                    value={formData.description}
                    onChange={handleChange}
                    className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    placeholder="What are you selling? Furniture, clothes, electronics..."
                  />
                </div>
              </div>

              <div>
                <label htmlFor="address" className="block text-sm font-medium text-zinc-700 mb-1">
                  Full Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <MapPin className="h-5 w-5 text-zinc-400" />
                  </div>
                  <input
                    type="text"
                    name="address"
                    id="address"
                    required
                    value={formData.address}
                    onChange={(e) => {
                      handleChange(e);
                      setQuery(e.target.value);
                      setSelectedCoords(null);
                    }}
                    className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    placeholder="123 Main St, Anytown, CA 12345"
                  />
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  Please provide a complete address so we can map it accurately.
                </p>
                {suggestions.length > 0 && (
                  <div className="mt-2 border border-zinc-200 rounded-lg bg-white shadow-sm divide-y divide-zinc-100">
                    {suggestions.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        className="w-full text-left px-3 py-2 text-sm hover:bg-zinc-50"
                        onClick={() => {
                          setFormData((prev) => ({ ...prev, address: s.label }));
                          setQuery(s.label);
                          setSelectedCoords({ lat: parseFloat(s.lat), lng: parseFloat(s.lon) });
                          setSuggestions([]);
                        }}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="startDate" className="block text-sm font-medium text-zinc-700 mb-1">
                    Start Date
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Calendar className="h-5 w-5 text-zinc-400" />
                    </div>
                    <input
                      type="date"
                      name="startDate"
                      id="startDate"
                      required
                      value={formData.startDate}
                      onChange={handleChange}
                      className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="endDate" className="block text-sm font-medium text-zinc-700 mb-1">
                    End Date (optional)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Calendar className="h-5 w-5 text-zinc-400" />
                    </div>
                    <input
                      type="date"
                      name="endDate"
                      id="endDate"
                      value={formData.endDate}
                      onChange={handleChange}
                      className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="startTime" className="block text-sm font-medium text-zinc-700 mb-1">
                    Start Time (optional)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Clock className="h-5 w-5 text-zinc-400" />
                    </div>
                    <input
                      type="time"
                      name="startTime"
                      id="startTime"
                      value={formData.startTime}
                      onChange={handleChange}
                      className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="endTime" className="block text-sm font-medium text-zinc-700 mb-1">
                    End Time (optional)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Clock className="h-5 w-5 text-zinc-400" />
                    </div>
                    <input
                      type="time"
                      name="endTime"
                      id="endTime"
                      value={formData.endTime}
                      onChange={handleChange}
                      className="pl-10 block w-full border border-zinc-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-zinc-900 focus:border-zinc-900 sm:text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-zinc-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" />
                    Posting...
                  </>
                ) : (
                  'Post Garage Sale'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
