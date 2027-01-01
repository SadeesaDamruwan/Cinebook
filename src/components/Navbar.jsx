import React from 'react';
import {
  Film,
  Search,
  Bell,
  Heart,
  Ticket,
  User,
  Shield,
  LogOut,
  Menu,
  X
} from 'lucide-react';

export default function Navbar({
  currentView,
  navigate,
  searchQuery,
  setSearchQuery,
  currentUser,
  onLogout,
  unreadCount,
  watchlistCount,
  mobileOpen,
  setMobileOpen
}) {
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    navigate('search');
  };

  const isStaffOrAdmin =
    currentUser?.role === 'admin' || currentUser?.role === 'moderator';

  const navItems = [
    { id: 'home', label: 'Home' },
    { id: 'now-showing', label: 'Now Showing' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'showtimes', label: 'Showtimes' },
    { id: 'about', label: 'About' },
    { id: 'contact', label: 'Contact' }
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#252a3a] bg-[#090a0f]/95 backdrop-blur-md">
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Logo */}
        <button
          onClick={() => navigate('home')}
          className="flex shrink-0 items-center gap-2.5 text-left focus:outline-none"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e50914] text-white shadow-lg shadow-red-600/30">
            <Film className="h-5 w-5" />
          </div>
          <div className="whitespace-nowrap">
            <span className="text-lg font-extrabold tracking-tight text-white">
              Cine<span className="text-[#e50914]">Book</span>
            </span>
            <span className="hidden text-[10px] font-medium uppercase tracking-widest text-slate-400 xl:block">
              Midnight Premiere
            </span>
          </div>
        </button>

        {/* Center: Primary Navigation */}
        <nav className="hidden items-center justify-center gap-1 lg:flex">
          {navItems.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-white/10 text-white'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Mobile spacer when nav is hidden */}
        <div className="lg:hidden" />

        {/* Right: Search + User / Auth Actions */}
        <div className="flex shrink-0 items-center justify-end gap-2">
          <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (currentView !== 'search' && e.target.value.trim().length > 0) {
                  navigate('search');
                }
              }}
              placeholder="Search movies..."
              aria-label="Search movies"
              className="w-36 rounded-lg border border-[#252a3a] bg-[#12151e] py-1.5 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 focus:border-[#e50914] focus:outline-none xl:w-48"
            />
          </form>

          {/* Watchlist shortcut */}
          <button
            onClick={() => navigate('watchlist')}
            title="Watchlist"
            aria-label="Watchlist"
            className="relative shrink-0 rounded-lg border border-[#252a3a] bg-[#12151e] p-2 text-slate-300 transition hover:border-slate-600 hover:text-white"
          >
            <Heart className="h-4 w-4" />
            {watchlistCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#e50914] text-[10px] font-bold text-white">
                {watchlistCount}
              </span>
            )}
          </button>

          {/* Signed-in user actions only */}
          {currentUser && (
            <>
              {/* Notifications */}
              <button
                onClick={() => navigate('notifications')}
                title="Notifications"
                aria-label="Notifications"
                className="relative shrink-0 rounded-lg border border-[#252a3a] bg-[#12151e] p-2 text-slate-300 transition hover:border-slate-600 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-slate-950">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* My Tickets */}
              <button
                onClick={() => navigate('my-bookings')}
                className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition sm:flex ${
                  currentView === 'my-bookings'
                    ? 'border-[#e50914]/60 bg-[#e50914]/15 text-white'
                    : 'border-[#252a3a] bg-[#12151e] text-slate-200 hover:border-slate-600'
                }`}
              >
                <Ticket className="h-3.5 w-3.5 shrink-0 text-[#e50914]" />
                My Tickets
              </button>

              {/* Admin Console — ONLY visible when already signed in as admin/moderator */}
              {isStaffOrAdmin && (
                <button
                  onClick={() => navigate('admin-dashboard')}
                  className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition sm:flex ${
                    currentView.startsWith('admin')
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                      : 'border-[#252a3a] bg-[#12151e] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  Admin
                </button>
              )}

              {/* Profile + Sign Out */}
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  onClick={() => navigate('profile')}
                  className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#252a3a] bg-[#171b26] px-2.5 py-1.5 text-xs font-semibold text-white hover:border-slate-600"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e50914] text-[10px] font-bold">
                    {currentUser.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden xl:inline">{currentUser.name.split(' ')[0]}</span>
                </button>
                <button
                  onClick={onLogout}
                  title="Sign Out"
                  aria-label="Sign Out"
                  className="shrink-0 rounded-lg border border-[#252a3a] bg-[#12151e] p-2 text-slate-400 transition hover:border-red-500/40 hover:text-red-400"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </>
          )}

          {/* Guest Sign In */}
          {!currentUser && (
            <button
              onClick={() => navigate('login')}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#e50914] px-4 py-1.5 text-xs font-semibold text-white shadow-md shadow-red-600/25 transition hover:bg-[#f40612]"
            >
              <User className="h-3.5 w-3.5 shrink-0" />
              Sign In
            </button>
          )}

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="shrink-0 rounded-lg border border-[#252a3a] bg-[#12151e] p-2 text-slate-300 lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#252a3a] bg-[#12151e] px-4 py-4 lg:hidden">
          <form onSubmit={handleSearchSubmit} className="mb-3">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search movies..."
              className="w-full rounded-lg border border-[#252a3a] bg-[#090a0f] px-3 py-2 text-sm text-white"
            />
          </form>
          <div className="grid grid-cols-2 gap-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  navigate(item.id);
                  setMobileOpen(false);
                }}
                className="rounded-lg bg-[#171b26] px-3 py-2 text-left text-sm font-medium text-slate-200"
              >
                {item.label}
              </button>
            ))}
            {currentUser && (
              <button
                onClick={() => {
                  navigate('my-bookings');
                  setMobileOpen(false);
                }}
                className="rounded-lg bg-[#171b26] px-3 py-2 text-left text-sm font-medium text-slate-200"
              >
                My Tickets
              </button>
            )}
            {isStaffOrAdmin && (
              <button
                onClick={() => {
                  navigate('admin-dashboard');
                  setMobileOpen(false);
                }}
                className="rounded-lg bg-amber-500/15 px-3 py-2 text-left text-sm font-medium text-amber-300"
              >
                Admin Console
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
