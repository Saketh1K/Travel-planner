import { Link } from 'react-router-dom';
import { MapPin, Globe, Calculator, Calendar, ArrowRight, Star } from 'lucide-react';
import { motion } from 'motion/react';

export default function Home() {
  return (
    <div className="flex flex-col gap-24 py-12">
      <section className="flex flex-col items-center text-center gap-8 max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="bg-indigo-50 text-indigo-700 px-4 py-1.5 rounded-full text-sm font-semibold tracking-wide uppercase flex items-center gap-2"
        >
          <Star className="w-4 h-4 fill-indigo-700" />
          The Ultimate Travel Planner
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-6xl md:text-8xl font-black tracking-tight leading-none text-gray-900"
        >
          PLAN YOUR <span className="text-indigo-600">GLOBAL</span> ADVENTURE
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-xl text-gray-500 max-w-2xl leading-relaxed"
        >
          Explore destinations worldwide, visualize on interactive maps, create detailed itineraries, and calculate your travel budget in seconds.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex gap-4"
        >
          <Link to="/search" className="bg-indigo-600 text-white px-8 py-4 rounded-2xl text-lg font-bold hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-xl shadow-indigo-200 hover:shadow-indigo-300">
            Start Planning <ArrowRight className="w-5 h-5" />
          </Link>
          <Link to="/signup" className="bg-white text-gray-900 border-2 border-gray-100 px-8 py-4 rounded-2xl text-lg font-bold hover:bg-gray-50 transition-all">
            Join Community
          </Link>
        </motion.div>
      </section>

      <section className="grid md:grid-cols-3 gap-8">
        {[
          { icon: Globe, title: "Global Search", desc: "Find any city, village, or remote landmark across the globe with precise location data." },
          { icon: Calculator, title: "Budget Estimator", desc: "Get dynamic travel cost breakdowns including transport, hotels, and daily expenses." },
          { icon: Calendar, title: "Smart Itinerary", desc: "Plan your days with a structured itinerary and save your trips for future reference." }
        ].map((feature, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1 }}
            className="bg-white p-10 rounded-3xl border border-gray-100 hover:border-indigo-100 hover:shadow-2xl hover:shadow-indigo-50 transition-all group"
          >
            <div className="bg-indigo-50 w-14 h-14 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-indigo-600 transition-colors">
              <feature.icon className="w-7 h-7 text-indigo-600 group-hover:text-white transition-colors" />
            </div>
            <h3 className="text-2xl font-bold mb-3">{feature.title}</h3>
            <p className="text-gray-500 leading-relaxed">{feature.desc}</p>
          </motion.div>
        ))}
      </section>

      <section className="bg-indigo-900 rounded-[3rem] p-12 md:p-24 text-white flex flex-col md:flex-row items-center gap-16 overflow-hidden relative">
        <div className="flex-1 flex flex-col gap-8 relative z-10">
          <h2 className="text-4xl md:text-6xl font-black leading-tight">Ready to see the world?</h2>
          <p className="text-indigo-200 text-lg leading-relaxed">
            Join thousands of travelers who use GlobalTravel to turn their dreams into structured, budget-friendly reality.
          </p>
          <Link to="/signup" className="bg-white text-indigo-900 px-8 py-4 rounded-2xl text-lg font-bold hover:bg-indigo-50 transition-all w-fit">
            Create Free Account
          </Link>
        </div>
        <div className="flex-1 grid grid-cols-2 gap-4 relative z-10">
          <img src="https://picsum.photos/seed/travel1/400/500" className="rounded-3xl rotate-3 hover:rotate-0 transition-transform duration-500" referrerPolicy="no-referrer" />
          <img src="https://picsum.photos/seed/travel2/400/500" className="rounded-3xl -rotate-6 hover:rotate-0 transition-transform duration-500 mt-12" referrerPolicy="no-referrer" />
        </div>
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500 rounded-full blur-[120px] opacity-20 -translate-y-1/2 translate-x-1/2" />
      </section>
    </div>
  );
}
