import React, { useState, useMemo } from 'react';
import {
  Download,
  FileSpreadsheet,
  Users,
  AlertTriangle,
  TrendingUp,
  ExternalLink,
} from 'lucide-react';

function downloadCsv(filename, headers, rows) {
  const csv = [headers, ...rows]
    .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsExports({
  leads = [],
  universities = [],
  courses = [],
  reviews = [],
  counsellorNames = [],
  onNavigate,
}) {
  const [dateRange, setDateRange] = useState('Last 30 Days');
  const [counsellorFilter, setCounsellorFilter] = useState('All');
  const [stageFilter, setStageFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');

  const auditItems = useMemo(() => {
    const items = [];
    for (const u of universities) {
      if (u.ugcStatus !== 'Verified Entitled' || u.naacBadge !== 'Verified') {
        items.push({
          id: `UNI-${u.id}`,
          type: u.ugcStatus !== 'Verified Entitled' ? 'UGC-DEB Flag' : 'NAAC Flag',
          entity: u.name,
          issue:
            u.ugcStatus !== 'Verified Entitled'
              ? 'UGC-DEB 2026-27 entitlement marked Needs Verification'
              : 'NAAC accreditation marked As Stated (pending proof)',
          severity: u.ugcStatus !== 'Verified Entitled' ? 'High' : 'Medium',
          target: 'universities',
        });
      }
    }
    for (const c of courses) {
      if (!c.feeConfirmed || !c.eligibilityConfirmed) {
        items.push({
          id: `CRS-${c.id}`,
          type: !c.feeConfirmed ? 'Course Fee' : 'Eligibility',
          entity: `${c.university} — ${c.name}`,
          issue: !c.feeConfirmed
            ? 'Fee marked unverified ("Ask counsellor" fallback active)'
            : 'Eligibility requirement awaiting verification',
          severity: !c.feeConfirmed ? 'High' : 'Medium',
          target: 'courses',
        });
      }
    }
    for (const r of reviews) {
      if (r.status === 'Flagged') {
        items.push({
          id: `REV-${r.id}`,
          type: 'Review Shield',
          entity: `${r.name} — ${r.university}`,
          issue: r.flaggedReason || 'Flagged suspicious review awaiting admin decision',
          severity: 'High',
          target: 'reviews',
        });
      }
    }
    return items;
  }, [universities, courses, reviews]);

  const allCounsellorOptions = useMemo(() => {
    const fromLeads = leads.map((l) => l.counsellor).filter(Boolean);
    return [...new Set([...counsellorNames, ...fromLeads])];
  }, [counsellorNames, leads]);

  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      const mC = counsellorFilter === 'All' || l.counsellor === counsellorFilter;
      const mSt = stageFilter === 'All' || l.stage === stageFilter;
      const mSo = sourceFilter === 'All' || l.source === sourceFilter;
      return mC && mSt && mSo;
    });
  }, [leads, counsellorFilter, stageFilter, sourceFilter]);

  const counsellorStats = useMemo(() => {
    const map = {};
    leads.forEach((l) => {
      if (!map[l.counsellor]) {
        map[l.counsellor] = { name: l.counsellor, total: 0, overdue: 0, converted: 0, lost: 0 };
      }
      map[l.counsellor].total += 1;
      if (l.followUpWindow === 'Overdue') map[l.counsellor].overdue += 1;
      if (l.stage === 'Converted') map[l.counsellor].converted += 1;
      if (l.stage === 'Lost') map[l.counsellor].lost += 1;
    });
    return Object.values(map);
  }, [leads]);

  const handleExportLeads = () => {
    downloadCsv(
      `lead-conversion-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Lead ID', 'Student Name', 'Phone', 'Target Degree', 'University', 'Stage', 'Counsellor', 'Source'],
      filteredLeads.map((l) => [l.id, l.name, l.phone, l.targetDegree, l.university, l.stage, l.counsellor, l.source])
    );
  };

  const handleExportCounsellors = () => {
    downloadCsv(
      `counsellor-activity-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Counsellor', 'Leads Handled', 'Overdue Follow-ups', 'Converted', 'Lost'],
      counsellorStats.map((c) => [c.name, c.total, c.overdue, c.converted, c.lost])
    );
  };

  const handleExportAudit = () => {
    downloadCsv(
      `data-verification-audit-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Audit ID', 'Type', 'Entity', 'Issue', 'Severity'],
      auditItems.map((a) => [a.id, a.type, a.entity, a.issue, a.severity])
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-bold text-[#111842] tracking-tight">Reports & Exports</h1>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Clean exportable data, conversion visibility, and UGC-DEB verification audits for leadership and counselling teams.
        </p>
      </div>

      {/* Report Card 1: Lead & Conversion Report */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center text-[#121943]">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-[#111842]">Lead & Conversion Report</h2>
              <p className="text-[12px] text-slate-500">Filter by date, counsellor, stage, and ad source</p>
            </div>
          </div>
          <button
            onClick={handleExportLeads}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#121943] text-white rounded-lg text-[12px] font-semibold hover:bg-[#1E275E]"
          >
            <Download className="w-3.5 h-3.5 text-[#F59E0B]" />
            Download CSV
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-3 py-2 bg-slate-50"
          >
            <option>Last 7 Days</option>
            <option>Last 30 Days</option>
            <option>2026-27 Session</option>
          </select>
          <select
            value={counsellorFilter}
            onChange={(e) => setCounsellorFilter(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-3 py-2 bg-slate-50"
          >
            <option value="All">All Counsellors</option>
            {allCounsellorOptions.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-3 py-2 bg-slate-50"
          >
            <option value="All">All Stages</option>
            <option>New Lead</option>
            <option>Counselling Scheduled</option>
            <option>Admission in Progress</option>
            <option>Converted</option>
            <option>Lost</option>
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-3 py-2 bg-slate-50"
          >
            <option value="All">All Ad Sources</option>
            <option>Meta Ads</option>
            <option>Google Ads</option>
            <option>Website Form</option>
            <option>Ask Counsellor</option>
          </select>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-1">
          <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
            <p className="text-[11px] font-semibold text-slate-500">Matching Leads</p>
            <p className="text-[20px] font-bold text-[#111842]">{filteredLeads.length}</p>
          </div>
          <div className="bg-emerald-50/60 rounded-lg p-3 border border-emerald-100">
            <p className="text-[11px] font-semibold text-emerald-700">Converted</p>
            <p className="text-[20px] font-bold text-emerald-800">
              {filteredLeads.filter((l) => l.stage === 'Converted').length}
            </p>
          </div>
          <div className="bg-rose-50/60 rounded-lg p-3 border border-rose-100">
            <p className="text-[11px] font-semibold text-rose-700">Lost</p>
            <p className="text-[20px] font-bold text-rose-800">
              {filteredLeads.filter((l) => l.stage === 'Lost').length}
            </p>
          </div>
        </div>
      </div>

      {/* Report Card 2: Counsellor Activity & Follow-up Report */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center text-amber-700">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-[#111842]">Counsellor Activity & Follow-up Report</h2>
              <p className="text-[12px] text-slate-500">Leads handled, overdue follow-up rate, and conversion outcomes</p>
            </div>
          </div>
          <button
            onClick={handleExportCounsellors}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="p-3">Counsellor</th>
                <th className="p-3">Leads Handled</th>
                <th className="p-3">Overdue Follow-ups</th>
                <th className="p-3">Converted</th>
                <th className="p-3">Lost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {counsellorStats.map((c) => (
                <tr key={c.name}>
                  <td className="p-3 font-semibold text-[#111842]">{c.name}</td>
                  <td className="p-3">{c.total}</td>
                  <td className="p-3">
                    <span className={c.overdue > 0 ? 'text-rose-600 font-semibold' : 'text-slate-600'}>
                      {c.overdue}
                    </span>
                  </td>
                  <td className="p-3 text-emerald-700 font-semibold">{c.converted}</td>
                  <td className="p-3 text-rose-700 font-semibold">{c.lost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Report Card 3: Data Verification Audit Report */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-[#111842]">Data Verification Audit Report</h2>
              <p className="text-[12px] text-slate-500">Universities & courses with unverified fees, eligibility, or NAAC flags</p>
            </div>
          </div>
          <button
            onClick={handleExportAudit}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export Audit CSV
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {auditItems.slice(0, 12).map((item) => (
            <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {item.type}
                  </span>
                  <p className="text-[13px] font-bold text-[#111842]">{item.entity}</p>
                </div>
                <p className="text-[12px] text-slate-600 mt-0.5">{item.issue}</p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    item.severity === 'High'
                      ? 'bg-rose-50 text-rose-700'
                      : item.severity === 'Medium'
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {item.severity}
                </span>
                {onNavigate && (
                  <button
                    onClick={() => onNavigate(item.target)}
                    className="text-[12px] font-semibold text-[#121943] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    Fix <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
          {auditItems.length === 0 && (
            <p className="py-6 text-center text-[12.5px] text-slate-500">
              No pending verification flags across universities, courses, or reviews.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

