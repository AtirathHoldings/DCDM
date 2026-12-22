import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import dcdmLogo from '../../assets/logo.jpg';
import {
  Home,
  Landmark,
  BookOpen,
  FileText,
  Users,
  MessageSquareQuote,
  TrendingUp,
  UserCheck,
  BarChart2,
  Shield,
  Calendar,
  Search,
  Bell,
  ChevronDown,
  AlertCircle,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Database,
} from 'lucide-react';
import { getAdminSessionUser, isAdminOrSuperAdmin } from '../data/counsellorsData';
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient';
import { clearTabSessionActive } from '../../lib/sessionGuard';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'universities', label: 'Universities', icon: Landmark },
  { id: 'courses', label: 'Courses & Programmes', icon: BookOpen },
  { id: 'content', label: 'Content & Notices', icon: FileText },
  { id: 'enquiries', label: 'Student Enquiries', icon: Users },
  { id: 'reviews', label: 'Student Reviews', icon: MessageSquareQuote },
  { id: 'crm', label: 'CRM & Leads', icon: TrendingUp },
  { id: 'counsellors', label: 'Counsellor Management', icon: UserCheck, adminOnly: true },
  { id: 'reports', label: 'Reports & Exports', icon: BarChart2 },
  { id: 'roles', label: 'Roles & Team', icon: Shield, adminOnly: true },
];

export default function Layout({
  activePage,
  onNavigate,
  searchQuery,
  onSearchChange,
  leads = [],
  universities = [],
  courses = [],
  enquiries = [],
  reviews = [],
  counsellors = [],
  currentUser,
  currentUserRole,
  dbStatus = 'local',
  dbError = '',
  children,
}) {
  const navigate = useNavigate();
  const [showNotifs, setShowNotifs] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState([]);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('dc_admin_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [fallbackUser] = useState(getAdminSessionUser);
  const adminUser = currentUser || fallbackUser;

  const notifications = useMemo(() => {
    const items = [];
    for (const l of leads) {
      if (l.followUpWindow === 'Overdue' && l.stage !== 'Converted' && l.stage !== 'Lost') {
        const id = `lead-${l.id}`;
        items.push({
          id,
          title: `Overdue follow-up: ${l.name}`,
          desc: `${l.targetDegree} · ${l.university}`,
          time: l.counsellor,
          target: 'crm',
          leadId: l.id,
          unread: !readNotifIds.includes(id),
        });
      }
    }
    for (const e of enquiries) {
      if (e.status === 'Unread') {
        const id = `enq-${e.id}`;
        items.push({
          id,
          title: `Unread enquiry: ${e.student}`,
          desc: `${e.course} · ${e.university}`,
          time: e.timestamp || 'Just now',
          target: 'enquiries',
          unread: !readNotifIds.includes(id),
        });
      }
    }
    for (const r of reviews) {
      if (r.status === 'Pending' || r.status === 'Flagged') {
        const id = `rev-${r.id}`;
        items.push({
          id,
          title: r.status === 'Flagged' ? `Flagged review: ${r.name}` : `Pending review: ${r.name}`,
          desc: `${r.university} · ${r.rating}★`,
          time: r.status,
          target: 'reviews',
          unread: !readNotifIds.includes(id),
        });
      }
    }
    const unverifiedCoursesCount = courses.filter((c) => !c.feeConfirmed || !c.eligibilityConfirmed).length;
    if (unverifiedCoursesCount > 0) {
      const id = `crs-unverified-${unverifiedCoursesCount}`;
      items.push({
        id,
        title: `${unverifiedCoursesCount} programme fields unverified`,
        desc: '"Ask counsellor" fallback active in Courses',
        time: 'Audit',
        target: 'courses',
        unread: !readNotifIds.includes(id),
      });
    }
    return items.slice(0, 8);
  }, [leads, enquiries, reviews, courses, readNotifIds]);

  useEffect(() => {
    try {
      localStorage.setItem('dc_admin_sidebar_collapsed', collapsed ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }, [collapsed]);
  const effectiveRole = currentUserRole || adminUser.role;
  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || isAdminOrSuperAdmin(effectiveRole)
  );
  const avatarInitial = (adminUser.name || 'A').trim().charAt(0).toUpperCase();
  const dropdownRef = useRef(null);
  const searchRef = useRef(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowNotifs(false);
        setShowProfile(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotifClick = (notif) => {
    setReadNotifIds((prev) => (prev.includes(notif.id) ? prev : [...prev, notif.id]));
    setShowNotifs(false);
    onNavigate(notif.target, notif);
  };

  const markAllRead = () => {
    setReadNotifIds((prev) => [...new Set([...prev, ...notifications.map((n) => n.id)])]);
  };
  return (
    <div className="min-h-screen bg-[#F6F7FB] text-[#111842] overflow-x-clip">
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      {/* Sidebar - Exact 1st image design */}
      <aside
        className={`w-[240px] ${collapsed ? 'lg:w-[72px]' : 'lg:w-[240px]'} bg-[#121943] text-white flex flex-col justify-between fixed top-0 left-0 z-50 h-screen overflow-y-auto overflow-x-hidden select-none transition-all duration-200 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div>
          {/* Brand Logo */}
          <div className={`pt-5 pb-6 flex items-center ${collapsed ? 'px-4 lg:justify-center lg:px-2' : 'px-5'}`}>
            <button
              onClick={() => navigate('/')}
              title="Back to public website"
              className="flex items-center gap-2.5 text-left group focus:outline-none cursor-pointer min-w-0"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 transition-transform group-hover:scale-105 flex items-center justify-center" style={{ width: 36, height: 36, borderRadius: '50%', overflow: 'hidden', flexShrink: 0 }}>
                <img src={dcdmLogo} alt="DCDM Logo" width={36} height={36} className="w-full h-full object-cover scale-[1.18]" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <span className={`text-[20px] font-extrabold tracking-tight leading-none ${collapsed ? 'lg:hidden' : ''}`}>
                <span className="text-white">Degree</span>
                <span className="text-[#F5B942]">Chahiye</span>
              </span>
            </button>
          </div>

          {/* Navigation */}
          <nav className={`space-y-1 ${collapsed ? 'px-3 lg:px-2' : 'px-3'}`}>
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => { onNavigate(item.id); setMobileOpen(false); }}
                  title={collapsed ? item.label : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors text-left cursor-pointer ${
                    collapsed ? 'lg:justify-center lg:px-2' : ''
                  } ${
                    isActive
                      ? 'bg-[#222B63] text-white shadow-sm'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#F59E0B]' : 'text-slate-300'
                    }`}
                  />
                  <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Motto Card */}
        <div className={collapsed ? 'p-3.5 lg:p-2.5' : 'p-3.5'}>
          <div className={`bg-[#1B2459] rounded-xl text-center relative overflow-hidden border border-white/5 ${collapsed ? 'p-4 lg:p-2.5' : 'p-4'}`}>
            <div className={`flex justify-center ${collapsed ? 'mb-2 lg:mb-0' : 'mb-2'}`}>
              <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center" style={{ width: 32, height: 32, borderRadius: '50%', overflow: 'hidden' }}>
                <img src={dcdmLogo} alt="DCDM Logo" width={32} height={32} className="w-full h-full object-cover scale-[1.18]" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
            </div>
            <p className={`text-[12px] font-medium leading-snug text-slate-200 ${collapsed ? 'lg:hidden' : ''}`}>
              Empowering Students, Building Better Futures
            </p>
            <div className={`mt-3 mx-auto w-16 h-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 ${collapsed ? 'lg:hidden' : ''}`} />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${collapsed ? 'lg:pl-[72px]' : 'lg:pl-[240px]'}`}>
        {/* Topbar */}
        <header className="h-14 bg-white border-b border-slate-200/80 px-4 lg:px-6 flex items-center justify-between gap-2 sticky top-0 z-20">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-[#111842] hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
            {/* Left: UGC-DEB Pill & DB Status */}
            <div className="flex items-center gap-1.5 sm:gap-2 bg-[#FEF3C7]/75 border border-[#FDE68A] text-[#92400E] px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-[12px] font-semibold whitespace-nowrap">
              <Calendar className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
              <span>UGC-DEB · 2026-27</span>
              <AlertCircle className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]/20 shrink-0 hidden sm:block" />
            </div>
            <span
              title={dbError || undefined}
              className={`hidden xl:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
                dbStatus === 'connected'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : dbStatus === 'syncing'
                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                  : dbStatus === 'error'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <Database className="w-3 h-3" />
              {dbStatus === 'connected'
                ? 'Database Connected'
                : dbStatus === 'syncing'
                ? 'Syncing DB...'
                : dbStatus === 'error'
                ? 'DB Error'
                : 'Local Mode'}
            </span>
          </div>

          {/* Center: Global Search */}
          <div className="hidden md:block flex-1 max-w-md mx-6 relative" ref={searchRef}>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery || ''}
                onFocus={() => setShowSearchDropdown(true)}
                onChange={(e) => {
                  onSearchChange?.(e.target.value);
                  setShowSearchDropdown(true);
                }}
                placeholder="Search by Lead, University or Course..."
                className="w-full bg-slate-50 border border-slate-200 rounded-full pl-9 pr-8 py-1.5 text-[12.5px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943]/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange?.('');
                    setShowSearchDropdown(false);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-[12px] font-bold"
                  aria-label="Clear search"
                >
                  ×
                </button>
              )}
            </div>

            {showSearchDropdown && (searchQuery || '').trim().length > 0 && (() => {
              const q = searchQuery.toLowerCase();
              const matchedLeads = leads.filter(
                (l) => l.name.toLowerCase().includes(q) || l.targetDegree.toLowerCase().includes(q)
              ).slice(0, 3);
              const matchedEnquiries = enquiries.filter(
                (e) => e.student.toLowerCase().includes(q) || e.course.toLowerCase().includes(q)
              ).slice(0, 2);
              const matchedUnis = universities.filter((u) => u.name.toLowerCase().includes(q)).slice(0, 3);
              const matchedCourses = courses.filter(
                (c) => c.name.toLowerCase().includes(q) || c.university.toLowerCase().includes(q)
              ).slice(0, 3);
              const matchedReviews = reviews.filter(
                (r) => r.name.toLowerCase().includes(q) || r.university.toLowerCase().includes(q)
              ).slice(0, 2);
              const matchedCounsellors = isAdminOrSuperAdmin(effectiveRole)
                ? counsellors.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 2)
                : [];
              const hasResults =
                matchedLeads.length > 0 ||
                matchedEnquiries.length > 0 ||
                matchedUnis.length > 0 ||
                matchedCourses.length > 0 ||
                matchedReviews.length > 0 ||
                matchedCounsellors.length > 0;

              return (
                <div className="absolute left-0 right-0 mt-2 bg-white rounded-xl border border-slate-200 shadow-xl z-50 overflow-hidden max-h-80 overflow-y-auto">
                  {!hasResults ? (
                    <div className="p-4 text-center text-[12px] text-slate-500">
                      No matching leads, enquiries, universities, courses, or reviews found.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {matchedLeads.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            onNavigate('crm');
                            setShowSearchDropdown(false);
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <p className="text-[12.5px] font-semibold text-[#111842]">{l.name}</p>
                            <p className="text-[11px] text-slate-500">{l.targetDegree} · {l.university}</p>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-[#121943]">
                            Lead
                          </span>
                        </button>
                      ))}
                      {matchedEnquiries.map((e) => (
                        <button
                          key={`enq-${e.id}`}
                          type="button"
                          onClick={() => {
                            onNavigate('enquiries');
                            setShowSearchDropdown(false);
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <p className="text-[12.5px] font-semibold text-[#111842]">{e.student}</p>
                            <p className="text-[11px] text-slate-500">{e.course} · {e.university}</p>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-700">
                            Enquiry
                          </span>
                        </button>
                      ))}
                      {matchedUnis.map((u) => (
                        <button
                          key={`uni-${u.id}`}
                          type="button"
                          onClick={() => {
                            onNavigate('universities');
                            setShowSearchDropdown(false);
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <p className="text-[12.5px] font-semibold text-[#111842]">{u.name}</p>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                            University
                          </span>
                        </button>
                      ))}
                      {matchedCourses.map((c) => (
                        <button
                          key={`crs-${c.id}`}
                          type="button"
                          onClick={() => {
                            onNavigate('courses');
                            setShowSearchDropdown(false);
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <p className="text-[12.5px] font-semibold text-[#111842]">{c.name}</p>
                            <p className="text-[11px] text-slate-500">{c.university}</p>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800">
                            Course
                          </span>
                        </button>
                      ))}
                      {matchedReviews.map((r) => (
                        <button
                          key={`rev-${r.id}`}
                          type="button"
                          onClick={() => {
                            onNavigate('reviews');
                            setShowSearchDropdown(false);
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <p className="text-[12.5px] font-semibold text-[#111842]">{r.name}</p>
                            <p className="text-[11px] text-slate-500">{r.university} · {r.status}</p>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-700">
                            Review
                          </span>
                        </button>
                      ))}
                      {matchedCounsellors.map((c) => (
                        <button
                          key={`cns-${c.id}`}
                          type="button"
                          onClick={() => {
                            onNavigate('counsellors');
                            setShowSearchDropdown(false);
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <p className="text-[12.5px] font-semibold text-[#111842]">{c.name}</p>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            Counsellor
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Right: Notifications & Profile */}
          <div className="flex items-center gap-4 relative" ref={dropdownRef}>
            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifs((v) => !v);
                  setShowProfile(false);
                }}
                className="relative p-1.5 text-slate-600 hover:text-[#121943] transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[#111842]">
                      Notifications ({unreadCount})
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-[11px] font-semibold text-[#121943] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => handleNotifClick(n)}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-2.5 ${
                          n.unread ? 'bg-indigo-50/40' : ''
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                            n.unread ? 'bg-[#F59E0B]' : 'bg-slate-300'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-semibold text-[#111842] truncate">{n.title}</p>
                          <p className="text-[11.5px] text-slate-500 truncate">{n.desc}</p>
                          <p className="text-[10.5px] text-slate-400 mt-0.5">{n.time}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfile((v) => !v);
                  setShowNotifs(false);
                }}
                className="flex items-center gap-2 text-[13px] font-medium text-slate-700 hover:text-[#121943] cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-[#121943] text-white text-[12px] font-semibold flex items-center justify-center">
                  {avatarInitial}
                </div>
                <span>{adminUser.name}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showProfile ? 'rotate-180' : ''}`} />
              </button>

              {showProfile && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-slate-200 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                    <p className="text-[13px] font-bold text-[#111842]">{adminUser.name}</p>
                    <p className="text-[11px] text-slate-500">{adminUser.email}</p>
                  </div>
                  <div className="py-1.5">
                    {['Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'].includes(currentUser?.role) && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfile(false);
                          onNavigate('roles');
                        }}
                        className="w-full text-left px-4 py-2 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 hover:text-[#111842]"
                      >
                        Roles &amp; Team (RBAC)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfile(false);
                        onNavigate('reports');
                      }}
                      className="w-full text-left px-4 py-2 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 hover:text-[#111842]"
                    >
                      Reports &amp; Exports
                    </button>
                  </div>
                  <div className="border-t border-slate-100 py-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfile(false);
                        onNavigate('dashboard');
                      }}
                      className="w-full text-left px-4 py-2 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Reset Session View
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setShowProfile(false);
                        try {
                          if (isSupabaseConfigured && supabase) {
                            await supabase.auth.signOut();
                          }
                        } catch {
                          // Ignore signOut errors before clearing local session state
                        }
                        clearTabSessionActive({ clearSupabaseAuth: true });
                        navigate('/');
                      }}
                      className="w-full text-left px-4 py-2 text-[12.5px] font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6 w-full max-w-full overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}
