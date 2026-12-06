import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useOutletContext } from 'react-router-dom';
import {
  BarChart3,
  Code2,
  Cpu,
  ExternalLink,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  SlidersHorizontal,
  SplitSquareHorizontal,
  Store,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { cn } from '../../lib/format';
import type { Business, StaffMember } from '../../types';

export interface DashboardOutletContext {
  business: Business;
  staff: StaffMember[];
  eventVersion: number;
  bumpVersion: () => void;
}

export function useDashboardContext() {
  return useOutletContext<DashboardOutletContext>();
}

const SIDEBAR_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/complaints', label: 'Complaints Inbox', icon: Inbox, end: false },
  { to: '/dashboard/analytics', label: 'Recurring & Trends', icon: BarChart3, end: false },
  { to: '/dashboard/embed', label: 'Chatbot & Embed', icon: Code2, end: false },
  { to: '/dashboard/rules', label: 'Urgency Rules', icon: SlidersHorizontal, end: false },
  { to: '/dashboard/nlp-lab', label: 'NLP Sandbox', icon: Cpu, end: false },
];

export function DashboardLayout() {
  const navigate = useNavigate();
  const {
    business,
    staff,
    loading,
    token,
    publicBusinesses,
    ensureAuthenticated,
    switchDemoBusiness,
    signOut,
  } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [eventVersion, setEventVersion] = useState(0);
  const [openCount, setOpenCount] = useState<number | null>(null);
  const [sseLive, setSseLive] = useState(false);
  const [toast, setToast] = useState<{ code: string; summary: string; id: number } | null>(null);

  useEffect(() => {
    if (!loading && !business) {
      ensureAuthenticated('kora-home');
    }
  }, [loading, business, ensureAuthenticated]);

  // Fetch badge count
  useEffect(() => {
    if (!business) return;
    api
      .listConversations({ status: 'Active', limit: '200' })
      .then((res) => setOpenCount(res.count))
      .catch(() => {});
  }, [business?.id, eventVersion]);

  // Subscribe to live SSE updates
  useEffect(() => {
    if (!business) return;
    const url = `/api/stream/${business.id}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    const es = new EventSource(url);
    es.onopen = () => setSseLive(true);
    es.onerror = () => setSseLive(false);
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data);
        if (data.type === 'connected') {
          setSseLive(true);
          return;
        }
        if (data.type === 'conversation_created' && data.payload?.conversation) {
          const c = data.payload.conversation;
          setToast({ code: c.ticket_code, summary: c.ai_summary, id: c.id });
          setTimeout(() => setToast((curr) => (curr?.id === c.id ? null : curr)), 6000);
        }
        setEventVersion((v) => v + 1);
      } catch {
        // ignore
      }
    };
    return () => {
      es.close();
      setSseLive(false);
    };
  }, [business?.id, token]);

  if (loading || !business) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center text-sm text-[#5C6166]">
        Loading business workspace...
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F3F1EB] border-r border-[#DFDCD3]">
      <div className="px-4 h-16 flex items-center justify-between border-b border-[#E2DFD7]">
        <Link to="/" onClick={() => setMobileOpen(false)}>
          <BrandLogo size="sm" />
        </Link>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-md hover:bg-[#E7E4DC]"
          onClick={() => setMobileOpen(false)}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Multi-tenant workspace switcher */}
      <div className="p-3.5 border-b border-[#E2DFD7] space-y-2">
        <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#6E7379] px-0.5">
          <span>Business workspace</span>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#256448] normal-case">
            <span className={cn('w-1.5 h-1.5 rounded-full', sseLive ? 'bg-[#256448]' : 'bg-[#B47B1A]')} />
            {sseLive ? 'Live' : '...'}
          </span>
        </div>
        <select
          value={business.slug}
          onChange={async (e) => {
            if (e.target.value === '__new__') {
              navigate('/auth?mode=register');
              setMobileOpen(false);
              return;
            }
            await switchDemoBusiness(e.target.value);
            setEventVersion((v) => v + 1);
            setMobileOpen(false);
          }}
          aria-label="Switch business workspace"
          className="w-full rounded-lg border border-[#D4D0C6] bg-white px-2.5 py-2 text-[13px] font-semibold text-[#15171A] focus:outline-none focus:border-[#173B34]"
        >
          {publicBusinesses.map((b) => (
            <option key={b.id} value={b.slug}>
              {b.name}
            </option>
          ))}
          <option value="__new__">+ Register new business...</option>
        </select>
        <div className="flex items-center justify-between text-[11px] text-[#6B7076] px-0.5">
          <span className="truncate">{business.industry}</span>
          <Link
            to="/auth?mode=register"
            onClick={() => setMobileOpen(false)}
            className="inline-flex items-center gap-0.5 text-[#173B34] font-medium hover:underline shrink-0"
          >
            <Plus className="w-3 h-3" />
            New
          </Link>
        </div>
      </div>

      {/* Navigation links */}
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto" aria-label="Dashboard sections">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13.5px] font-medium transition-colors',
                  isActive
                    ? 'bg-[#173B34] text-[#F7F6F2]'
                    : 'text-[#42474C] hover:bg-[#E8E5DC] hover:text-[#15171A]'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-[#DCECE5]' : 'text-[#63686E]')} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.label === 'Complaints Inbox' && openCount !== null && (
                    <span
                      className={cn(
                        'font-mono text-[11px] px-1.5 py-0.5 rounded tabular',
                        isActive
                          ? 'bg-white/18 text-white'
                          : 'bg-[#E5E2D9] text-[#353A3F]'
                      )}
                    >
                      {openCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}

        <div className="pt-5 mt-5 border-t border-[#E2DFD7] space-y-0.5">
          <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#787D83]">
            Demo tools
          </div>
          <Link
            to="/demo"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#42474C] hover:bg-[#E8E5DC] hover:text-[#15171A]"
          >
            <SplitSquareHorizontal className="w-4 h-4 text-[#63686E]" />
            Split-screen demo
          </Link>
          <Link
            to={`/storefront?business=${business.slug}`}
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#42474C] hover:bg-[#E8E5DC] hover:text-[#15171A]"
          >
            <Store className="w-4 h-4 text-[#63686E]" />
            Sample storefront
          </Link>
          <a
            href={`/api/sample-site/${business.slug}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-medium text-[#42474C] hover:bg-[#E8E5DC] hover:text-[#15171A]"
          >
            <span className="flex items-center gap-2.5">
              <ExternalLink className="w-4 h-4 text-[#63686E]" />
              Plain HTML embed
            </span>
          </a>
        </div>
      </nav>

      {/* Account footer */}
      <div className="p-3.5 border-t border-[#E2DFD7] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold text-[#15171A] truncate">
            {business.owner_name}
          </div>
          <div className="text-[11px] text-[#6D7278] truncate">
            {business.owner_email || 'Workspace Admin'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            signOut();
            navigate('/auth');
          }}
          title="Sign out"
          className="p-2 rounded-lg text-[#5C6166] hover:text-[#15171A] hover:bg-[#E5E2D9] transition-colors"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#15171A] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/35"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile top header */}
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-[#F7F6F2]/95 backdrop-blur border-b border-[#E2DFD7] px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg border border-[#DCD8CF] bg-white"
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <span className="text-[14px] font-semibold truncate">{business.name}</span>
          <Link
            to="/demo"
            className="text-[12px] font-semibold text-[#173B34] px-2.5 py-1 rounded bg-[#EBF2EF]"
          >
            Demo
          </Link>
        </header>

        <main className="flex-1 p-5 sm:p-7 lg:p-8 max-w-[1380px] w-full mx-auto">
          <Outlet
            context={{
              business,
              staff,
              eventVersion,
              bumpVersion: () => setEventVersion((v) => v + 1),
            }}
          />
        </main>
      </div>

      {/* Live incoming ticket toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#15171A] text-white rounded-xl p-4 shadow-2xl border border-white/10 animate-in-soft">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono text-[#99CDB9] uppercase tracking-wider">
                New incoming ticket · {toast.code}
              </div>
              <p className="text-[12.5px] text-[#E6E4DE] mt-1 line-clamp-2">{toast.summary}</p>
              <button
                type="button"
                onClick={() => {
                  const id = toast.id;
                  setToast(null);
                  navigate(`/dashboard/complaints?ticket=${id}`);
                }}
                className="mt-2 text-[12px] font-semibold text-white underline underline-offset-2"
              >
                Inspect &amp; review →
              </button>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-[#9FA4AA] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
