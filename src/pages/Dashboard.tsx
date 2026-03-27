import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { db } from '../firebase';
import { collection, query, where, getDocs, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { MapPin, Calendar, Calculator, Trash2, Plus, ArrowRight, Globe, Loader2, Plane } from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTrips = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const q = query(
        collection(db, 'trips'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc')
      );
      const querySnapshot = await getDocs(q);
      const tripsData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        startDate: doc.data().startDate?.toDate(),
        endDate: doc.data().endDate?.toDate()
      }));
      setTrips(tripsData);
    } catch (err) {
      console.error('Fetch trips error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrips();
  }, [user]);

  const handleDeleteTrip = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this trip?')) return;
    try {
      await deleteDoc(doc(db, 'trips', id));
      setTrips(trips.filter(t => t.id !== id));
    } catch (err) {
      console.error('Delete trip error:', err);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <Loader2 className="w-12 h-12 text-indigo-600 animate-spin" />
        <p className="text-gray-500 font-medium">Fetching your adventures...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-black tracking-tight">My Adventures</h1>
          <p className="text-gray-500 font-medium">Manage your planned trips and explore new destinations.</p>
        </div>
        <Link
          to="/search"
          className="bg-indigo-600 text-white px-8 py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-xl shadow-indigo-200"
        >
          <Plus className="w-5 h-5" /> New Trip
        </Link>
      </header>

      {trips.length === 0 ? (
        <section className="bg-white border-2 border-dashed border-gray-100 rounded-[3rem] p-24 flex flex-col items-center text-center gap-6">
          <div className="bg-indigo-50 p-6 rounded-3xl">
            <Plane className="w-12 h-12 text-indigo-600" />
          </div>
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-black tracking-tight">No trips planned yet</h2>
            <p className="text-gray-500 max-w-xs mx-auto">Your future adventures will appear here. Start by searching for a destination.</p>
          </div>
          <Link to="/search" className="bg-indigo-600 text-white px-8 py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
            Explore Destinations <ArrowRight className="w-5 h-5" />
          </Link>
        </section>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          <AnimatePresence>
            {trips.map((trip, i) => (
              <motion.div
                key={trip.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ delay: i * 0.1 }}
                className="bg-white rounded-[2.5rem] border border-gray-100 shadow-xl shadow-indigo-50/50 overflow-hidden flex flex-col group"
              >
                <div className="h-48 relative overflow-hidden">
                  <img
                    src={`https://loremflickr.com/800/600/${encodeURIComponent(trip.destinations[0].placeName)},travel`}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <div className="absolute bottom-6 left-6 right-6 flex justify-between items-end">
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-indigo-300 uppercase tracking-widest">Destination</span>
                      <h3 className="text-2xl font-black text-white leading-tight">{trip.destinations[0].placeName}</h3>
                    </div>
                    <div className="bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-xl flex items-center gap-1.5 border border-white/20">
                      <Globe className="w-3.5 h-3.5 text-white" />
                      <span className="text-xs font-bold text-white">{trip.destinations[0].country}</span>
                    </div>
                  </div>
                </div>

                <div className="p-8 flex flex-col gap-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Dates
                      </span>
                      <span className="text-sm font-bold text-gray-700">
                        {format(trip.startDate, 'MMM d')} - {format(trip.endDate, 'MMM d')}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                        <Calculator className="w-3 h-3" /> Budget
                      </span>
                      <span className="text-sm font-bold text-indigo-600">${trip.totalBudget}</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Itinerary Preview</span>
                    <p className="text-sm text-gray-500 line-clamp-2 font-medium leading-relaxed italic">
                      "{trip.itinerary[0]}"
                    </p>
                  </div>

                  <div className="flex items-center gap-4 mt-2">
                    <button
                      onClick={() => navigate('/plan', { state: { trip } })}
                      className="flex-1 bg-gray-50 text-gray-900 py-3 rounded-xl font-bold hover:bg-indigo-600 hover:text-white transition-all flex items-center justify-center gap-2"
                    >
                      View Details <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteTrip(trip.id)}
                      className="w-12 h-12 bg-red-50 text-red-600 rounded-xl flex items-center justify-center hover:bg-red-600 hover:text-white transition-all"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
;
}
