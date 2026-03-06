import { useState, useRef, useEffect } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import {
  Map, LayoutGrid, TableProperties, Bookmark, PlusCircle,
  LogIn, LogOut, ClipboardList, Route as RouteIcon, MoreHorizontal, X, Mail, CalendarDays, Heart,
} from 'lucide-react';
import { useIdentity } from '../identity';
import { ErrorBoundary } from './ErrorBoundary';

/* ── shared link style helper ── */
function navCls(isActive: boolean) {
  return `flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
    isActive
      ? 'bg-zinc-100 text-zinc-900'
      : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50'
  }`;
}

function mobileTabCls(isActive: boolean) {
  return `flex flex-col items-center gap-0.5 text-[11px] font-medium transition-colors ${
    isActive ? 'text-zinc-900' : 'text-zinc-500'
  }`;
}

export default function Layout() {
  const { user, login, logout } = useIdentity();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const isEventsHost = window.location.hostname.startsWith('events');

  // Close the More menu when the route changes
  useEffect(() => { setMoreOpen(false); }, [location.pathname]);

  // Close when clicking outside the More popover
  useEffect(() => {
    if (!moreOpen) return;
    function handleClick(e: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [moreOpen]);

  /* Which "More" paths count as active for the More tab highlight */
  const morePaths = isEventsHost
    ? ['/events/table', '/events/my-events', '/events/saved']
    : ['/table', '/route', '/my-listings', '/events', '/events/table', '/events/map', '/events/my-events', '/events/saved'];
  const moreIsActive = morePaths.includes(location.pathname);

  return (
    <div className="min-h-screen bg-white text-zinc-900 font-sans flex flex-col">
      {/* ────────────────── Top header ────────────────── */}
      <header className="border-b border-zinc-200 sticky top-0 bg-white z-50">
        <div className="max-w-5xl mx-auto px-4 h-14 sm:h-16 flex items-center justify-between">
          {/* Logo */}
          {isEventsHost ? (
            <NavLink to="/events" className="flex items-center gap-2">
              <img src="/Tuunz_with_excla.avif" alt="Tuunz" className="h-10 w-auto sm:h-12" />
            </NavLink>
          ) : (
            <a href="https://tuunz.com" className="flex items-center gap-2">
              <img src="/Tuunz_with_excla.avif" alt="Tuunz" className="h-10 w-auto sm:h-12" />
            </a>
          )}

          {/* Desktop nav — hidden on mobile */}
          <nav className="hidden sm:flex items-center gap-1">
            {isEventsHost ? (
              <>
                <NavLink to="/events" end className={({ isActive }) => navCls(isActive)}>
                  <CalendarDays className="w-4 h-4" />
                  <span>Events</span>
                </NavLink>
                <NavLink to="/events/table" className={({ isActive }) => navCls(isActive)}>
                  <TableProperties className="w-4 h-4" />
                  <span>List</span>
                </NavLink>
                <NavLink to="/events/map" className={({ isActive }) => navCls(isActive)}>
                  <Map className="w-4 h-4" />
                  <span>Map</span>
                </NavLink>
                {user && (
                  <NavLink to="/events/my-events" className={({ isActive }) => navCls(isActive)}>
                    <ClipboardList className="w-4 h-4" />
                    <span>My Events</span>
                  </NavLink>
                )}
                {user && (
                  <NavLink to="/events/saved" className={({ isActive }) => navCls(isActive)}>
                    <Heart className="w-4 h-4" />
                    <span>Saved</span>
                  </NavLink>
                )}
                <NavLink
                  to="/events/post"
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-indigo-700 text-white'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`
                  }
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Post Event</span>
                </NavLink>
                <span className="w-px h-5 bg-zinc-200 mx-1" />
                <a
                  href="https://sales.tuunz.com"
                  className="flex items-center gap-1 px-3 py-2 text-sm text-zinc-500 hover:text-zinc-900 transition-colors"
                >
                  Garage Sales &rarr;
                </a>
              </>
            ) : (
              <>
                <NavLink to="/map" className={({ isActive }) => navCls(isActive)}>
                  <Map className="w-4 h-4" />
                  <span>Map</span>
                </NavLink>
                <NavLink to="/cards" className={({ isActive }) => navCls(isActive)}>
                  <LayoutGrid className="w-4 h-4" />
                  <span>Cards</span>
                </NavLink>
                <NavLink to="/table" className={({ isActive }) => navCls(isActive)}>
                  <TableProperties className="w-4 h-4" />
                  <span>List</span>
                </NavLink>
                {user && (
                  <NavLink to="/saved" className={({ isActive }) => navCls(isActive)}>
                    <Bookmark className="w-4 h-4" />
                    <span>Saved</span>
                  </NavLink>
                )}
                {user && (
                  <NavLink to="/route" className={({ isActive }) => navCls(isActive)}>
                    <RouteIcon className="w-4 h-4" />
                    <span>Route</span>
                  </NavLink>
                )}
                {user && (
                  <NavLink to="/my-listings" className={({ isActive }) => navCls(isActive)}>
                    <ClipboardList className="w-4 h-4" />
                    <span>My Sales</span>
                  </NavLink>
                )}
                {/* Events section */}
                <span className="w-px h-5 bg-zinc-200 mx-1" />
                <NavLink to="/events" end className={({ isActive }) => navCls(isActive)}>
                  <CalendarDays className="w-4 h-4" />
                  <span>Events</span>
                </NavLink>
                <NavLink to="/events/table" className={({ isActive }) => navCls(isActive)}>
                  <TableProperties className="w-4 h-4" />
                  <span>Events List</span>
                </NavLink>
                <NavLink to="/events/map" className={({ isActive }) => navCls(isActive)}>
                  <Map className="w-4 h-4" />
                  <span>Events Map</span>
                </NavLink>
                {user && (
                  <NavLink to="/events/my-events" className={({ isActive }) => navCls(isActive)}>
                    <ClipboardList className="w-4 h-4" />
                    <span>My Events</span>
                  </NavLink>
                )}
                <NavLink
                  to="/events/post"
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-indigo-700 text-white'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`
                  }
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Post Event</span>
                </NavLink>
                <span className="w-px h-5 bg-zinc-200 mx-1" />
                <a
                  href="https://www.tuunz.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50"
                >
                  <Mail className="w-4 h-4" />
                  <span>Newsletter</span>
                </a>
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
              </>
            )}
            <button
              type="button"
              onClick={() => (user ? logout() : login())}
              className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 ml-1"
              title={user ? `Signed in as ${user.email} — click to sign out` : 'Sign in'}
            >
              {user ? <LogOut className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              {user ? (
                <span className="max-w-[120px] truncate">{user.email}</span>
              ) : (
                <span>Login</span>
              )}
            </button>
          </nav>

          {/* Mobile: show login/logout in header */}
          <div className="flex sm:hidden items-center">
            <button
              type="button"
              onClick={() => (user ? logout() : login())}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50"
              title={user ? `Signed in as ${user.email} — click to sign out` : 'Sign in'}
            >
              {user ? <LogOut className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              {user ? (
                <span className="max-w-[100px] truncate text-xs">{user.email}</span>
              ) : (
                <span className="text-xs">Login</span>
              )}
            </button>
          </div>
        </div>
        <div className="border-t border-zinc-100">
          <p className="max-w-5xl mx-auto px-4 py-2 text-xs sm:text-sm text-zinc-600">
            {isEventsHost
              ? <>Discover local events, post your own, and help your community find what's happening on <span className="font-semibold text-zinc-900">tuunz.com</span>.</>
              : <>Search local garage sales, post your own, and invite friends to list on <span className="font-semibold text-zinc-900">tuunz.com</span>. The more people who post, the better Tuunz works for everyone.</>
            }
          </p>
        </div>
      </header>

      {/* ────────────────── Main content ────────────────── */}
      <main className="flex-1 flex flex-col pb-16 sm:pb-0">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>

      {/* ────────────────── Mobile bottom nav ────────────────── */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 bg-white border-t border-zinc-200 z-50">
        <div className="flex items-stretch justify-around h-14">
          {isEventsHost ? (
            <>
              <NavLink to="/events" end className={({ isActive }) => mobileTabCls(isActive) + ' flex-1 justify-center'}>
                <CalendarDays className="w-5 h-5" />
                <span>Events</span>
              </NavLink>

              <NavLink to="/events/map" className={({ isActive }) => mobileTabCls(isActive) + ' flex-1 justify-center'}>
                <Map className="w-5 h-5" />
                <span>Map</span>
              </NavLink>

              <NavLink to="/events/post" className={({ isActive }) => mobileTabCls(isActive) + ' flex-1 justify-center'}>
                <PlusCircle className="w-5 h-5" />
                <span>Post</span>
              </NavLink>

              {/* More menu */}
              <div ref={moreRef} className="relative flex-1 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setMoreOpen((v) => !v)}
                  className={mobileTabCls(moreIsActive) + ' w-full justify-center'}
                >
                  {moreOpen ? <X className="w-5 h-5" /> : <MoreHorizontal className="w-5 h-5" />}
                  <span>More</span>
                </button>

                {moreOpen && (
                  <div className="absolute bottom-full mb-2 right-0 w-52 bg-white rounded-lg shadow-lg border border-zinc-200 py-1 animate-in fade-in slide-in-from-bottom-2">
                    <NavLink
                      to="/events/table"
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-3 text-sm ${isActive ? 'bg-zinc-50 font-semibold text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'}`
                      }
                    >
                      <TableProperties className="w-4 h-4" />
                      List View
                    </NavLink>
                    {user && (
                      <NavLink
                        to="/events/my-events"
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-4 py-3 text-sm ${isActive ? 'bg-zinc-50 font-semibold text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'}`
                        }
                      >
                        <ClipboardList className="w-4 h-4" />
                        My Events
                      </NavLink>
                    )}
                    {user && (
                      <NavLink
                        to="/events/saved"
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-4 py-3 text-sm ${isActive ? 'bg-zinc-50 font-semibold text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'}`
                        }
                      >
                        <Heart className="w-4 h-4" />
                        Saved Events
                      </NavLink>
                    )}
                    <div className="border-t border-zinc-100 mt-1">
                      <a
                        href="https://www.tuunz.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 px-4 py-3 text-sm text-zinc-700 hover:bg-zinc-50"
                      >
                        <Mail className="w-4 h-4" />
                        Newsletter
                      </a>
                      <a
                        href="https://sales.tuunz.com"
                        className="flex items-center gap-3 px-4 py-3 text-sm text-zinc-700 hover:bg-zinc-50"
                      >
                        <LayoutGrid className="w-4 h-4" />
                        Garage Sales &rarr;
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <NavLink to="/map" className={({ isActive }) => mobileTabCls(isActive) + ' flex-1 justify-center'}>
                <Map className="w-5 h-5" />
                <span>Map</span>
              </NavLink>

              <NavLink to="/cards" className={({ isActive }) => mobileTabCls(isActive) + ' flex-1 justify-center'}>
                <LayoutGrid className="w-5 h-5" />
                <span>Cards</span>
              </NavLink>

              {user && (
                <NavLink to="/saved" className={({ isActive }) => mobileTabCls(isActive) + ' flex-1 justify-center'}>
                  <Bookmark className="w-5 h-5" />
                  <span>Saved</span>
                </NavLink>
              )}

              <NavLink to="/post" className={({ isActive }) => mobileTabCls(isActive) + ' flex-1 justify-center'}>
                <PlusCircle className="w-5 h-5" />
                <span>Post</span>
              </NavLink>

              {/* More menu */}
              <div ref={moreRef} className="relative flex-1 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setMoreOpen((v) => !v)}
                  className={mobileTabCls(moreIsActive) + ' w-full justify-center'}
                >
                  {moreOpen ? <X className="w-5 h-5" /> : <MoreHorizontal className="w-5 h-5" />}
                  <span>More</span>
                </button>

                {moreOpen && (
                  <div className="absolute bottom-full mb-2 right-0 w-52 bg-white rounded-lg shadow-lg border border-zinc-200 py-1 animate-in fade-in slide-in-from-bottom-2">
                    <div className="px-3 pt-2 pb-1 text-[10px] font-semibold text-zinc-400 uppercase tracking-wide">Sales</div>
                    <NavLink
                      to="/table"
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-3 text-sm ${isActive ? 'bg-zinc-50 font-semibold text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'}`
                      }
                    >
                      <TableProperties className="w-4 h-4" />
                      List View
                    </NavLink>
                    {user && (
                      <NavLink
                        to="/route"
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-4 py-3 text-sm ${isActive ? 'bg-zinc-50 font-semibold text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'}`
                        }
                      >
                        <RouteIcon className="w-4 h-4" />
                        Route
                      </NavLink>
                    )}
                    {user && (
                      <NavLink
                        to="/my-listings"
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-4 py-3 text-sm ${isActive ? 'bg-zinc-50 font-semibold text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'}`
                        }
                      >
                        <ClipboardList className="w-4 h-4" />
                        My Sales
                      </NavLink>
                    )}
                    <div className="border-t border-zinc-100 mt-1 px-3 pt-2 pb-1 text-[10px] font-semibold text-zinc-400 uppercase tracking-wide">Events</div>
                    <NavLink
                      to="/events"
                      end
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-3 text-sm ${isActive ? 'bg-zinc-50 font-semibold text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'}`
                      }
                    >
                      <CalendarDays className="w-4 h-4" />
                      Events
                    </NavLink>
                    <NavLink
                      to="/events/table"
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-3 text-sm ${isActive ? 'bg-zinc-50 font-semibold text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'}`
                      }
                    >
                      <TableProperties className="w-4 h-4" />
                      Events List
                    </NavLink>
                    <NavLink
                      to="/events/map"
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-3 text-sm ${isActive ? 'bg-zinc-50 font-semibold text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'}`
                      }
                    >
                      <Map className="w-4 h-4" />
                      Events Map
                    </NavLink>
                    {user && (
                      <NavLink
                        to="/events/my-events"
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-4 py-3 text-sm ${isActive ? 'bg-zinc-50 font-semibold text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'}`
                        }
                      >
                        <ClipboardList className="w-4 h-4" />
                        My Events
                      </NavLink>
                    )}
                    <div className="border-t border-zinc-100 mt-1">
                      <a
                        href="https://www.tuunz.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 px-4 py-3 text-sm text-zinc-700 hover:bg-zinc-50"
                      >
                        <Mail className="w-4 h-4" />
                        Newsletter
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </nav>
    </div>
  );
}
