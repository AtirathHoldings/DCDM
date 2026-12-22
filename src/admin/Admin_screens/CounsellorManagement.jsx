import React, { useMemo, useState } from 'react';
import {
  Award,
  PhoneCall,
  Clock,
  AlertTriangle,
  TrendingUp,
  Plus,
  Download,
  Search,
  Eye,
  X,
  Lock,
  CheckCircle2,
  PauseCircle,
  MessageSquare,
  ShieldAlert,
  ArrowRightLeft,
} from 'lucide-react';
import {
  CRM_STAGES,
  computeCounsellorMetrics,
  isAdminOrSuperAdmin,
} from '../data/counsellorsData';

const ACTIVITY_BADGE = {
  call: 'bg-sky-50 text-sky-700 border-sky-200',
  whatsapp: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  stage: 'bg-indigo-50 text-[#1C246B] border-indigo-200',
  sla: 'bg-rose-50 text-rose-700 border-rose-200',
  qa: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
};

export default function CounsellorManagement({
  counsellors = [],
  setCounsellors,
  leads = [],
  searchQuery = '',
  currentUserRole = 'Admin / Super Admin',
  onNavigate,
  onToggleCounsellorStatus,
  onAddCounsellorSync,
  onReassignLeadSync,
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('score');
  const [selectedId, setSelectedId] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCounsellor, setNewCounsellor] = useState({
    name: '',
    email: '',
    phone: '',
    specialization: 'Online MBA & PG Programmes',
    shiftHours: '10:00 AM – 7:00 PM',
    dailyLeadCap: 20,
    monthlyTarget: 15,
  });
  const [auditNote, setAuditNote] = useState('');
  const [auditType, setAuditType] = useState('qa');
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const enriched = useMemo(() => {
    return counsellors.map((c) => ({
      ...c,
      metrics: computeCounsellorMetrics(c, leads),
    }));
  }, [counsellors, leads]);

  const effectiveSearch = (localSearch || searchQuery).trim().toLowerCase();

  const filtered = useMemo(() => {
    const list = enriched.filter((c) => {
      const matchQuery =
        !effectiveSearch ||
        c.name.toLowerCase().includes(effectiveSearch) ||
        c.email.toLowerCase().includes(effectiveSearch) ||
        c.specialization.toLowerCase().includes(effectiveSearch);

      const matchStatus =
        statusFilter === 'All' ||
        (statusFilter === 'At Risk'
          ? c.metrics.performanceScore < 58 || c.metrics.liveOverdue > 0
          : c.status === statusFilter);

      return matchQuery && matchStatus;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'closeRatio') return b.metrics.closeRatio - a.metrics.closeRatio;
      if (sortBy === 'converted') return b.metrics.totalConverted - a.metrics.totalConverted;
      if (sortBy === 'overdue') return b.metrics.liveOverdue - a.metrics.liveOverdue;
      return b.metrics.performanceScore - a.metrics.performanceScore;
    });
  }, [enriched, effectiveSearch, statusFilter, sortBy]);

  const teamSummary = useMemo(() => {
    const activeCount = enriched.filter((c) => c.status === 'Active').length;
    const avgCloseRatio = enriched.length
      ? (enriched.reduce((sum, c) => sum + c.metrics.closeRatio, 0) / enriched.length).toFixed(1)
      : '0.0';
    const topPerformer = [...enriched].sort(
      (a, b) => b.metrics.performanceScore - a.metrics.performanceScore
    )[0];
    const overdueAlerts = enriched.reduce((sum, c) => sum + c.metrics.liveOverdue, 0);
    return { activeCount, avgCloseRatio, topPerformer, overdueAlerts };
  }, [enriched]);

  const selectedCounsellor = useMemo(
    () => enriched.find((c) => c.id === selectedId) || null,
    [enriched, selectedId]
  );

  if (!isAdminOrSuperAdmin(currentUserRole)) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center max-w-lg mx-auto mt-10 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-[18px] font-bold text-[#111842]">Admin &amp; Super Admin Access Only</h2>
        <p className="text-[13px] text-slate-500 mt-1.5">
          Counsellor Management, close-ratio scoring, and live activity monitoring are restricted to
          Admin &amp; Super Admin roles. Your current role is <strong>{currentUserRole}</strong>.
        </p>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="mt-5 px-4 py-2 rounded-lg bg-[#121943] text-white text-[12.5px] font-semibold hover:bg-[#1E275E]"
          >
            Return to Dashboard
          </button>
        )}
      </div>
    );
  }

  const handleToggleStatus = (id) => {
    if (onToggleCounsellorStatus) {
      onToggleCounsellorStatus(id);
      return;
    }
    setCounsellors((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, status: c.status === 'Active' ? 'Paused' : 'Active' } : c
      )
    );
  };

  const handleUpdateConfig = (id, field, value) => {
    const num = Math.max(1, Number(value) || 1);
    setCounsellors((prev) => prev.map((c) => (c.id === id ? { ...c, [field]: num } : c)));
  };

  const handleReassignLead = (leadId, fromCounsellor, toCounsellor) => {
    if (!toCounsellor || fromCounsellor === toCounsellor) return;
    onReassignLeadSync?.(leadId, fromCounsellor, toCounsellor);
    showToast(`Lead ${leadId} reassigned to ${toCounsellor} (synced with CRM & Enquiries).`);
  };

  const handleAddAuditNote = (e) => {
    e.preventDefault();
    if (!selectedCounsellor || !auditNote.trim()) return;
    const entry = {
      id: Date.now(),
      time: 'Just now',
      type: auditType,
      text: auditNote.trim(),
      outcome: auditType === 'qa' ? 'QA Logged' : 'Monitor Event',
    };
    setCounsellors((prev) =>
      prev.map((c) =>
        c.id === selectedCounsellor.id
          ? { ...c, activityLog: [entry, ...(c.activityLog || [])] }
          : c
      )
    );
    setAuditNote('');
    showToast(`Logged monitoring note for ${selectedCounsellor.name}.`);
  };

  const handleAddCounsellor = (e) => {
    e.preventDefault();
    if (!newCounsellor.name.trim() || !newCounsellor.email.trim()) return;
    const created = {
      id: `CNS-0${counsellors.length + 1}`,
      name: newCounsellor.name.trim(),
      email: newCounsellor.email.trim(),
      phone: newCounsellor.phone.trim() || '+91 98000 00000',
      status: 'Active',
      specialization: newCounsellor.specialization.trim() || 'Online Degrees',
      shiftHours: newCounsellor.shiftHours.trim() || '10:00 AM – 7:00 PM',
      dailyLeadCap: Number(newCounsellor.dailyLeadCap) || 20,
      monthlyTarget: Number(newCounsellor.monthlyTarget) || 15,
      baselineHandled: 0,
      baselineConverted: 0,
      baselineLost: 0,
      avgResponseMins: 10,
      callsAttemptedToday: 0,
      callsConnectedToday: 0,
      talkTimeMinsToday: 0,
      proposalsSentToday: 0,
      baselineSlaPct: 100,
      qaRating: 4.5,
      activityLog: [
        {
          id: Date.now(),
          time: 'Just now',
          type: 'qa',
          text: 'Counsellor onboarded and activated in Counsellor Management.',
          outcome: 'Active',
        },
      ],
    };
    setCounsellors((prev) => [created, ...prev]);
    onAddCounsellorSync?.(created);
    setNewCounsellor({
      name: '',
      email: '',
      phone: '',
      specialization: 'Online MBA & PG Programmes',
      shiftHours: '10:00 AM – 7:00 PM',
      dailyLeadCap: 20,
      monthlyTarget: 15,
    });
    setShowAddModal(false);
    showToast(`Added ${created.name} to Counsellor Management.`);
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Counsellor',
      'Email',
      'Status',
      'Score (0-100)',
      'Grade',
      'Lead Close Ratio (%)',
      'Converted Leads',
      'Total Handled',
      'Live Active Leads',
      'Overdue SLA Leads',
      'SLA Compliance (%)',
      'Avg First Response (mins)',
      'Calls Today (Connected/Attempted)',
      'Monthly Target',
    ];
    const rows = filtered.map((c) => [
      c.id,
      c.name,
      c.email,
      c.status,
      c.metrics.performanceScore,
      c.metrics.grade,
      c.metrics.closeRatio,
      c.metrics.totalConverted,
      c.metrics.totalHandled,
      c.metrics.liveActive,
      c.metrics.liveOverdue,
      c.metrics.slaPct,
      c.avgResponseMins,
      `${c.callsConnectedToday}/${c.callsAttemptedToday}`,
      c.monthlyTarget,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `counsellor-scorecard-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported scorecard for ${filtered.length} counsellor(s).`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[21px] font-bold text-[#111842] tracking-tight">
              Counsellor Management &amp; Monitoring
            </h1>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-[#1C246B] text-[10.5px] font-bold border border-indigo-200 whitespace-nowrap">
              <Lock className="w-3 h-3" />
              Admin &amp; Super Admin Only
            </span>
          </div>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Score counsellors by Lead Close Ratio (60% weight), SLA compliance (20%), and response
            activity (20%) with granular stage &amp; call audits.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-[12px] font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export Scorecard</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#121943] text-white text-[12px] font-semibold hover:bg-[#1E275E] shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
            <span>Add Counsellor</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-[12.5px] font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          {toast}
        </div>
      )}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-slate-500">
            <span>Active Counsellors</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[22px] font-bold text-[#111842] mt-1">
            {teamSummary.activeCount}{' '}
            <span className="text-[12px] font-medium text-slate-400">/ {enriched.length} total</span>
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-slate-500">
            <span>Avg Lead Close Ratio</span>
            <TrendingUp className="w-4 h-4 text-[#262B8C]" />
          </div>
          <p className="text-[22px] font-bold text-[#111842] mt-1">{teamSummary.avgCloseRatio}%</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-slate-500">
            <span>Top Rated Closer</span>
            <Award className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <p className="text-[16px] font-bold text-[#111842] mt-1.5 truncate">
            {teamSummary.topPerformer?.name || '—'}
          </p>
          <p className="text-[11px] font-semibold text-emerald-700">
            Score {teamSummary.topPerformer?.metrics.performanceScore ?? 0}/100 ·{' '}
            {teamSummary.topPerformer?.metrics.closeRatio ?? 0}% close ratio
          </p>
        </div>

        <div className="bg-amber-50/70 rounded-xl border border-amber-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-amber-900">
            <span>Overdue Follow-up Alerts</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-[22px] font-bold text-amber-950 mt-1">{teamSummary.overdueAlerts}</p>
        </div>
      </div>

      {/* Filters & Sort */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search counsellor name, email, or degree focus..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-[12.5px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white font-medium text-slate-700"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active Only</option>
            <option value="Paused">Paused</option>
            <option value="At Risk">At Risk / SLA Alert</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white font-medium text-slate-700"
          >
            <option value="score">Sort: Performance Score</option>
            <option value="closeRatio">Sort: Lead Close Ratio</option>
            <option value="converted">Sort: Total Conversions</option>
            <option value="overdue">Sort: Most Overdue SLA</option>
          </select>
        </div>
      </div>

      {/* Counsellor Scorecard & Monitoring Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="py-3 px-4">Counsellor</th>
                <th className="py-3 px-4">Lead Close Ratio</th>
                <th className="py-3 px-4">Performance Score</th>
                <th className="py-3 px-4">Live Activity &amp; SLA</th>
                <th className="py-3 px-4">Monthly Target</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Monitor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => {
                const m = c.metrics;
                const targetPct = Math.min(100, Math.round((m.totalConverted / c.monthlyTarget) * 100));
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-[#121943] text-white text-[12px] font-bold flex items-center justify-center shrink-0">
                          {c.name
                            .split(' ')
                            .map((w) => w[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold text-[#111842]">{c.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {c.specialization} · {c.shiftHours}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#111842] text-[13.5px]">{m.closeRatio}%</div>
                      <div className="text-[11px] text-slate-500">
                        {m.totalConverted} won / {m.totalHandled} leads ({m.totalLost} lost)
                      </div>
                      <div className="w-28 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-[#1C246B] rounded-full"
                          style={{ width: `${Math.min(100, m.closeRatio * 2)}%` }}
                        />
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-extrabold text-[#111842]">
                          {m.performanceScore}
                        </span>
                        <span className="text-[11px] text-slate-400">/100</span>
                      </div>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${m.gradeStyle}`}
                      >
                        {m.grade}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 text-[11.5px] text-slate-700 font-medium">
                        <PhoneCall className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {c.callsConnectedToday}/{c.callsAttemptedToday} calls ({c.talkTimeMinsToday}m)
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px]">
                        <span className="text-slate-500">
                          SLA {m.slaPct}% · Resp {c.avgResponseMins}m
                        </span>
                        {m.liveOverdue > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-bold">
                            {m.liveOverdue} Overdue
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-[12px] font-semibold text-[#111842]">
                        {m.totalConverted} / {c.monthlyTarget} ({targetPct}%)
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Live queue: {m.liveActive} · Cap {c.dailyLeadCap}/day
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(c.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          c.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {c.status === 'Active' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <PauseCircle className="w-3 h-3" />
                        )}
                        {c.status}
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedId(c.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C246B] hover:bg-[#121943] text-white text-[11.5px] font-semibold transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inch-by-Inch Monitoring Slide-Over Drawer */}
      {selectedCounsellor && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="px-6 py-4 bg-[#121943] text-white flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#F59E0B]">
                    Inch-by-Inch Counsellor Monitor
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-white text-[10.5px] font-semibold">
                    {selectedCounsellor.id}
                  </span>
                </div>
                <h2 className="text-[18px] font-bold mt-0.5">{selectedCounsellor.name}</h2>
                <p className="text-[12px] text-slate-300">
                  {selectedCounsellor.email} · {selectedCounsellor.phone} ·{' '}
                  {selectedCounsellor.shiftHours}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Weighted Score Breakdown */}
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-500">
                      Composite Performance Score
                    </span>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-[28px] font-extrabold text-[#111842]">
                        {selectedCounsellor.metrics.performanceScore}
                      </span>
                      <span className="text-[13px] text-slate-400">/ 100</span>
                      <span
                        className={`ml-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${selectedCounsellor.metrics.gradeStyle}`}
                      >
                        {selectedCounsellor.metrics.grade}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-slate-500 block">Lead Close Ratio</span>
                    <span className="text-[20px] font-bold text-emerald-700">
                      {selectedCounsellor.metrics.closeRatio}%
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-200 text-[11.5px]">
                  <div className="bg-white rounded-lg p-2.5 border border-slate-200/70">
                    <span className="text-slate-500 block">Close Ratio (60%)</span>
                    <span className="font-bold text-[#111842]">
                      {selectedCounsellor.metrics.closeRatioSubscore}/100
                    </span>
                  </div>
                  <div className="bg-white rounded-lg p-2.5 border border-slate-200/70">
                    <span className="text-slate-500 block">SLA Compliance (20%)</span>
                    <span className="font-bold text-[#111842]">
                      {selectedCounsellor.metrics.slaPct}/100
                    </span>
                  </div>
                  <div className="bg-white rounded-lg p-2.5 border border-slate-200/70">
                    <span className="text-slate-500 block">Response &amp; Calls (20%)</span>
                    <span className="font-bold text-[#111842]">
                      {selectedCounsellor.metrics.activitySubscore}/100
                    </span>
                  </div>
                </div>
              </div>

              {/* Telemetry & Editable Caps */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
                <div className="bg-white border border-slate-200 rounded-xl p-3">
                  <span className="text-[11px] text-slate-500 flex items-center gap-1">
                    <PhoneCall className="w-3 h-3" /> Calls Today
                  </span>
                  <span className="font-bold text-[#111842] text-[15px] mt-1 block">
                    {selectedCounsellor.callsConnectedToday}/{selectedCounsellor.callsAttemptedToday}
                  </span>
                  <span className="text-[10.5px] text-slate-400">
                    {selectedCounsellor.metrics.connectRate}% connect rate
                  </span>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-3">
                  <span className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> First Response
                  </span>
                  <span className="font-bold text-[#111842] text-[15px] mt-1 block">
                    {selectedCounsellor.avgResponseMins} mins
                  </span>
                  <span className="text-[10.5px] text-slate-400">
                    Talk time: {selectedCounsellor.talkTimeMinsToday}m
                  </span>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-3">
                  <label className="text-[11px] text-slate-500 block">Daily Lead Cap</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={selectedCounsellor.dailyLeadCap}
                    onChange={(e) =>
                      handleUpdateConfig(selectedCounsellor.id, 'dailyLeadCap', e.target.value)
                    }
                    className="mt-1 w-full border border-slate-200 rounded-md px-2 py-1 text-[13px] font-bold text-[#111842]"
                  />
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-3">
                  <label className="text-[11px] text-slate-500 block">Monthly Target</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={selectedCounsellor.monthlyTarget}
                    onChange={(e) =>
                      handleUpdateConfig(selectedCounsellor.id, 'monthlyTarget', e.target.value)
                    }
                    className="mt-1 w-full border border-slate-200 rounded-md px-2 py-1 text-[13px] font-bold text-[#111842]"
                  />
                </div>
              </div>

              {/* 8-Stage Funnel Breakdown */}
              <div>
                <h3 className="text-[13px] font-bold text-[#111842] mb-2">
                  Live Stage-by-Stage Funnel ({selectedCounsellor.metrics.liveLeads.length} active
                  CRM leads)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px]">
                  {CRM_STAGES.map((stage) => (
                    <div
                      key={stage}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 flex items-center justify-between"
                    >
                      <span className="text-slate-600 truncate pr-1">{stage}</span>
                      <span className="font-bold text-[#111842]">
                        {selectedCounsellor.metrics.stageBreakdown[stage] || 0}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Assigned Leads + Reassignment */}
              <div>
                <h3 className="text-[13px] font-bold text-[#111842] mb-2 flex items-center gap-1.5">
                  <ArrowRightLeft className="w-4 h-4 text-[#262B8C]" />
                  Assigned CRM Leads Audit ({selectedCounsellor.metrics.liveLeads.length})
                </h3>
                {selectedCounsellor.metrics.liveLeads.length === 0 ? (
                  <p className="text-[12px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    No active CRM leads currently assigned to this counsellor.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                    {selectedCounsellor.metrics.liveLeads.map((lead) => (
                      <div
                        key={lead.id}
                        className="p-3 flex flex-wrap items-center justify-between gap-2 text-[12px] bg-white"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#111842]">
                            {lead.name}{' '}
                            <span className="font-normal text-slate-400">· {lead.id}</span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {lead.targetDegree} ({lead.university}) · Stage:{' '}
                            <strong>{lead.stage}</strong>
                            {lead.followUpWindow === 'Overdue' && (
                              <span className="ml-1.5 text-rose-600 font-bold">· Overdue SLA</span>
                            )}
                          </div>
                        </div>
                        <select
                          aria-label={`Reassign ${lead.name}`}
                          value={lead.counsellor}
                          onChange={(e) =>
                            handleReassignLead(lead.id, lead.counsellor, e.target.value)
                          }
                          className="text-[11.5px] border border-slate-200 rounded-lg px-2 py-1 bg-slate-50 text-slate-700 font-medium"
                        >
                          {counsellors.map((opt) => (
                            <option key={opt.id} value={opt.name}>
                              {opt.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Inch-by-Inch Chronological Log + QA Coaching Form */}
              <div>
                <h3 className="text-[13px] font-bold text-[#111842] mb-2 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
                  Inch-by-Inch Activity &amp; QA Audit Trail
                </h3>

                <form onSubmit={handleAddAuditNote} className="flex flex-wrap gap-2 mb-3">
                  <select
                    value={auditType}
                    onChange={(e) => setAuditType(e.target.value)}
                    className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white font-medium text-slate-700"
                  >
                    <option value="qa">QA / Coaching</option>
                    <option value="call">Call Audit</option>
                    <option value="sla">SLA Escalation</option>
                    <option value="stage">Stage Review</option>
                  </select>
                  <input
                    type="text"
                    value={auditNote}
                    onChange={(e) => setAuditNote(e.target.value)}
                    placeholder="Add manager QA observation or coaching instruction..."
                    className="flex-1 min-w-[200px] text-[12px] border border-slate-200 rounded-lg px-3 py-1.5"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-[#121943] text-white text-[12px] font-semibold hover:bg-[#1E275E] cursor-pointer"
                  >
                    Log Audit
                  </button>
                </form>

                <div className="space-y-2">
                  {(selectedCounsellor.activityLog || []).map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-slate-200/80 p-3 bg-white flex items-start justify-between gap-3 text-[12px]"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                              ACTIVITY_BADGE[ev.type] || 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {ev.type}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-400">{ev.time}</span>
                        </div>
                        <p className="text-slate-700">{ev.text}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-[#1C246B] whitespace-nowrap">
                        {ev.outcome}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-[11.5px] text-slate-500 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" />
                Changes persist locally in browser storage
              </span>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="px-4 py-1.5 rounded-lg bg-[#121943] text-white text-[12px] font-semibold cursor-pointer"
              >
                Close Monitor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Counsellor Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <form
            onSubmit={handleAddCounsellor}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[#111842]">Add Counsellor</h3>
              <button type="button" onClick={() => setShowAddModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="space-y-3 text-[12.5px]">
              <input
                required
                placeholder="Full Name *"
                value={newCounsellor.name}
                onChange={(e) => setNewCounsellor({ ...newCounsellor, name: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  type="email"
                  placeholder="Work Email *"
                  value={newCounsellor.email}
                  onChange={(e) => setNewCounsellor({ ...newCounsellor, email: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2"
                />
                <input
                  placeholder="Phone"
                  value={newCounsellor.phone}
                  onChange={(e) => setNewCounsellor({ ...newCounsellor, phone: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2"
                />
              </div>
              <input
                placeholder="Degree Specialization (e.g. Online MBA)"
                value={newCounsellor.specialization}
                onChange={(e) =>
                  setNewCounsellor({ ...newCounsellor, specialization: e.target.value })
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-slate-500 block mb-1">Daily Lead Cap</label>
                  <input
                    type="number"
                    min={1}
                    value={newCounsellor.dailyLeadCap}
                    onChange={(e) =>
                      setNewCounsellor({ ...newCounsellor, dailyLeadCap: e.target.value })
                    }
                    className="w-full border border-slate-200 rounded-lg px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500 block mb-1">Monthly Target</label>
                  <input
                    type="number"
                    min={1}
                    value={newCounsellor.monthlyTarget}
                    onChange={(e) =>
                      setNewCounsellor({ ...newCounsellor, monthlyTarget: e.target.value })
                    }
                    className="w-full border border-slate-200 rounded-lg px-3 py-1.5"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-[12px] font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#121943] text-white rounded-lg text-[12px] font-semibold cursor-pointer"
              >
                Create Counsellor
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
