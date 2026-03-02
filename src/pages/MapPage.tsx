import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { GarageSale } from '../types';
import { MapPin, Navigation } from 'lucide-react';
import L from 'leaflet';

// Fix for default marker icons in react-leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

export default function MapPage() {
  const [sales, setSales] = useState<GarageSale[]>([]);
  const [loading, setLoading] = useState(true);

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

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-900"></div>
      </div>
    );
  }

  // Default center (US)
  const center: [number, number] = [39.8283, -98.5795];
  const zoom = 4;

  return (
    <div className="flex-1 relative">
      <MapContainer
        center={sales.length > 0 ? [sales[0].lat, sales[0].lng] : center}
        zoom={sales.length > 0 ? 12 : zoom}
        scrollWheelZoom={true}
        className="w-full h-[calc(100vh-64px)] z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {sales.map((sale) => (
          <Marker key={sale.id} position={[sale.lat, sale.lng]}>
            <Popup className="custom-popup">
              <div className="p-1">
                <h3 className="font-bold text-lg mb-1">{sale.title}</h3>
                <p className="text-sm text-zinc-600 mb-2">{sale.description}</p>
                <div className="flex items-start gap-2 text-sm text-zinc-500 mb-1">
                  <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{sale.address}</span>
                </div>
                <div className="text-sm font-medium text-zinc-800 mb-3">
                  {sale.date} &bull; {sale.time}
                </div>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${sale.lat},${sale.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full bg-zinc-900 text-white py-2 px-4 rounded-md text-sm font-medium hover:bg-zinc-800 transition-colors"
                >
                  <Navigation className="w-4 h-4" />
                  Get Directions
                </a>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
