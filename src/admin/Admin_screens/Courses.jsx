import React, { useState, useMemo } from 'react';
import {
  Plus,
  Download,
  CheckSquare,
  AlertTriangle,
  BookOpen,
  LayoutGrid,
  Table as TableIcon,
  X,
  CheckCircle2,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { UNIVERSITY_NAMES } from '../data/catalogAdapter';
import { setCoursePublishedDb, upsertCourseDb } from '../../lib/supabaseDb';
import { isSupabaseConfigured } from '../../lib/supabaseClient';

const PROGRAMME_TYPES = ['MBA', 'MCA', 'BBA', 'BCA', 'B.Com', 'M.Com', 'BA', 'MA', 'B.Sc', 'M.Sc'];
const COURSES_PAGE_SIZE = 24;

const EMPTY_COURSE = {
  id: null,
  name: '',
  university: UNIVERSITY_NAMES[0] || '',
  session: '2026-27',
  type: 'MBA',
  duration: '24',
  feeConfirmed: false,
  feeAmount: '',
  eligibilityConfirmed: false,
  eligibilityText: '',
  emiNote: '',
  sourceUrl: '',
  studyOverview: '',
  specialisations: [],
};

export default function Courses({
  searchQuery = '',
  courses = [],
  setCourses,
  universityList = [],
  userRole = '',
}) {
  const isAdmin = ['Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'].includes(userRole);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'
  const [univFilter, setUnivFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [feeFilter, setFeeFilter] = useState('All');
  const [eligFilter, setEligFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [drawerCourse, setDrawerCourse] = useState(null);
  const [newSpecName, setNewSpecName] = useState('');
  const [toast, setToast] = useState('');
  const [saving, setSaving] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const handleTogglePublish = async (course) => {
    if (!isAdmin || !course?.id) return;
    const nextStatus = !course.isPublished;
    try {
      await setCoursePublishedDb(course.id, nextStatus);
      setCourses((prev) =>
        prev.map((c) => (c.id === course.id ? { ...c, isPublished: nextStatus } : c))
      );
      setDrawerCourse((prev) => (prev && prev.id === course.id ? { ...prev, isPublished: nextStatus } : prev));
      showToast(nextStatus ? 'Course published.' : 'Course unpublished.');
    } catch (err) {
      showToast(err?.message || 'Failed to update publication status.');
    }
  };

  const universities = useMemo(
    () =>
      [...new Set([...universityList.map((u) => u.name), ...courses.map((c) => c.university)])].sort((a, b) =>
        a.localeCompare(b)
      ),
    [universityList, courses]
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return courses.filter((c) => {
      const mQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.university.toLowerCase().includes(q) ||
        c.type.toLowerCase().includes(q);
      const mU = univFilter === 'All' || c.university === univFilter;
      const mT = typeFilter === 'All' || c.type === typeFilter;
      const mF =
        feeFilter === 'All' ||
        (feeFilter === 'Verified' && c.feeConfirmed) ||
        (feeFilter === 'Ask counsellor' && !c.feeConfirmed);
      const mE =
        eligFilter === 'All' ||
        (eligFilter === 'Verified' && c.eligibilityConfirmed) ||
        (eligFilter === 'Ask counsellor' && !c.eligibilityConfirmed);
      return mQ && mU && mT && mF && mE;
    });
  }, [courses, searchQuery, univFilter, typeFilter, feeFilter, eligFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCourses.length / COURSES_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * COURSES_PAGE_SIZE;
  const pagedCourses = filteredCourses.slice(pageStart, pageStart + COURSES_PAGE_SIZE);

  const stats = useMemo(() => {
    const total = courses.length;
    const feeVerified = courses.filter((c) => c.feeConfirmed).length;
    const eligVerified = courses.filter((c) => c.eligibilityConfirmed).length;
    const unverified = courses.filter((c) => !c.feeConfirmed || !c.eligibilityConfirmed).length;
    return { total, feeVerified, eligVerified, unverified };
  }, [courses]);

  const handleExportCsv = () => {
    const headers = ['ID', 'Programme', 'Type', 'University', 'Session', 'Duration (m)', 'Fee', 'Eligibility'];
    const rows = filteredCourses.map((c) => [
      c.id,
      c.name,
      c.type,
      c.university,
      c.session,
      c.duration,
      c.feeConfirmed ? `₹${c.feeAmount}` : 'Ask counsellor',
      c.eligibilityConfirmed ? 'Verified' : 'Ask counsellor',
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `degreechahiye-courses-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredCourses.length} programmes to CSV.`);
  };

  const handleMarkSession = () => {
    if (selectedIds.length === 0) {
      showToast('Select at least one programme first.');
      return;
    }
    setCourses((prev) =>
      prev.map((c) => (selectedIds.includes(c.id) ? { ...c, session: '2026-27' } : c))
    );
    showToast(`Marked ${selectedIds.length} programme(s) as 2026-27 session.`);
    setSelectedIds([]);
  };

  const handleJumpUnverified = () => {
    setFeeFilter('Ask counsellor');
    setEligFilter('All');
    showToast('Filtered to programmes with unverified fees ("Ask counsellor").');
  };

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    if (!drawerCourse.name.trim() || saving) return;
    setSaving(true);
    try {
      let persisted = drawerCourse;
      if (isSupabaseConfigured) {
        const savedRow = await upsertCourseDb(drawerCourse);
        if (savedRow?.id) {
          persisted = { ...drawerCourse, id: savedRow.id };
        }
      }
      if (drawerCourse.id) {
        setCourses((prev) => prev.map((c) => (c.id === drawerCourse.id ? persisted : c)));
        showToast(`Updated "${persisted.name}".`);
      } else {
        const created = isSupabaseConfigured ? persisted : { ...persisted, id: Date.now() };
        setCourses((prev) => [created, ...prev]);
        showToast(`Added "${created.name}".`);
      }
      setDrawerCourse(null);
    } catch (err) {
      showToast(err?.message || 'Failed to save course.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSpec = () => {
    if (!newSpecName.trim()) return;
    setDrawerCourse((prev) => ({
      ...prev,
      specialisations: [...prev.specialisations, { name: newSpecName.trim(), feeOverride: '', confirmed: false }],
    }));
    setNewSpecName('');
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-5">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#121943] text-white text-[12.5px] font-medium px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#F59E0B]" />
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#111842] tracking-tight">Course & Programme Management</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Manage the 10 programme types, specialisations, fees, and eligibility with strict &quot;Ask counsellor&quot; fallbacks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${
                viewMode === 'cards' ? 'bg-[#121943] text-white' : 'text-slate-600 hover:text-[#111842]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${
                viewMode === 'table' ? 'bg-[#121943] text-white' : 'text-slate-600 hover:text-[#111842]'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              Table
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => setDrawerCourse({ ...EMPTY_COURSE })}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#121943] text-white rounded-lg text-[12px] font-semibold hover:bg-[#1E275E] shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 text-[#F59E0B]" />
            Add Programme
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setFeeFilter('All');
            setEligFilter('All');
          }}
          className="bg-white rounded-xl border border-slate-200/80 p-3.5 text-left hover:border-[#121943]/30 transition-all cursor-pointer"
        >
          <p className="text-[11.5px] font-semibold text-slate-500">Total Programmes</p>
          <p className="text-[22px] font-bold text-[#111842] mt-1">{stats.total}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setFeeFilter('Verified');
            setEligFilter('All');
          }}
          className="bg-white rounded-xl border border-slate-200/80 p-3.5 text-left hover:border-emerald-300 transition-all cursor-pointer"
        >
          <p className="text-[11.5px] font-semibold text-emerald-700">Fee Verified</p>
          <p className="text-[22px] font-bold text-emerald-800 mt-1">{stats.feeVerified}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setFeeFilter('All');
            setEligFilter('Verified');
          }}
          className="bg-white rounded-xl border border-slate-200/80 p-3.5 text-left hover:border-indigo-300 transition-all cursor-pointer"
        >
          <p className="text-[11.5px] font-semibold text-indigo-700">Eligibility Verified</p>
          <p className="text-[22px] font-bold text-indigo-900 mt-1">{stats.eligVerified}</p>
        </button>
        <button
          type="button"
          onClick={handleJumpUnverified}
          className="bg-amber-50/70 rounded-xl border border-amber-200 p-3.5 text-left hover:bg-amber-100/60 transition-all cursor-pointer"
        >
          <p className="text-[11.5px] font-semibold text-amber-800">Needs &quot;Ask counsellor&quot;</p>
          <p className="text-[22px] font-bold text-amber-900 mt-1">{stats.unverified}</p>
        </button>
      </div>

      {/* Filters & Bulk Actions */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={univFilter}
            onChange={(e) => {
              setUnivFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 font-medium max-w-[240px]"
          >
            <option value="All">All Universities</option>
            {universities.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 font-medium"
          >
            <option value="All">All 10 Types</option>
            {PROGRAMME_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            value={feeFilter}
            onChange={(e) => {
              setFeeFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 font-medium"
          >
            <option value="All">All Fee Status</option>
            <option value="Verified">Verified</option>
            <option value="Ask counsellor">Ask counsellor</option>
          </select>

          <select
            value={eligFilter}
            onChange={(e) => {
              setEligFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 font-medium"
          >
            <option value="All">All Eligibility</option>
            <option value="Verified">Verified</option>
            <option value="Ask counsellor">Ask counsellor</option>
          </select>

          {(univFilter !== 'All' || typeFilter !== 'All' || feeFilter !== 'All' || eligFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setUnivFilter('All');
                setTypeFilter('All');
                setFeeFilter('All');
                setEligFilter('All');
              }}
              className="text-[12px] font-semibold text-rose-600 hover:underline px-2 py-1"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleMarkSession}
            className="flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Mark Session 2026-27
          </button>
          <button
            type="button"
            onClick={handleJumpUnverified}
            className="flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Jump to Unverified
          </button>
        </div>
      </div>

      {/* Cards or Table View */}
      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {pagedCourses.map((c) => (
            <div
              key={c.id}
              onClick={() => setDrawerCourse({ ...c })}
              className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs hover:border-[#121943]/40 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-[#121943]">
                    {c.type} · {c.duration}m
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isAdmin && c.id && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePublish(c);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                          c.isPublished
                            ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        {c.isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                    )}
                    <span className="text-[11px] font-semibold text-slate-500">{c.session}</span>
                  </div>
                </div>
                <h3 className="text-[14.5px] font-bold text-[#111842] mt-2.5">{c.name}</h3>
                <p className="text-[12px] text-slate-500 mt-0.5">{c.university}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[12px]">
                <div>
                  <span className="text-slate-400 text-[11px] block">Total Fee</span>
                  <span className={`font-bold ${c.feeConfirmed ? 'text-[#111842]' : 'text-amber-700'}`}>
                    {c.feeConfirmed ? `₹${c.feeAmount}` : 'Ask counsellor'}
                  </span>
                  {c.feeConfirmed && c.emiNote && (
                    <span className="text-[10.5px] text-emerald-700 font-medium block">{c.emiNote}</span>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-slate-400 text-[11px] block">Eligibility</span>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      c.eligibilityConfirmed ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {c.eligibilityConfirmed ? 'Verified' : 'Ask counsellor'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                  <th className="p-3 w-8">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === filteredCourses.length && filteredCourses.length > 0}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? filteredCourses.map((c) => c.id) : [])
                      }
                    />
                  </th>
                  <th className="p-3">Programme</th>
                  <th className="p-3">University</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Fee</th>
                  <th className="p-3">Eligibility</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedCourses.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c.id)}
                        onChange={() => toggleSelect(c.id)}
                      />
                    </td>
                    <td className="p-3 font-bold text-[#111842]">{c.name}</td>
                    <td className="p-3 text-slate-600">{c.university}</td>
                    <td className="p-3">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {c.type}
                      </span>
                    </td>
                    <td className={`p-3 font-semibold ${c.feeConfirmed ? 'text-[#111842]' : 'text-amber-700'}`}>
                      {c.feeConfirmed ? `₹${c.feeAmount}` : 'Ask counsellor'}
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          c.eligibilityConfirmed ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {c.eligibilityConfirmed ? 'Verified' : 'Ask counsellor'}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDrawerCourse({ ...c })}
                        className="text-[12px] font-semibold text-[#121943] hover:underline"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Bar */}
      {filteredCourses.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200/80 px-4 py-3 flex items-center justify-between text-[12px] text-slate-500">
          <span>
            Showing {pageStart + 1}-{Math.min(pageStart + COURSES_PAGE_SIZE, filteredCourses.length)} of{' '}
            {filteredCourses.length} programmes
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-600 font-medium"
            >
              Previous
            </button>
            <span className="px-2 font-semibold text-[#111842]">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-600 font-medium"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Slide-Over Programme Editor Drawer */}
      {drawerCourse && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveCourse}
            className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#121943] text-white">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#F59E0B]" />
                <h2 className="text-[16px] font-bold">
                  {drawerCourse.id ? 'Edit Programme' : 'Add New Programme'}
                </h2>
              </div>
              <button type="button" onClick={() => setDrawerCourse(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto scroll-smooth p-6 space-y-5 bg-[#F8FAFC] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300/80">
              {/* Core Mapping */}
              <div className="bg-white rounded-xl p-4 border border-slate-200/80 space-y-3">
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-500">Core Mapping</h3>
                <input
                  required
                  placeholder="Official Programme Name *"
                  value={drawerCourse.name}
                  onChange={(e) => setDrawerCourse({ ...drawerCourse, name: e.target.value })}
                  className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={drawerCourse.university}
                    onChange={(e) => setDrawerCourse({ ...drawerCourse, university: e.target.value })}
                    className="w-full text-[12.5px] border border-slate-200 rounded-lg px-3 py-2 bg-white"
                  >
                    {universities.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                  <select
                    value={drawerCourse.type}
                    onChange={(e) => setDrawerCourse({ ...drawerCourse, type: e.target.value })}
                    className="w-full text-[12.5px] border border-slate-200 rounded-lg px-3 py-2 bg-white"
                  >
                    {PROGRAMME_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    placeholder="Session (2026-27)"
                    value={drawerCourse.session}
                    onChange={(e) => setDrawerCourse({ ...drawerCourse, session: e.target.value })}
                    className="w-full text-[12.5px] border border-slate-200 rounded-lg px-3 py-2"
                  />
                  <input
                    placeholder="Duration (months)"
                    value={drawerCourse.duration}
                    onChange={(e) => setDrawerCourse({ ...drawerCourse, duration: e.target.value })}
                    className="w-full text-[12.5px] border border-slate-200 rounded-lg px-3 py-2"
                  />
                </div>
              </div>

              {/* Zero-Guesswork Fees & Eligibility */}
              <div className="bg-white rounded-xl p-4 border border-slate-200/80 space-y-3">
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-500">
                  Fees & Eligibility (Zero-Guesswork Rule)
                </h3>
                <div className="flex items-center gap-3">
                  <input
                    placeholder="Total Fee (₹)"
                    value={drawerCourse.feeAmount}
                    onChange={(e) => setDrawerCourse({ ...drawerCourse, feeAmount: e.target.value })}
                    className="flex-1 text-[12.5px] border border-slate-200 rounded-lg px-3 py-2"
                  />
                  <label className="flex items-center gap-2 text-[12px] font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={drawerCourse.feeConfirmed}
                      onChange={(e) => setDrawerCourse({ ...drawerCourse, feeConfirmed: e.target.checked })}
                    />
                    Fee Confirmed
                  </label>
                </div>
                <input
                  placeholder="Optional EMI / Semester note (e.g., ₹6,667/mo No-Cost EMI)"
                  value={drawerCourse.emiNote || ''}
                  onChange={(e) => setDrawerCourse({ ...drawerCourse, emiNote: e.target.value })}
                  className="w-full text-[12px] border border-slate-200 rounded-lg px-3 py-1.5"
                />
                <textarea
                  rows={2}
                  placeholder="Eligibility summary..."
                  value={drawerCourse.eligibilityText}
                  onChange={(e) => setDrawerCourse({ ...drawerCourse, eligibilityText: e.target.value })}
                  className="w-full text-[12.5px] border border-slate-200 rounded-lg px-3 py-2"
                />
                <label className="flex items-center gap-2 text-[12px] font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={drawerCourse.eligibilityConfirmed}
                    onChange={(e) =>
                      setDrawerCourse({ ...drawerCourse, eligibilityConfirmed: e.target.checked })
                    }
                  />
                  Eligibility Confirmed (unchecked shows &quot;Ask counsellor&quot;)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    placeholder="Source URL / Brochure note"
                    value={drawerCourse.sourceUrl}
                    onChange={(e) => setDrawerCourse({ ...drawerCourse, sourceUrl: e.target.value })}
                    className="flex-1 text-[12px] border border-slate-200 rounded-lg px-3 py-1.5"
                  />
                  {drawerCourse.sourceUrl && (
                    <a
                      href={drawerCourse.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 text-[#121943] hover:bg-slate-100 rounded-lg"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>

              {/* Specialisations */}
              <div className="bg-white rounded-xl p-4 border border-slate-200/80 space-y-3">
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-500">
                  Specialisations ({drawerCourse.specialisations.length})
                </h3>
                <div className="space-y-2">
                  {drawerCourse.specialisations.map((spec, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 bg-slate-50 p-2 rounded-lg text-[12px]">
                      <span className="font-semibold text-[#111842]">{spec.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDrawerCourse((prev) => ({
                            ...prev,
                            specialisations: prev.specialisations.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    placeholder="Add specialisation..."
                    value={newSpecName}
                    onChange={(e) => setNewSpecName(e.target.value)}
                    className="flex-1 text-[12px] border border-slate-200 rounded-lg px-3 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={handleAddSpec}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12px] font-semibold rounded-lg"
                  >
                    + Add
                  </button>
                </div>
              </div>

              {/* What You Will Study */}
              <div className="bg-white rounded-xl p-4 border border-slate-200/80 space-y-2">
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-500">
                  What You Will Study
                </h3>
                <textarea
                  rows={3}
                  placeholder="Plain-language curriculum/subject overview..."
                  value={drawerCourse.studyOverview}
                  onChange={(e) => setDrawerCourse({ ...drawerCourse, studyOverview: e.target.value })}
                  className="w-full text-[12.5px] border border-slate-200 rounded-lg px-3 py-2"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-white flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDrawerCourse(null)}
                className="px-4 py-2 text-[12px] font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#121943] text-white text-[12px] font-semibold rounded-lg hover:bg-[#1E275E]"
              >
                Save Programme
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

