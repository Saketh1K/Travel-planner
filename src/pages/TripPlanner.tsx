import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { db } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { Calendar, MapPin, Calculator, Save, Plus, Trash2, Plane, Hotel, Utensils, Car, PieChart as PieChartIcon, Loader2 } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { format, differenceInDays } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import axios from 'axios';
import { GoogleGenAI } from "@google/genai";

const COLORS = ['#4f46e5', '#818cf8', '#c7d2fe', '#e0e7ff'];

export default function TripPlanner() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const initialPlace = location.state?.place;
  
  const [destinations, setDestinations] = useState<any[]>(initialPlace ? [initialPlace] : []);
  const [startDate, setStartDate] = useState<Date | null>(new Date());
  const [endDate, setEndDate] = useState<Date | null>(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
  const [itinerary, setItinerary] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [exchangeRate, setExchangeRate] = useState<number>(1);
  const [currencyInfo, setCurrencyInfo] = useState({ code: 'USD', symbol: '$' });

  const countryToCurrency: any = {
    'India': { code: 'INR', symbol: '₹' },
    'United States': { code: 'USD', symbol: '$' },
    'United Kingdom': { code: 'GBP', symbol: '£' },
    'Japan': { code: 'JPY', symbol: '¥' },
    'France': { code: 'EUR', symbol: '€' },
    'Germany': { code: 'EUR', symbol: '€' },
    'Italy': { code: 'EUR', symbol: '€' },
    'Spain': { code: 'EUR', symbol: '€' },
    'Australia': { code: 'AUD', symbol: 'A$' },
    'Canada': { code: 'CAD', symbol: 'C$' },
    'United Arab Emirates': { code: 'AED', symbol: 'د.إ' },
    'Singapore': { code: 'SGD', symbol: 'S$' },
    'Switzerland': { code: 'CHF', symbol: 'CHF' },
  };

  useEffect(() => {
    const fetchExchangeRate = async () => {
      if (destinations.length > 0) {
        const country = destinations[0].address.country;
        const info = countryToCurrency[country] || { code: 'USD', symbol: '$' };
        setCurrencyInfo(info);

        if (info.code === 'INR') {
          setExchangeRate(1);
        } else {
          try {
            const res = await axios.get(`https://open.er-api.com/v6/latest/${info.code}`);
            setExchangeRate(res.data.rates.INR || 1);
          } catch (err) {
            console.error('Exchange rate fetch error:', err);
            // Fallbacks
            const fallbacks: any = { USD: 83, EUR: 90, GBP: 105, JPY: 0.55 };
            setExchangeRate(fallbacks[info.code] || 1);
          }
        }
      }
    };
    fetchExchangeRate();
  }, [destinations]);

  // Budget states
  const [travelMode, setTravelMode] = useState('Flight');
  const [hotelCategory, setHotelCategory] = useState('Standard');
  const [foodBudget, setFoodBudget] = useState('Mid-range');
  const [transportMode, setTransportMode] = useState('Public');

  const days = startDate && endDate ? Math.max(1, differenceInDays(endDate, startDate)) : 1;

  // Dynamic budget calculation logic
  const calculateBudget = () => {
    const travelCosts: any = { Flight: 500, Train: 150, Bus: 50 };
    const hotelCosts: any = { Luxury: 300, Standard: 150, Budget: 60 };
    const foodCosts: any = { Fine: 100, 'Mid-range': 50, 'Street Food': 20 };
    const transportCosts: any = { Rental: 80, Taxi: 40, Public: 15 };

    const travel = travelCosts[travelMode] * destinations.length;
    const hotel = hotelCosts[hotelCategory] * days;
    const food = foodCosts[foodBudget] * days;
    const transport = transportCosts[transportMode] * days;

    return {
      travel,
      hotel,
      food,
      transport,
      total: travel + hotel + food + transport
    };
  };

  const budget = calculateBudget();
  const budgetData = [
    { name: 'Travel', value: budget.travel },
    { name: 'Hotel', value: budget.hotel },
    { name: 'Food', value: budget.food },
    { name: 'Transport', value: budget.transport }
  ];

  const generateDetailedItinerary = async () => {
    if (destinations.length === 0) return;
    setIsGenerating(true);
    try {
      const mainDest = destinations[0];
      const cityName = mainDest.display_name.split(',')[0];
      const country = mainDest.address.country || '';
      
      // Attempt to use Gemini for a high-quality itinerary
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: `Generate a detailed day-by-day travel itinerary for a ${days}-day trip to ${cityName}, ${country}. 
          For each day, provide 3 specific famous tourist places or landmarks to visit with estimated times and durations.
          Format each day exactly like this:
          Day X Schedule:
          • HH:MM AM/PM - Famous Place Name (Duration)
          • HH:MM AM/PM - Famous Place Name (Duration)
          • HH:MM AM/PM - Famous Place Name (Duration)
          
          Total exploration time: ~Y hours
          
          Provide only the itinerary text, no preamble or conclusion.`,
        });

        const text = response.text;
        if (text && text.includes('Day')) {
          // Split by "Day X Schedule:" or similar pattern
          const daysContent = text.split(/Day \d+ Schedule:?/i).filter(Boolean).map(s => s.trim());
          if (daysContent.length >= days) {
            const formattedItinerary = Array(days).fill('').map((_, i) => {
              return `Day ${i + 1} Schedule:\n${daysContent[i]}`;
            });
            setItinerary(formattedItinerary);
            return; // Success, exit function
          }
        }
      } catch (aiErr) {
        console.warn('Gemini itinerary generation failed, falling back to Nominatim:', aiErr);
      }

      // Fallback to Nominatim if Gemini fails or returns unexpected format
      const lat = parseFloat(mainDest.lat);
      const lon = parseFloat(mainDest.lon);
      
      const res = await axios.get(`https://nominatim.openstreetmap.org/search?format=json&q=tourist+attractions+near+${lat},${lon}&limit=40`);
      const attractions = res.data.map((item: any) => ({
        name: item.display_name.split(',')[0],
        type: item.type || 'attraction'
      }));
      
      const newItinerary = Array(days).fill('').map((_, i) => {
        const dayAttractions = attractions.slice(i * 3, (i + 1) * 3);
        if (dayAttractions.length > 0) {
          let dayPlan = `Day ${i + 1} Schedule:\n`;
          const times = ['09:00 AM', '01:30 PM', '04:30 PM'];
          const durations = ['3h', '2h', '2h'];
          
          dayAttractions.forEach((attr: any, idx: number) => {
            dayPlan += `• ${times[idx]} - ${attr.name} (${durations[idx]})\n`;
          });
          dayPlan += `\nTotal exploration time: ~7 hours`;
          return dayPlan;
        }
        return `Day ${i + 1} Schedule:\n• 09:00 AM - ${cityName} City Center (3h)\n• 01:30 PM - Local Landmarks (2h)\n• 04:30 PM - Cultural District (2h)\n\nTotal exploration time: ~7 hours`;
      });
      
      setItinerary(newItinerary);
    } catch (err) {
      console.error('Error generating itinerary:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (itinerary.length !== days) {
      const newItinerary = Array(days).fill('').map((_, i) => itinerary[i] || `Day ${i + 1}: Explore ${destinations[0]?.display_name.split(',')[0] || 'destination'}`);
      setItinerary(newItinerary);
    }
  }, [days, destinations]);

  const handleSaveTrip = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setLoading(true);
    try {
      await addDoc(collection(db, 'trips'), {
        userId: user.uid,
        destinations: destinations.map(d => ({
          placeName: d.display_name.split(',')[0],
          country: d.address.country || 'Unknown',
          lat: parseFloat(d.lat),
          lng: parseFloat(d.lon)
        })),
        startDate: startDate,
        endDate: endDate,
        itinerary,
        totalBudget: budget.total,
        budgetBreakdown: {
          travel: budget.travel,
          hotel: budget.hotel,
          food: budget.food,
          transport: budget.transport
        },
        createdAt: new Date()
      });
      navigate('/dashboard');
    } catch (err) {
      console.error('Save trip error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-black tracking-tight">Trip Planner</h1>
          <p className="text-gray-500 font-medium">Customize your adventure and manage your budget.</p>
        </div>
        <button
          onClick={handleSaveTrip}
          disabled={loading}
          className="bg-indigo-600 text-white px-8 py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-xl shadow-indigo-200 disabled:opacity-50"
        >
          {loading ? 'Saving...' : <><Save className="w-5 h-5" /> Save Plan</>}
        </button>
      </header>

      <div className="grid lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2 flex flex-col gap-12">
          {/* Dates & Destinations */}
          <section className="bg-white p-10 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-indigo-50/50 flex flex-col gap-8">
            <div className="flex items-center gap-3 text-xl font-bold">
              <Calendar className="w-6 h-6 text-indigo-600" />
              Trip Schedule
            </div>
            
            <div className="grid md:grid-cols-2 gap-8">
              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400 ml-1">Start Date</label>
                <DatePicker
                  selected={startDate}
                  onChange={(date) => setStartDate(date)}
                  className="w-full bg-gray-50 border-2 border-transparent focus:border-indigo-600 focus:bg-white rounded-2xl py-4 px-6 outline-none transition-all font-bold"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400 ml-1">End Date</label>
                <DatePicker
                  selected={endDate}
                  onChange={(date) => setEndDate(date)}
                  className="w-full bg-gray-50 border-2 border-transparent focus:border-indigo-600 focus:bg-white rounded-2xl py-4 px-6 outline-none transition-all font-bold"
                />
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400 ml-1">Destinations</label>
                <button onClick={() => navigate('/search')} className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1">
                  <Plus className="w-3 h-3" /> Add More
                </button>
              </div>
              <div className="flex flex-wrap gap-3">
                {destinations.map((d, i) => (
                  <div key={i} className="bg-indigo-50 text-indigo-700 px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 border border-indigo-100">
                    <MapPin className="w-4 h-4" />
                    {d.display_name.split(',')[0]}
                    <button onClick={() => setDestinations(destinations.filter((_, idx) => idx !== i))} className="hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Itinerary */}
          <section className="flex flex-col gap-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-black tracking-tight">Daily Itinerary</h2>
              <button
                onClick={generateDetailedItinerary}
                disabled={isGenerating || destinations.length === 0}
                className="text-sm font-bold bg-indigo-50 text-indigo-600 px-4 py-2 rounded-xl hover:bg-indigo-100 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Maximize Itinerary
              </button>
            </div>
            <div className="flex flex-col gap-4">
              {itinerary.map((note, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex gap-6"
                >
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center font-bold">
                      {i + 1}
                    </div>
                    <div className="w-0.5 flex-1 bg-gray-100 rounded-full" />
                  </div>
                  <div className="flex-1 flex flex-col gap-2">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Day {i + 1}</span>
                    <textarea
                      value={note}
                      onChange={(e) => {
                        const newItinerary = [...itinerary];
                        newItinerary[i] = e.target.value;
                        setItinerary(newItinerary);
                      }}
                      className="w-full bg-gray-50 border-2 border-transparent focus:border-indigo-600 focus:bg-white rounded-2xl p-4 outline-none transition-all font-mono text-sm leading-relaxed resize-none min-h-[150px]"
                      placeholder="What's the plan for today?"
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          </section>
        </div>

        {/* Budget Sidebar */}
        <aside className="flex flex-col gap-8">
          <section className="bg-white p-10 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-indigo-50/50 flex flex-col gap-8 sticky top-32">
            <div className="flex items-center gap-3 text-xl font-bold">
              <Calculator className="w-6 h-6 text-indigo-600" />
              Budget Estimator
            </div>

            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                  <Plane className="w-3 h-3" /> Travel Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['Flight', 'Train', 'Bus'].map(mode => (
                    <button
                      key={mode}
                      onClick={() => setTravelMode(mode)}
                      className={`py-2 rounded-xl text-xs font-bold transition-all border-2 ${travelMode === mode ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-gray-50 text-gray-500 border-transparent hover:bg-gray-100'}`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                  <Hotel className="w-3 h-3" /> Accommodation
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['Luxury', 'Standard', 'Budget'].map(cat => (
                    <button
                      key={cat}
                      onClick={() => setHotelCategory(cat)}
                      className={`py-2 rounded-xl text-xs font-bold transition-all border-2 ${hotelCategory === cat ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-gray-50 text-gray-500 border-transparent hover:bg-gray-100'}`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                  <Utensils className="w-3 h-3" /> Food & Dining
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['Fine', 'Mid-range', 'Street Food'].map(f => (
                    <button
                      key={f}
                      onClick={() => setFoodBudget(f)}
                      className={`py-2 rounded-xl text-xs font-bold transition-all border-2 ${foodBudget === f ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-gray-50 text-gray-500 border-transparent hover:bg-gray-100'}`}
                    >
                      {f.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                  <Car className="w-3 h-3" /> Local Transport
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['Rental', 'Taxi', 'Public'].map(t => (
                    <button
                      key={t}
                      onClick={() => setTransportMode(t)}
                      className={`py-2 rounded-xl text-xs font-bold transition-all border-2 ${transportMode === t ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-gray-50 text-gray-500 border-transparent hover:bg-gray-100'}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="h-px bg-gray-100" />

              <div className="flex flex-col gap-6">
                <div className="flex justify-between items-end">
                  <div className="flex flex-col">
                    <span className="text-sm font-bold text-gray-400 uppercase tracking-widest">Estimated Total</span>
                    {currencyInfo.code !== 'INR' && (
                      <span className="text-xs font-bold text-indigo-400">≈ ₹{Math.round(budget.total * exchangeRate).toLocaleString()} INR</span>
                    )}
                  </div>
                  <span className="text-4xl font-black text-indigo-600">
                    {currencyInfo.symbol}{budget.total.toLocaleString()}
                  </span>
                </div>

                <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={budgetData}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={60}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {budgetData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                {budgetData.map((item, i) => (
                  <div key={i} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i] }} />
                      <span className="text-xs font-bold text-gray-600">{item.name}: {currencyInfo.symbol}{item.value}</span>
                    </div>
                    {currencyInfo.code !== 'INR' && (
                      <span className="text-[10px] font-bold text-gray-400 ml-5">≈ ₹{Math.round(item.value * exchangeRate)}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
