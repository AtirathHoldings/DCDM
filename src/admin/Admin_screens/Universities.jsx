import React, { useState, useMemo } from 'react';
import {
  Download,
  Plus,
  Search,
  ChevronDown,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import EditUniversityDrawer from '../components/EditUniversityDrawer';
import { UNIVERSITY_STATES, UNIVERSITY_TYPES } from '../data/catalogAdapter';

const PAGE_SIZE = 15;

export default function Universities({
  searchQuery = '',
  universities = [],
  courses = [],
  onSaveUniversity,
}) {
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('All States');
  const [typeFilter, setTypeFilter] = useState('All University Types');
  const [ugcFilter, setUgcFilter] = useState('UGC-DEB 2026-27 Status');
  const [naacFilter, setNaacFilter] = useState('NAAC Verification Status');
  const [editingUni, setEditingUni] = useState(null);
  const [previewUni, setPreviewUni] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  const courseCounts = useMemo(() => {
    const map = {};
    for (const c of courses) {
      map[c.university] = (map[c.university] || 0) + 1;
    }
    return map;
  }, [courses]);

  const enrichedUniversities = useMemo(() => {
    return universities.map((u) => ({
      ...u,
      activeCourses: courseCounts[u.name] !== undefined ? courseCounts[u.name] : u.activeCourses,
    }));
  }, [universities, courseCounts]);

  const effectiveSearch = search || searchQuery;

  const filtered = useMemo(() => {
    const q = effectiveSearch.toLowerCase();
    return enrichedUniversities.filter((u) => {
      const matchSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.slug.toLowerCase().includes(q) ||
        u.state.toLowerCase().includes(q);
      const matchState = stateFilter === 'All States' || u.state === stateFilter;
      const matchType = typeFilter === 'All University Types' || u.type === typeFilter;
      const matchUgc =
        ugcFilter === 'UGC-DEB 2026-27 Status' || u.ugcStatus === ugcFilter;
      const matchNaac =
        naacFilter === 'NAAC Verification Status' || u.naacBadge === naacFilter;
      return matchSearch && matchState && matchType && matchUgc && matchNaac;
    });
  }, [enrichedUniversities, effectiveSearch, stateFilter, typeFilter, ugcFilter, naacFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pagedUniversities = filtered.slice(startIndex, startIndex + PAGE_SIZE);

  const visiblePages = useMemo(() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const start = Math.max(1, Math.min(safePage - 2, totalPages - 4));
    return Array.from({ length: 5 }, (_, i) => start + i);
  }, [totalPages, safePage]);

  const handleSave = (saved) => {
    onSaveUniversity?.(saved, editingUni?.isNew ? null : editingUni?.name);
    setEditingUni(null);
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Name', 'Official Name', 'Type', 'State', 'UGC-DEB Status', 'NIRF', 'NAAC Grade', 'NAAC Verification', 'Active Courses', 'Portal URL'];
    const rows = filtered.map((u) => [
      u.id,
      u.name,
      u.officialName || u.name,
      u.type,
      u.state,
      u.ugcStatus,
      u.nirf,
      u.naacGrade,
      u.naacBadge,
      u.activeCourses,
      u.portalUrl || '',
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `degreechahiye-universities-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#111842] tracking-tight">
            University Management
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Manage UGC-DEB 2026-27 entitlements, NAAC/NIRF verifications, and public university
            profiles across {universities.length} institutions.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setEditingUni({ isNew: true })}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C246B] hover:bg-[#121943] text-white text-[12.5px] font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add University
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3 flex flex-wrap items-center gap-2.5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search university name..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-[12.5px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/15"
          />
        </div>

        {[
          {
            value: stateFilter,
            onChange: (val) => {
              setStateFilter(val);
              setCurrentPage(1);
            },
            options: ['All States', ...UNIVERSITY_STATES],
          },
          {
            value: typeFilter,
            onChange: (val) => {
              setTypeFilter(val);
              setCurrentPage(1);
            },
            options: ['All University Types', ...UNIVERSITY_TYPES],
          },
          {
            value: ugcFilter,
            onChange: (val) => {
              setUgcFilter(val);
              setCurrentPage(1);
            },
            options: ['UGC-DEB 2026-27 Status', 'Verified Entitled', 'Needs Verification'],
          },
          {
            value: naacFilter,
            onChange: (val) => {
              setNaacFilter(val);
              setCurrentPage(1);
            },
            options: ['NAAC Verification Status', 'Verified', 'As Stated'],
          },
        ].map((sel, idx) => (
          <div key={idx} className="relative">
            <select
              value={sel.value}
              onChange={(e) => sel.onChange(e.target.value)}
              className="appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-1.5 text-[12.5px] font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/15"
            >
              {sel.options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        ))}
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
                <th className="py-3 px-4">University Name</th>
                <th className="py-3 px-4">Type &amp; State</th>
                <th className="py-3 px-4">UGC-DEB 2026-27 Status</th>
                <th className="py-3 px-4">NIRF 2025 (University)</th>
                <th className="py-3 px-4">NAAC Grade &amp; Badge</th>
                <th className="py-3 px-4 text-center">Active Courses</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[12.5px]">
              {pagedUniversities.map((uni) => (
                <tr key={uni.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      {uni.logoUrl ? (
                        <img
                          src={uni.logoUrl}
                          alt={uni.name}
                          className="w-9 h-9 rounded-lg object-contain border border-slate-200 bg-white p-0.5 shrink-0"
                        />
                      ) : (
                        <div
                          className={`w-9 h-9 rounded-lg font-bold text-[12px] flex items-center justify-center shrink-0 ${uni.codeBg}`}
                        >
                          {uni.code}
                        </div>
                      )}
                      <div>
                        <div className="font-bold text-[#111842] leading-snug">{uni.name}</div>
                        <div className="text-[11px] text-slate-400">{uni.slug}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-[#111842]">{uni.type}</div>
                    <div className="text-[11.5px] text-slate-500">{uni.state}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    {uni.ugcStatus === 'Verified Entitled' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-[#1C246B] text-[11px] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#262B8C]" />
                        Verified Entitled
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] text-[11px] font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" />
                        Needs Verification
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-[#111842]">{uni.nirf}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        uni.naacBadge === 'Verified'
                          ? 'bg-indigo-50 text-[#1C246B]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {uni.naacGrade} · {uni.naacBadge}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center font-bold text-[#111842]">
                    {uni.activeCourses}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingUni(uni)}
                        className="bg-[#1C246B] hover:bg-[#121943] text-white text-[11.5px] font-semibold px-3 py-1.5 rounded-md transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewUni(uni)}
                        className="border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11.5px] font-semibold px-3 py-1.5 rounded-md transition-colors cursor-pointer"
                      >
                        Preview
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {pagedUniversities.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No universities match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-[12px] text-slate-500">
          <span>
            {filtered.length === 0
              ? 'Showing 0 universities'
              : `Showing ${startIndex + 1}-${Math.min(startIndex + PAGE_SIZE, filtered.length)} of ${filtered.length} universities`}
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
            {visiblePages.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setCurrentPage(p)}
                className={`w-7 h-7 rounded-md font-semibold text-[12px] ${
                  safePage === p
                    ? 'bg-[#1C246B] text-white'
                    : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {p}
              </button>
            ))}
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
      </div>

      {/* Slide-Over Edit University Drawer */}
      <EditUniversityDrawer
        university={editingUni}
        isOpen={Boolean(editingUni)}
        onClose={() => setEditingUni(null)}
        onSave={handleSave}
      />

      {/* Public Page Preview Modal */}
      {previewUni && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="bg-[#121943] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <span className="text-[10.5px] uppercase tracking-wider font-bold text-[#F59E0B]">
                  Student-Facing Preview
                </span>
                <h3 className="text-[17px] font-bold mt-0.5">{previewUni.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewUni(null)}
                className="text-slate-300 hover:text-white text-[13px] font-semibold"
              >
                Close
              </button>
            </div>
            <div className="p-6 space-y-4 text-[13px]">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                <div>
                  <span className="text-[11px] text-slate-500 block">University Type</span>
                  <span className="font-bold text-[#111842]">{previewUni.type}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">State</span>
                  <span className="font-bold text-[#111842]">{previewUni.state}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">UGC-DEB (2026-27)</span>
                  <span className="font-bold text-emerald-700">{previewUni.ugcStatus}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">NAAC / NIRF</span>
                  <span className="font-bold text-[#111842]">
                    {previewUni.naacGrade} · NIRF {previewUni.nirf}
                  </span>
                </div>
              </div>
              <p className="text-[12px] text-slate-600 bg-amber-50 border border-amber-200 rounded-lg p-3">
                <strong>Student Notice:</strong> Please verify programme &amp; 2026-27 session approval on{' '}
                <span className="underline">deb.ugc.ac.in</span> before paying fees.
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPreviewUni(null)}
                  className="px-4 py-2 text-[12px] font-semibold text-slate-600"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const u = previewUni;
                    setPreviewUni(null);
                    setEditingUni(u);
                  }}
                  className="px-4 py-2 bg-[#121943] text-white text-[12px] font-semibold rounded-lg"
                >
                  Edit University
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
