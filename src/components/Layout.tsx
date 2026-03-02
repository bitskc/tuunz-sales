import { Outlet, NavLink } from 'react-router-dom';
import { Map, LayoutGrid, TableProperties, Bookmark, PlusCircle, LogIn, LogOut, ClipboardList, Route as RouteIcon } from 'lucide-react';
import { useIdentity } from '../identity';

export default function Layout() {
  const { user, login, logout } = useIdentity();
  return (
    <div className="min-h-screen bg-white text-zinc-900 font-sans flex flex-col">
      <header className="border-b border-zinc-200 sticky top-0 bg-white z-50">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="/Tuunz_with_excla.avif" alt="Tuunz" className="h-8 w-auto" />
          </div>
          <nav className="flex items-center gap-1">
            <NavLink
              to="/map"
              className={({ isActive }) =>
                `flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-zinc-100 text-zinc-900'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50'
                }`
              }
            >
              <Map className="w-4 h-4" />
              <span className="hidden sm:inline">Map</span>
            </NavLink>
            <NavLink
              to="/cards"
              className={({ isActive }) =>
                `flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-zinc-100 text-zinc-900'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50'
                }`
              }
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">Cards</span>
            </NavLink>
            <NavLink
              to="/table"
              className={({ isActive }) =>
                `flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-zinc-100 text-zinc-900'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50'
                }`
              }
            >
              <TableProperties className="w-4 h-4" />
              <span className="hidden sm:inline">List</span>
            </NavLink>
            {user && (
              <NavLink
                to="/saved"
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-zinc-100 text-zinc-900'
                      : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50'
                  }`
                }
              >
                <Bookmark className="w-4 h-4" />
                <span className="hidden sm:inline">Saved</span>
              </NavLink>
            )}
            {user && (
              <NavLink
                to="/route"
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-zinc-100 text-zinc-900'
                      : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50'
                  }`
                }
              >
                <RouteIcon className="w-4 h-4" />
                <span className="hidden sm:inline">Route</span>
              </NavLink>
            )}
            {user && (
              <NavLink
                to="/my-listings"
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-zinc-100 text-zinc-900'
                      : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50'
                  }`
                }
              >
                <ClipboardList className="w-4 h-4" />
                <span className="hidden sm:inline">My Sales</span>
              </NavLink>
            )}
            <NavLink
              to="/post"
              className={({ isActive }) =>
                `flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ml-2 ${
                  isActive
                    ? 'bg-zinc-900 text-white'
                    : 'bg-zinc-900 text-white hover:bg-zinc-800'
                }`
              }
            >
              <PlusCircle className="w-4 h-4" />
              <span>Post a Sale</span>
            </NavLink>
            <button
              type="button"
              onClick={() => {
                if (user) {
                  logout();
                  return;
                }
                login();
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 ml-1"
              title={user ? `Signed in as ${user.email} — click to sign out` : 'Sign in'}
            >
              {user ? <LogOut className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              {user ? (
                <span className="hidden sm:inline max-w-[120px] truncate">{user.email}</span>
              ) : (
                <span className="hidden sm:inline">Login</span>
              )}
            </button>
          </nav>
        </div>
        <div className="border-t border-zinc-100">
          <p className="max-w-5xl mx-auto px-4 py-2 text-xs sm:text-sm text-zinc-600">
            Search local garage sales, post your own, and invite friends to list on <span className="font-semibold text-zinc-900">tuunz.com</span>. The more people who post, the better Tuunz works for everyone.
          </p>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
    </div>
  );
}
