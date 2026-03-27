import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search as SearchIcon, MapPin, Globe, Image as ImageIcon, ArrowRight, Loader2 } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import axios from 'axios';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type } from "@google/genai";

// Fix Leaflet marker icon issue
let DefaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

function ChangeView({ center, zoom }: { center: [number, number], zoom: number }) {
  const map = useMap();
  map.setView(center, zoom);
  return null;
}

interface Place {
  display_name: string;
  lat: string;
  lon: string;
  address: {
    country?: string;
    city?: string;
    town?: string;
    village?: string;
  };
}

export default function Search() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [imgLoading, setImgLoading] = useState(false);
  const navigate = useNavigate();

  const searchPlaces = async (e: any) => {
    e.preventDefault();
    if (!query) return;
    setLoading(true);
    try {
      const res = await axios.get(`https://nominatim.openstreetmap.org/search?format=json&q=${query}&addressdetails=1&limit=5`);
      setResults(res.data);
      if (res.data.length > 0) {
        handleSelectPlace(res.data[0]);
      }
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPlace = async (place: Place) => {
    setSelectedPlace(place);
    setImgLoading(true);
    setImages([]);
    try {
      const lat = parseFloat(place.lat);
      const lon = parseFloat(place.lon);
      const searchTerm = place.address.city || place.address.town || place.address.village || place.display_name.split(',')[0];
      const country = place.address.country || '';
      
      // 1. Use Gemini to get top 10 tourist sites
      let attractions: string[] = [];
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: `List the top 10 most famous tourist attractions or landmarks in ${searchTerm}, ${country}. Provide only the names in a JSON array of strings.`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          }
        });
        attractions = JSON.parse(response.text);
      } catch (aiErr) {
        console.warn('Gemini attractions fetch failed:', aiErr);
        attractions = [searchTerm]; // Fallback to just the city name
      }

      // 2. Fetch images for these attractions + Nearby images using geosearch
      const attractionImagePromises = attractions.slice(0, 7).map(async (attr) => {
        try {
          const wikiRes = await axios.get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=images&titles=${encodeURIComponent(attr)}&gimlimit=1&prop=imageinfo&iiprop=url`);
          if (wikiRes.data.query && wikiRes.data.query.pages) {
            const url = (Object.values(wikiRes.data.query.pages)[0] as any)?.imageinfo?.[0]?.url;
            if (url && (url.endsWith('.jpg') || url.endsWith('.png') || url.endsWith('.jpeg'))) {
              return url;
            }
          }
          return `https://loremflickr.com/800/600/${encodeURIComponent(attr)},landmark/all`;
        } catch (err) {
          return null;
        }
      });

      // 3. Geographic proximity search (within 10km)
      const geoSearchPromise = (async () => {
        try {
          const wikiGeoRes = await axios.get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&list=geosearch&gsradius=10000&gscoord=${lat}|${lon}&gsnamespace=6&gslimit=10`);
          if (wikiGeoRes.data.query && wikiGeoRes.data.query.geosearch) {
            const fileTitles = wikiGeoRes.data.query.geosearch.map((item: any) => item.title).join('|');
            if (fileTitles) {
              const geoImagesRes = await axios.get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&titles=${encodeURIComponent(fileTitles)}&prop=imageinfo&iiprop=url`);
              if (geoImagesRes.data.query && geoImagesRes.data.query.pages) {
                return Object.values(geoImagesRes.data.query.pages)
                  .map((p: any) => p.imageinfo?.[0]?.url)
                  .filter(url => url && (url.endsWith('.jpg') || url.endsWith('.png') || url.endsWith('.jpeg')));
              }
            }
          }
          return [];
        } catch (err) {
          return [];
        }
      })();

      const [attrImages, geoImages] = await Promise.all([
        Promise.all(attractionImagePromises),
        geoSearchPromise
      ]);

      // Combine and filter nulls, prioritizing specific attractions then nearby images
      const combined = [...attrImages.filter(Boolean), ...geoImages];
      const uniqueImages = Array.from(new Set(combined)).slice(0, 10);
      
      setImages(uniqueImages);
      
      // Final fallback if still empty
      if (uniqueImages.length === 0) {
        setImages([`https://loremflickr.com/800/600/${encodeURIComponent(searchTerm)},travel/all`]);
      }
      
    } catch (err) {
      console.error('Image fetch error:', err);
      setImages([`https://loremflickr.com/800/600/${encodeURIComponent(place.display_name)},travel/all`]);
    } finally {
      setImgLoading(false);
    }
  };

  const handleStartPlanning = () => {
    if (selectedPlace) {
      navigate('/plan', { state: { place: selectedPlace } });
    }
  };

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-6 max-w-2xl">
        <h1 className="text-4xl font-black tracking-tight">Where to next?</h1>
        <p className="text-gray-500 font-medium">Search for any city, village, or landmark worldwide.</p>
        
        <form onSubmit={searchPlaces} className="relative group">
          <SearchIcon className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-gray-400 group-focus-within:text-indigo-600 transition-colors" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search destination (e.g. Kyoto, Amalfi Coast, Swiss Alps)"
            className="w-full bg-white border-2 border-gray-100 focus:border-indigo-600 rounded-3xl py-6 pl-16 pr-6 outline-none transition-all font-bold text-lg shadow-xl shadow-indigo-50/50"
          />
          <button
            type="submit"
            disabled={loading}
            className="absolute right-3 top-1/2 -translate-y-1/2 bg-indigo-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-indigo-700 transition-all disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Search'}
          </button>
        </form>
      </section>

      <div className="grid lg:grid-cols-2 gap-12">
        <div className="flex flex-col gap-8">
          <AnimatePresence mode="wait">
            {selectedPlace ? (
              <motion.div
                key={selectedPlace.display_name}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex flex-col gap-6"
              >
                <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-indigo-50/50 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest">Selected Destination</span>
                      <h2 className="text-3xl font-black leading-tight">{selectedPlace.display_name.split(',')[0]}</h2>
                      <p className="text-gray-500 font-medium flex items-center gap-1.5">
                        <Globe className="w-4 h-4" />
                        {selectedPlace.address.country || 'Global'}
                      </p>
                    </div>
                    <button
                      onClick={handleStartPlanning}
                      className="bg-indigo-600 text-white px-6 py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-lg shadow-indigo-200"
                    >
                      Plan Trip <ArrowRight className="w-5 h-5" />
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div className="bg-gray-50 p-4 rounded-2xl">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Latitude</span>
                      <span className="font-mono font-bold text-gray-700">{parseFloat(selectedPlace.lat).toFixed(4)}°</span>
                    </div>
                    <div className="bg-gray-50 p-4 rounded-2xl">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Longitude</span>
                      <span className="font-mono font-bold text-gray-700">{parseFloat(selectedPlace.lon).toFixed(4)}°</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  <h3 className="text-xl font-bold flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-indigo-600" />
                    Visual Gallery
                  </h3>
                  {imgLoading ? (
                    <div className="grid grid-cols-3 gap-4">
                      {[1, 2, 3].map(i => (
                        <div key={i} className="aspect-square bg-gray-100 rounded-2xl animate-pulse" />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-4">
                      {images.map((url, i) => (
                        <motion.img
                          key={i}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: i * 0.1 }}
                          src={url}
                          className="aspect-square object-cover rounded-2xl hover:scale-105 transition-transform cursor-pointer shadow-md"
                          referrerPolicy="no-referrer"
                        />
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            ) : (
              <div className="bg-indigo-50/50 border-2 border-dashed border-indigo-100 rounded-[2.5rem] p-12 flex flex-col items-center text-center gap-4">
                <div className="bg-white p-4 rounded-2xl shadow-sm">
                  <MapPin className="w-8 h-8 text-indigo-600" />
                </div>
                <h3 className="text-xl font-bold text-indigo-900">No destination selected</h3>
                <p className="text-indigo-600/60 font-medium max-w-xs">Search for a place to see details, map, and images.</p>
              </div>
            )}
          </AnimatePresence>
        </div>

        <div className="h-[600px] rounded-[2.5rem] overflow-hidden border border-gray-100 shadow-2xl shadow-indigo-50/50 sticky top-32">
          <MapContainer
            center={[20, 0]}
            zoom={2}
            style={{ height: '100%', width: '100%' }}
            scrollWheelZoom={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {selectedPlace && (
              <>
                <ChangeView center={[parseFloat(selectedPlace.lat), parseFloat(selectedPlace.lon)]} zoom={13} />
                <Marker position={[parseFloat(selectedPlace.lat), parseFloat(selectedPlace.lon)]}>
                  <Popup>
                    <span className="font-bold">{selectedPlace.display_name.split(',')[0]}</span>
                  </Popup>
                </Marker>
              </>
            )}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}
