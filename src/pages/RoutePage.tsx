import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { GarageSale } from '../types';
import { Route as RouteIcon, GripVertical, X, ExternalLink, MapPin, Share2, Check } from 'lucide-react';
import { setPageSeo } from '../utils/seo';
import { useIdentity } from '../identity';
import { useSavedSales } from '../hooks/useSavedSales';
import { shareCollection } from './CollectionPage';
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// Fix default Leaflet icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

function numberedIcon(n: number) {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:28px;height:28px;border-radius:50%;
      background:#18181b;color:white;
      display:flex;align-items:center;justify-content:center;
      font-size:13px;font-weight:700;font-family:sans-serif;
      border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.35);
    ">${n}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function MapClickHandler() {
  const map = useMapEvents({ click() { map.closePopup(); } });
  return null;
}

function FitBounds({ stops }: { stops: GarageSale[] }) {
  const map = useMap();
  useEffect(() => {
    if (stops.length === 0) return;
    const bounds = L.latLngBounds(stops.map((s) => [s.lat, s.lng]));
    map.fitBounds(bounds, { padding: [40, 40] });
  }, [stops, map]);
  return null;
}

interface SortableStopProps {
  stop: GarageSale;
  index: number;
  onRemove: () => void;
}

function SortableStop({ stop, index, onRemove }: SortableStopProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stop.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 bg-white border border-zinc-200 rounded-lg p-3 group"
    >
      <button
        type="button"
        className="text-zinc-400 hover:text-zinc-600 cursor-grab active:cursor-grabbing touch-none flex-shrink-0"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="w-5 h-5" />
      </button>
      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-zinc-900 text-white text-xs font-bold flex items-center justify-center">
        {index + 1}
      </span>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm text-zinc-900 truncate">{stop.title}</p>
        <p className="text-xs text-zinc-500 truncate flex items-center gap-1">
          <MapPin className="w-3 h-3 flex-shrink-0" />
          {stop.address}
        </p>
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="flex-shrink-0 text-zinc-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
        title="Remove from route"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export default function RoutePage() {
  const { user, login } = useIdentity();
  const { savedIds } = useSavedSales();
  const [allSales, setAllSales] = useState<GarageSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [stops, setStops] = useState<GarageSale[]>([]);
  const [stopsInitialized, setStopsInitialized] = useState(false);
  const [copied, setCopied] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    setPageSeo('Plan Route', 'Drag and drop your saved garage sales to plan a route.', '/route');
  }, []);

  useEffect(() => {
    if (!user) return;
    fetch('/.netlify/functions/sales')
      .then((r) => r.json())
      .then((data: GarageSale[]) => {
        setAllSales(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to fetch sales', err);
        setFetchError('Failed to load sales. Please try again.');
        setLoading(false);
      });
  }, [user]);

  const savedSales = useMemo(
    () => allSales.filter((s) => savedIds.has(s.id)),
    [allSales, savedIds]
  );

  // Initialize stops from saved sales once loaded
  useEffect(() => {
    if (!stopsInitialized && savedSales.length > 0) {
      setStops(savedSales);
      setStopsInitialized(true);
    }
  }, [savedSales, stopsInitialized]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setStops((items) =>
        arrayMove(
          items,
          items.findIndex((i) => i.id === active.id),
          items.findIndex((i) => i.id === over.id)
        )
      );
    }
  };

  const handleRemove = (id: string) => {
    setStops((prev) => prev.filter((s) => s.id !== id));
  };

  const googleMapsUrl = useMemo(() => {
    if (stops.length === 0) return '';
    if (stops.length === 1) {
      return `https://www.google.com/maps/dir/?api=1&destination=${stops[0].lat},${stops[0].lng}`;
    }
    const destination = stops[stops.length - 1];
    const waypoints = stops
      .slice(0, -1)
      .map((s) => `${s.lat},${s.lng}`)
      .join('|');
    return `https://www.google.com/maps/dir/?api=1&waypoints=${encodeURIComponent(waypoints)}&destination=${destination.lat},${destination.lng}`;
  }, [stops]);

  const polylinePositions = stops.map((s): [number, number] => [s.lat, s.lng]);
  const defaultCenter: [number, number] = [39.8283, -98.5795];

  if (!user) {
    return (
      <div className="flex-1 bg-zinc-50 py-8">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center py-16">
            <RouteIcon className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-zinc-900 mb-2">Sign in to plan a route</h2>
            <p className="text-zinc-500 mb-6">Save sales you want to visit, then drag them into your preferred order here.</p>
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

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-900"></div>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="flex-1 bg-zinc-50 py-8">
        <div className="max-w-5xl mx-auto px-4 text-center py-16">
          <p className="text-red-600 text-sm mb-3">{fetchError}</p>
          <button onClick={() => window.location.reload()} className="text-sm text-zinc-600 underline">Try Again</button>
        </div>
      </div>
    );
  }

  if (savedSales.length === 0) {
    return (
      <div className="flex-1 bg-zinc-50 py-8">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center py-16">
            <RouteIcon className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-zinc-900 mb-2">No saved sales yet</h2>
            <p className="text-zinc-500 mb-6">Save some garage sales using the heart icon, then come back here to plan your route.</p>
            <a
              href="/cards"
              className="bg-zinc-900 text-white px-6 py-2 rounded-md text-sm font-medium hover:bg-zinc-800 transition-colors inline-block"
            >
              Browse Sales
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0">

      {/* Left panel — sortable list */}
      <div className="w-full lg:w-80 xl:w-96 flex-shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-zinc-200 flex flex-col">
        <div className="p-4 border-b border-zinc-100">
          <h1 className="text-xl font-bold text-zinc-900">Plan Your Route</h1>
          <p className="text-sm text-zinc-500 mt-1">Drag to reorder your stops.</p>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {stops.length === 0 ? (
            <p className="text-sm text-zinc-400 text-center py-8">All stops removed. Refresh to start over.</p>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={stops.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2">
                  {stops.map((stop, i) => (
                    <SortableStop
                      key={stop.id}
                      stop={stop}
                      index={i}
                      onRemove={() => handleRemove(stop.id)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>

        {stops.length > 0 && (
          <div className="p-4 border-t border-zinc-100">
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full bg-zinc-900 text-white py-2.5 px-4 rounded-lg text-sm font-medium hover:bg-zinc-800 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Open Route in Google Maps
            </a>
            <button
              type="button"
              onClick={async () => {
                await shareCollection(stops.map((s) => s.id), stops.length);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="flex items-center justify-center gap-2 w-full bg-white text-zinc-700 border border-zinc-300 py-2.5 px-4 rounded-lg text-sm font-medium hover:bg-zinc-50 transition-colors mt-2"
            >
              {copied ? <Check className="w-4 h-4 text-green-600" /> : <Share2 className="w-4 h-4" />}
              {copied ? 'Link Copied!' : 'Share Route'}
            </button>
            <p className="text-xs text-zinc-400 text-center mt-2">
              {stops.length} stop{stops.length !== 1 ? 's' : ''}
            </p>
          </div>
        )}
      </div>

      {/* Right panel — map */}
      <div className="flex-1 relative min-h-[50vh] lg:min-h-0">
        <MapContainer
          center={defaultCenter}
          zoom={4}
          scrollWheelZoom={true}
          style={{ position: 'absolute', inset: 0 }}
          className="z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler />
          {stops.length > 0 && <FitBounds stops={stops} />}
          {polylinePositions.length > 1 && (
            <Polyline
              positions={polylinePositions}
              pathOptions={{ color: '#18181b', weight: 3, dashArray: '6 6', opacity: 0.8 }}
            />
          )}
          {stops.map((stop, i) => (
            <Marker key={stop.id} position={[stop.lat, stop.lng]} icon={numberedIcon(i + 1)} />
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
