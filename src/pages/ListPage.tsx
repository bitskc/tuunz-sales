import { useEffect, useState } from 'react';
import { GarageSale } from '../types';
import { MapPin, Calendar, Clock, Navigation } from 'lucide-react';
import { format, parseISO } from 'date-fns';

export default function ListPage() {
  const [sales, setSales] = useState<GarageSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetch('/api/sales')
      .then((res) => res.json())
      .then((data) => {
        setSales(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to fetch sales', err);
        setLoading(false);
      });
  }, []);

  const filteredSales = sales.filter(
    (sale) =>
      sale.title.toLowerCase().includes(search.toLowerCase()) ||
      sale.description.toLowerCase().includes(search.toLowerCase()) ||
      sale.address.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex-1 bg-zinc-50 py-8">
      <div className="max-w-5xl mx-auto px-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            Upcoming Garage Sales
          </h1>
          <div className="relative">
            <input
              type="text"
              placeholder="Search sales..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full sm:w-64 pl-4 pr-10 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
            />
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
              <svg
                className="h-4 w-4 text-zinc-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-900"></div>
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-zinc-200">
            <p className="text-zinc-500">No garage sales found matching your search.</p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredSales.map((sale) => (
              <div
                key={sale.id}
                className="bg-white rounded-xl border border-zinc-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col"
              >
                <div className="p-6 flex-1">
                  <h3 className="font-bold text-xl mb-2 line-clamp-2 text-zinc-900">
                    {sale.title}
                  </h3>
                  <p className="text-zinc-600 text-sm mb-4 line-clamp-3">
                    {sale.description}
                  </p>
                  <div className="space-y-2 mb-4">
                    <div className="flex items-start gap-2 text-sm text-zinc-500">
                      <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <span className="line-clamp-2">{sale.address}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-zinc-500">
                      <Calendar className="w-4 h-4 flex-shrink-0" />
                      <span>
                        {sale.date
                          ? format(parseISO(sale.date), 'EEEE, MMMM do, yyyy')
                          : 'Date not specified'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-zinc-500">
                      <Clock className="w-4 h-4 flex-shrink-0" />
                      <span>{sale.time}</span>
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
    </div>
  );
}
