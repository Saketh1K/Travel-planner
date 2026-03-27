import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { MapPin, LogOut, User, Search, LayoutDashboard } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <nav className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between sticky top-0 z-50">
      <Link to="/" className="flex items-center gap-2">
        <div className="bg-indigo-600 p-2 rounded-lg">
          <MapPin className="text-white w-5 h-5" />
        </div>
        <span className="text-xl font-bold tracking-tight text-gray-900">GlobalTravel</span>
      </Link>

      <div className="flex items-center gap-6">
        {user ? (
          <>
            <Link to="/search" className="text-sm font-medium text-gray-600 hover:text-indigo-600 flex items-center gap-1.5">
              <Search className="w-4 h-4" />
              Explore
            </Link>
            <Link to="/dashboard" className="text-sm font-medium text-gray-600 hover:text-indigo-600 flex items-center gap-1.5">
              <LayoutDashboard className="w-4 h-4" />
              My Trips
            </Link>
            <div className="h-4 w-px bg-gray-200" />
            <button
              onClick={handleLogout}
              className="text-sm font-medium text-gray-600 hover:text-red-600 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="text-sm font-medium text-gray-600 hover:text-indigo-600">Login</Link>
            <Link to="/signup" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors">
              Sign Up
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
