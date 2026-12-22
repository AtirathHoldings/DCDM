import React, { useMemo, useState } from 'react';
import {
  Landmark,
  BookOpen,
  AlertCircle,
  Users,
  CalendarClock,
  TrendingUp,
  Filter,
  BarChart3,
  CheckSquare,
  Zap,
  ArrowRight,
  MessageSquareQuote,
} from 'lucide-react';
import { CRM_STAGES } from '../data/counsellorsData';

const STAGE_COLORS = {
  'New Lead': 'bg-[#262B8C]',
  Contacted: 'bg-[#3B82F6]',
  Interested: 'bg-[#7C3AED]',
  'Counselling Scheduled': 'bg-[#FBBF24]',
  'Follow Up': 'bg-[#6EE7B7]',
  'Admission in Progress': 'bg-[#A78BFA]',
  Converted: 'bg-[#34D399]',
  Lost: 'bg-[#F87171]',
};

export default function Dashboard({
  onNavigate,
  universities = [],
  courses = [],
  enquiries = [],
  leads = [],
  reviews = [],
  counsellors = [],
}) {
  const [queueTab, setQueueTab] = useState('flags');

  const unverifiedCourses = useMemo(
    () => courses.filter((c) => !c.feeConfirmed || !c.eligibilityConfirmed),
    [courses]
  );

  const flaggedUniversities = useMemo(
    () => universities.filter((u) => u.ugcStatus !== 'Verified Entitled' || u.naacBadge !== 'Verified'),
    [universities]
  );

  const pendingOrFlaggedReviews = useMemo(
    () => reviews.filter((r) => r.status === 'Pending' || r.status === 'Flagged'),
    [reviews]
  );

  const openLeadsCount = useMemo(
    () => leads.filter((l) => l.stage !== 'Converted' && l.stage !== 'Lost').length,
    [leads]
  );

  const followUpsDueCount = useMemo(
    () =>
      leads.filter(
        (l) =>
          (l.followUpWindow === 'Overdue' || l.followUpWindow === 'Today') &&
          l.stage !== 'Converted' &&
          l.stage !== 'Lost'
      ).length,
    [leads]
  );

  const conversionRate = useMemo(() => {
    if (!leads.length) return '0.0%';
    const conv = leads.filter((l) => l.stage === 'Converted').length;
    return `${((conv / leads.length) * 100).toFixed(1)}%`;
  }, [leads]);

  const programmeTypesCount = useMemo(
    () => new Set(courses.map((c) => c.type).filter(Boolean)).size || 10,
    [courses]
  );

  const unreadEnquiriesCount = useMemo(
    () => enquiries.filter((e) => e.status === 'Unread').length,
    [enquiries]
  );

  const kpiCards = [
    {
      value: String(universities.length),
      label: 'Active Universities',
      sub: 'UGC-DEB 2026-27',
      subColor: 'text-emerald-600',
      dot: 'bg-emerald-500',
      icon: Landmark,
      iconBg: 'bg-indigo-50 text-[#1E275E]',
      target: 'universities',
    },
    {
      value: String(programmeTypesCount),
      label: 'Programme Types',
      sub: `${courses.length} active programmes`,
      subColor: 'text-slate-500',
      icon: BookOpen,
      iconBg: 'bg-blue-50 text-blue-600',
      target: 'courses',
    },
    {
      value: String(unverifiedCourses.length),
      label: 'Unverified Fields',
      sub: '"Ask counsellor"',
      subColor: 'text-slate-500',
      icon: AlertCircle,
      iconBg: 'bg-amber-100 text-amber-600',
      target: 'courses',
    },
    {
      value: String(openLeadsCount),
      label: 'Open CRM Leads',
      sub: unreadEnquiriesCount > 0 ? `${unreadEnquiriesCount} unread enquiries` : 'Live pipeline',
      subColor: unreadEnquiriesCount > 0 ? 'text-amber-700 font-medium' : 'text-slate-500',
      icon: Users,
      iconBg: 'bg-indigo-50 text-indigo-600',
      target: unreadEnquiriesCount > 0 ? 'enquiries' : 'crm',
    },
    {
      value: String(followUpsDueCount),
      label: 'Follow-ups Due',
      sub: 'Today / Overdue',
      subColor: followUpsDueCount > 0 ? 'text-red-500 font-medium' : 'text-slate-500',
      icon: CalendarClock,
      iconBg: 'bg-indigo-50 text-indigo-600',
      target: 'crm',
    },
    {
      value: conversionRate,
      label: 'Conversion Rate',
      sub: `${leads.filter((l) => l.stage === 'Converted').length} converted of ${leads.length}`,
      subColor: 'text-emerald-600 font-medium',
      icon: TrendingUp,
      iconBg: 'bg-indigo-50 text-indigo-600',
      target: 'crm',
    },
  ];

  const funnelStages = useMemo(() => {
    const counts = {};
    for (const st of CRM_STAGES) counts[st] = 0;
    for (const l of leads) {
      if (counts[l.stage] !== undefined) counts[l.stage] += 1;
    }
    const maxCount = Math.max(1, ...Object.values(counts));
    return CRM_STAGES.map((label) => ({
      label,
      count: counts[label] || 0,
      maxCount,
      color: STAGE_COLORS[label] || 'bg-slate-400',
    }));
  }, [leads]);

  const activeSourceData = useMemo(() => {
    const total = leads.length;
    const norm = (s) => String(s || '').trim().toLowerCase();
    const isWalkIn = (s) => ['walk in', 'walk-in', 'walkin'].includes(norm(s));
    const buckets = [
      { label: 'Meta Ads', color: '#262B8C', match: (s) => norm(s) === 'meta ads' },
      { label: 'Google Ads', color: '#FBBF24', match: (s) => norm(s) === 'google ads' },
      { label: 'Website Form', color: '#7C3AED', match: (s) => norm(s) === 'website form' },
      { label: 'Ask Counsellor', color: '#0E9F8E', match: (s) => norm(s) === 'ask counsellor' },
      { label: 'Walk In', color: '#F97316', match: isWalkIn },
    ];
    const matched = (s) => buckets.some((b) => b.match(s));
    const otherCount = leads.filter((l) => !matched(l.source)).length;
    const sources = buckets.map((b) => {
      const count = leads.filter((l) => b.match(l.source)).length;
      const ratio = total > 0 ? count / total : 0;
      return {
        label: b.label,
        count,
        pct: total > 0 ? `${(ratio * 100).toFixed(1)}%` : '0.0%',
        ratio,
        color: b.color,
      };
    });
    if (otherCount > 0) {
      const ratio = total > 0 ? otherCount / total : 0;
      sources.push({
        label: 'Other',
        count: otherCount,
        pct: `${(ratio * 100).toFixed(1)}%`,
        ratio,
        color: '#64748B',
      });
    }
    const avgResp = counsellors.length
      ? Math.round(counsellors.reduce((s, c) => s + (c.avgResponseMins || 15), 0) / counsellors.length)
      : 12;
    return { total, speed: `${avgResp} mins`, conversion: conversionRate, sources };
  }, [leads, counsellors, conversionRate]);

  const actionFlags = useMemo(() => {
    const rows = [];
    for (const r of pendingOrFlaggedReviews.slice(0, 3)) {
      rows.push({
        type: 'Review',
        icon: MessageSquareQuote,
        item: `${r.name} (${r.university})`,
        issue: r.status === 'Flagged' ? r.flaggedReason || 'Flagged suspicious review' : 'Pending approval',
        due: r.status,
        dueRed: r.status === 'Flagged',
        target: 'reviews',
      });
    }
    for (const c of unverifiedCourses.slice(0, 3)) {
      rows.push({
        type: 'Course',
        icon: BookOpen,
        item: `${c.name} — ${c.university}`,
        issue: !c.feeConfirmed ? 'Fee marked "Ask counsellor"' : 'Eligibility verification pending',
        due: 'Today',
        dueRed: true,
        target: 'courses',
      });
    }
    for (const u of flaggedUniversities.slice(0, 3)) {
      rows.push({
        type: 'University',
        icon: Landmark,
        item: u.name,
        issue: u.ugcStatus !== 'Verified Entitled' ? 'UGC-DEB approval needs verification' : 'NAAC badge "As Stated"',
        due: u.ugcStatus !== 'Verified Entitled' ? 'Today' : 'Scheduled',
        dueRed: u.ugcStatus !== 'Verified Entitled',
        target: 'universities',
      });
    }
    return rows.slice(0, 8);
  }, [pendingOrFlaggedReviews, unverifiedCourses, flaggedUniversities]);

  const overdueFollowups = useMemo(() => {
    const rows = [];
    for (const l of leads) {
      if (l.followUpWindow === 'Overdue' && l.stage !== 'Converted' && l.stage !== 'Lost') {
        rows.push({
          type: 'Lead',
          icon: Users,
          item: `${l.name} (${l.targetDegree})`,
          issue: `Overdue follow-up · Assigned to ${l.counsellor}`,
          due: 'Overdue',
          dueRed: true,
          target: 'crm',
        });
      }
    }
    for (const e of enquiries) {
      if (e.status === 'Unread') {
        rows.push({
          type: 'Enquiry',
          icon: AlertCircle,
          item: `${e.student} (${e.course})`,
          issue: `Unread ${e.source} · ${e.university}`,
          due: e.timestamp || 'Unread',
          dueRed: true,
          target: 'enquiries',
        });
      }
    }
    return rows.slice(0, 8);
  }, [leads, enquiries]);

  const rows = queueTab === 'flags' ? actionFlags : overdueFollowups;

  // Donut chart geometry
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const segments = activeSourceData.sources.reduce((acc, s) => {
    const prevOffset = acc.length > 0 ? acc[acc.length - 1].endPct : 0;
    acc.push({ pct: s.ratio, color: s.color, startPct: prevOffset, endPct: prevOffset + s.ratio });
    return acc;
  }, []);

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-[22px] font-bold text-[#111842] tracking-tight">Dashboard</h1>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Live operational snapshot synced across Universities, Courses, Enquiries, Reviews, and CRM.
        </p>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              type="button"
              key={kpi.label}
              onClick={() => onNavigate(kpi.target)}
              className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-[#121943]/30 hover:shadow-sm transition-all text-left cursor-pointer"
            >
              <div className={`w-9 h-9 rounded-full flex items-center justify-center mb-3 ${kpi.iconBg}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-[22px] font-bold text-[#111842] leading-tight">{kpi.value}</div>
              <div className="text-[12px] font-medium text-slate-600 mt-0.5">{kpi.label}</div>
              {kpi.sub && (
                <div className={`text-[11px] mt-1 flex items-center gap-1.5 ${kpi.subColor}`}>
                  {kpi.dot && <span className={`w-1.5 h-1.5 rounded-full ${kpi.dot}`} />}
                  <span>{kpi.sub}</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Middle Row: Funnel + Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Lead Funnel & Conversion Map */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#262B8C]" />
              <h2 className="text-[14.5px] font-bold text-[#111842]">
                Lead Funnel &amp; Conversion Map
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('crm')}
              className="text-[12px] font-medium text-[#262B8C] hover:underline flex items-center gap-1 cursor-pointer"
            >
              View Details <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {funnelStages.map((stage) => {
              const widthPct = stage.count > 0 ? Math.max((stage.count / stage.maxCount) * 100, 12) : 4;
              return (
                <button
                  type="button"
                  key={stage.label}
                  onClick={() => onNavigate('crm')}
                  className="w-full grid grid-cols-12 items-center gap-3 text-[12px] text-left hover:bg-slate-50 rounded-md px-1 py-0.5 transition-colors cursor-pointer"
                >
                  <span className="col-span-4 text-slate-600 font-medium truncate">
                    {stage.label}
                  </span>
                  <div className="col-span-8 flex items-center gap-2.5">
                    <div
                      className={`h-3.5 rounded-full ${stage.color} transition-all`}
                      style={{ width: `${widthPct * 0.85}%` }}
                    />
                    <span className="text-[12px] font-semibold text-[#111842]">{stage.count}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Lead Source Performance */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#262B8C]" />
              <h2 className="text-[14.5px] font-bold text-[#111842]">Lead Source Performance</h2>
            </div>
            <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
              Live CRM
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 my-2">
            {/* Donut SVG */}
            <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
              <svg className="w-36 h-36 -rotate-90" viewBox="0 0 130 130">
                {segments.map((seg, idx) => {
                  const dashArray = `${seg.pct * circumference} ${circumference}`;
                  const dashOffset = -seg.startPct * circumference;
                  return (
                    <circle
                      key={idx}
                      cx="65"
                      cy="65"
                      r={radius}
                      fill="transparent"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={dashArray}
                      strokeDashoffset={dashOffset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[20px] font-bold text-[#111842] leading-none">{activeSourceData.total}</span>
                <span className="text-[10.5px] text-slate-500 mt-1">Total Leads</span>
              </div>
            </div>

            {/* Legend */}
            <div className="flex-1 space-y-2.5">
              {activeSourceData.sources.map((src) => (
                <div key={src.label} className="flex items-center justify-between text-[12px]">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: src.color }}
                    />
                    <span className="text-slate-600 font-medium">{src.label}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-bold text-[#111842]">{src.count}</span>
                    <span className="text-slate-400 text-[11px] w-9 text-right">{src.pct}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Metric Strip */}
          <div className="mt-3 pt-3 border-t border-slate-100 bg-slate-50/70 rounded-lg px-3.5 py-2.5 flex items-center justify-between text-[12px]">
            <div className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#111842]" />
              <span className="text-slate-500">Avg. Contact Speed</span>
              <span className="font-bold text-[#111842] ml-1">{activeSourceData.speed}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#111842]" />
              <span className="text-slate-500">Admission Conversion</span>
              <span className="font-bold text-[#111842] ml-1">{activeSourceData.conversion}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Action Queue */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-[#262B8C]" />
            <h2 className="text-[14.5px] font-bold text-[#111842]">Live Cross-Module Action Queue</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(queueTab === 'flags' ? 'courses' : 'crm')}
            className="text-[12px] font-medium text-[#262B8C] hover:underline flex items-center gap-1 cursor-pointer"
          >
            View All <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5 mb-3">
          <button
            type="button"
            onClick={() => setQueueTab('flags')}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
              queueTab === 'flags'
                ? 'bg-slate-100 text-[#111842] border-b-2 border-[#262B8C]'
                : 'text-slate-500 hover:text-[#111842]'
            }`}
          >
            Data, Review &amp; Approval Flags ({actionFlags.length})
          </button>
          <button
            type="button"
            onClick={() => setQueueTab('overdue')}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
              queueTab === 'overdue'
                ? 'bg-slate-100 text-[#111842] border-b-2 border-[#262B8C]'
                : 'text-slate-500 hover:text-[#111842]'
            }`}
          >
            Overdue Follow-ups &amp; Unread Enquiries ({overdueFollowups.length})
          </button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[11.5px] font-semibold text-slate-400 border-b border-slate-100">
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Item</th>
                <th className="py-2 pr-4">Issue</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 text-right">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[12.5px]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    All items in this queue are resolved.
                  </td>
                </tr>
              ) : (
                rows.map((row, i) => {
                  const Icon = row.icon;
                  return (
                    <tr key={i} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4">
                        <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                          <Icon className="w-3.5 h-3.5 text-[#262B8C]" />
                          {row.type}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-[#111842]">{row.item}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{row.issue}</td>
                      <td className="py-2.5 pr-4">
                        <button
                          type="button"
                          onClick={() => onNavigate(row.target)}
                          className="bg-[#1C246B] hover:bg-[#121943] text-white text-[11.5px] font-medium px-3.5 py-1 rounded-md transition-colors cursor-pointer"
                        >
                          Review
                        </button>
                      </td>
                      <td
                        className={`py-2.5 text-right font-medium ${
                          row.dueRed ? 'text-red-500' : 'text-slate-500'
                        }`}
                      >
                        {row.due}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
