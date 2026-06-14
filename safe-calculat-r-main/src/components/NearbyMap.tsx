import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { searchNearby, type NearbyPlace } from "@/lib/nearby.functions";

declare global {
  interface Window {
    google?: any;
    __initCalcShieldMap?: () => void;
  }
}

const BROWSER_KEY = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY;
const TRACKING_ID = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID;

let mapsLoadingPromise: Promise<void> | null = null;
function loadMaps(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.google?.maps) return Promise.resolve();
  if (mapsLoadingPromise) return mapsLoadingPromise;
  mapsLoadingPromise = new Promise((resolve, reject) => {
    window.__initCalcShieldMap = () => resolve();
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${BROWSER_KEY}&loading=async&callback=__initCalcShieldMap&channel=${TRACKING_ID}`;
    s.async = true;
    s.onerror = () => reject(new Error("Failed to load Google Maps"));
    document.head.appendChild(s);
  });
  return mapsLoadingPromise;
}

export function NearbyMap({
  type,
  onBack,
}: {
  type: "hospital" | "police";
  onBack: () => void;
}) {
  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetchNearby = useServerFn(searchNearby);

  const title = type === "hospital" ? "Nearby Hospitals" : "Nearby Police Stations";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        // 1. location
        const loc = await new Promise<{ lat: number; lng: number }>((resolve, reject) => {
          if (!navigator.geolocation) return reject(new Error("Geolocation unavailable"));
          navigator.geolocation.getCurrentPosition(
            (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
            (e) => reject(new Error(e.message)),
            { enableHighAccuracy: true, timeout: 10000 },
          );
        });
        if (cancelled) return;
        setCoords(loc);

        // 2. maps + places in parallel
        const [, data] = await Promise.all([
          loadMaps(),
          fetchNearby({ data: { lat: loc.lat, lng: loc.lng, type } }),
        ]);
        if (cancelled) return;

        setPlaces(data.places);

        // 3. render map
        if (mapDivRef.current && window.google) {
          const map = new window.google.maps.Map(mapDivRef.current, {
            center: loc,
            zoom: 14,
            disableDefaultUI: true,
            zoomControl: true,
            styles: [
              { elementType: "geometry", stylers: [{ color: "#1a1a1a" }] },
              { elementType: "labels.text.stroke", stylers: [{ color: "#1a1a1a" }] },
              { elementType: "labels.text.fill", stylers: [{ color: "#9ca3af" }] },
              { featureType: "road", elementType: "geometry", stylers: [{ color: "#2d2d2d" }] },
              { featureType: "water", elementType: "geometry", stylers: [{ color: "#0f172a" }] },
              { featureType: "poi", stylers: [{ visibility: "off" }] },
            ],
          });
          mapRef.current = map;

          // user marker
          new window.google.maps.Marker({
            position: loc,
            map,
            title: "You",
            icon: {
              path: window.google.maps.SymbolPath.CIRCLE,
              scale: 9,
              fillColor: "#3b82f6",
              fillOpacity: 1,
              strokeColor: "#fff",
              strokeWeight: 2,
            },
          });

          // place markers
          markersRef.current = data.places.map((p, idx) => {
            const m = new window.google.maps.Marker({
              position: { lat: p.lat, lng: p.lng },
              map,
              label: {
                text: String(idx + 1),
                color: "#fff",
                fontWeight: "bold",
                fontSize: "12px",
              },
              title: p.name,
            });
            return m;
          });
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [type, fetchNearby]);

  const focus = (p: NearbyPlace) => {
    if (mapRef.current && window.google) {
      mapRef.current.panTo({ lat: p.lat, lng: p.lng });
      mapRef.current.setZoom(16);
    }
  };

  const directions = (p: NearbyPlace) => {
    const origin = coords ? `${coords.lat},${coords.lng}` : "";
    window.open(
      `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${p.lat},${p.lng}`,
      "_blank",
    );
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <button onClick={onBack} className="text-[#ff9f0a]">‹ Back</button>
        <h2 className="font-medium">{title}</h2>
        <span className="w-12" />
      </div>

      <div className="relative h-[42vh] bg-zinc-900">
        <div ref={mapDivRef} className="absolute inset-0" />
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-white/60 text-sm">
            Locating you & loading map…
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center text-red-400 text-sm px-6 text-center">
            {error}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {!loading && places.length === 0 && !error && (
          <div className="p-6 text-center text-white/40 text-sm">No places found nearby</div>
        )}
        <div className="divide-y divide-white/10">
          {places.map((p, idx) => (
            <div key={p.id} className="px-5 py-3 flex gap-3 items-start">
              <div className="h-7 w-7 rounded-full bg-red-600 text-white text-sm font-bold flex items-center justify-center flex-shrink-0">
                {idx + 1}
              </div>
              <div className="flex-1 min-w-0">
                <button
                  onClick={() => focus(p)}
                  className="text-left text-white font-medium truncate w-full"
                >
                  {p.name}
                </button>
                <div className="text-xs text-white/50 truncate">{p.address}</div>
                {p.rating && (
                  <div className="text-xs text-yellow-400 mt-0.5">★ {p.rating.toFixed(1)}</div>
                )}
              </div>
              <div className="flex flex-col gap-1">
                {p.phone && (
                  <a
                    href={`tel:${p.phone}`}
                    className="text-xs bg-green-600/80 px-3 py-1 rounded-full text-white"
                  >
                    Call
                  </a>
                )}
                <button
                  onClick={() => directions(p)}
                  className="text-xs bg-white/10 px-3 py-1 rounded-full text-white/80"
                >
                  Route
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
