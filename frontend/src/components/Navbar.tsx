import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/format';

const NAV_ITEMS = [
  { to: '/demo', label: 'Live Demo' },
  { to: '/storefront', label: 'Sample Site' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/synopsis', label: 'Synopsis' },
];

export function Navbar() {
  const { pathname } = useLocation();
  const { business } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[#F7F6F2]/92 backdrop-blur-md border-b border-[#E2DFD7]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
        <Link to="/" className="focus:outline-none">
          <BrandLogo />
        </Link>

        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const active =
              item.to === '/dashboard'
                ? pathname.startsWith('/dashboard')
                : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'px-3.5 py-2 rounded-lg text-[13.5px] font-medium transition-colors',
                  active
                    ? 'bg-[#E9E6DE] text-[#15171A]'
                    : 'text-[#52575D] hover:text-[#15171A] hover:bg-[#EFECE5]'
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          {business ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-medium border border-[#D7D3C9] bg-white text-[#15171A] hover:border-[#173B34] transition-colors"
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: business.accent_color || '#173B34' }}
              />
              <span className="max-w-[140px] truncate">{business.name}</span>
            </Link>
          ) : (
            <Link
              to="/auth"
              className="px-3.5 py-2 rounded-lg text-[13.5px] font-medium text-[#3E4348] hover:text-[#15171A] hover:bg-[#EFECE5] transition-colors"
            >
              Sign in
            </Link>
          )}
          <Link
            to="/demo"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13.5px] font-semibold bg-[#173B34] text-[#F7F6F2] hover:bg-[#0F2A24] transition-colors"
          >
            Walkthrough
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <button
          type="button"
          className="md:hidden p-2 rounded-lg border border-[#DCD8CF] bg-white text-[#15171A]"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E2DFD7] bg-[#F7F6F2] px-5 py-4 space-y-1.5">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#1F2428] hover:bg-[#EAE7DF]"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-[#E2DFD7] flex gap-2">
            <Link
              to="/auth"
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center px-3 py-2 rounded-lg text-sm font-medium border border-[#D6D2C8] bg-white"
            >
              {business ? business.name : 'Sign in'}
            </Link>
            <Link
              to="/demo"
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center px-3 py-2 rounded-lg text-sm font-semibold bg-[#173B34] text-white"
            >
              Live Demo
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
