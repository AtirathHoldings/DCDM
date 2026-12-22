import React, { useState, useMemo } from 'react';
import {
  LayoutGrid,
  Table as TableIcon,
  Plus,
  Download,
  UserCheck,
  Phone,
  Mail,
  X,
  CheckCircle2,
  ChevronRight,
  MessageCircle,
  Upload,
  FileSpreadsheet,
  AlertCircle,
} from 'lucide-react';
import { buildWhatsAppUrl } from '../../lib/whatsapp';

const STAGES = [
  'New Lead',
  'Contacted',
  'Interested',
  'Counselling Scheduled',
  'Follow Up',
  'Admission in Progress',
  'Converted',
  'Lost',
];

const STAGE_STYLES = {
  'New Lead': 'bg-sky-50 text-sky-700 border-sky-200',
  Contacted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Interested: 'bg-violet-50 text-violet-700 border-violet-200',
  'Counselling Scheduled': 'bg-amber-50 text-amber-800 border-amber-200',
  'Follow Up': 'bg-orange-50 text-orange-700 border-orange-200',
  'Admission in Progress': 'bg-teal-50 text-teal-700 border-teal-200',
  Converted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Lost: 'bg-rose-50 text-rose-700 border-rose-200',
};

const SOURCES = ['Meta Ads', 'Google Ads', 'Website Form', 'Ask Counsellor', 'Other'];

export default function CrmPipeline({
  leads,
  setLeads,
  searchQuery = '',
  counsellorNames = [],
  onLeadSync,
  initialLeadId = null,
  onClearInitialLead,
}) {
  const COUNSELLORS = useMemo(() => {
    const fromLeads = leads.map((l) => l.counsellor).filter(Boolean);
    return [...new Set([...counsellorNames, ...fromLeads])];
  }, [counsellorNames, leads]);

  const [viewMode, setViewMode] = useState('kanban'); // 'kanban' | 'table'
  const [stageFilter, setStageFilter] = useState('All');
  const [counsellorFilter, setCounsellorFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [followUpFilter, setFollowUpFilter] = useState('All');
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeLeadId, setActiveLeadId] = useState(null);
  React.useEffect(() => {
    if (initialLeadId) {
      setActiveLeadId(initialLeadId);
      onClearInitialLead?.();
    }
  }, [initialLeadId, onClearInitialLead]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState('single'); // 'single' | 'bulk'
  const [bulkText, setBulkText] = useState('');
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkCounsellor, setBulkCounsellor] = useState(() => counsellorNames[0] || '');

  // Drawer local state
  const [newNote, setNewNote] = useState('');
  const [newOption, setNewOption] = useState('');
  const [lostReasonPrompt, setLostReasonPrompt] = useState(false);
  const [pendingLostReason, setPendingLostReason] = useState('');

  // Add Lead form state
  const [newLead, setNewLead] = useState({
    name: '',
    phone: '',
    email: '',
    currentStatus: 'Working',
    targetDegree: '',
    university: '',
    stage: 'New Lead',
    source: 'WALK IN',
    campaign: 'Manual Entry',
    adSet: 'Admin_Portal',
    keyword: '-',
    landingPage: '/admin/crm',
    counsellor: counsellorNames[0] || '',
    followUpAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 16),
    notes: '',
    optionsSharedText: '',
  });

  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        lead.name.toLowerCase().includes(q) ||
        lead.targetDegree.toLowerCase().includes(q) ||
        lead.university.toLowerCase().includes(q) ||
        lead.id.toLowerCase().includes(q);
      const matchesStage = stageFilter === 'All' || lead.stage === stageFilter;
      const matchesCounsellor = counsellorFilter === 'All' || lead.counsellor === counsellorFilter;
      const matchesSource =
        sourceFilter === 'All' ||
        (sourceFilter === 'Other'
          ? !SOURCES.filter((s) => s !== 'Other').includes(lead.source)
          : lead.source === sourceFilter);
      const matchesFollowUp = followUpFilter === 'All' || lead.followUpWindow === followUpFilter;
      return matchesSearch && matchesStage && matchesCounsellor && matchesSource && matchesFollowUp;
    });
  }, [leads, searchQuery, stageFilter, counsellorFilter, sourceFilter, followUpFilter]);

  const activeLead = useMemo(() => leads.find((l) => l.id === activeLeadId) || null, [leads, activeLeadId]);

  const handleStageChange = (leadId, nextStage, reason = '') => {
    if (nextStage === 'Lost' && !reason.trim()) {
      setLostReasonPrompt(true);
      setPendingLostReason('');
      return;
    }
    const targetLead = leads.find((l) => l.id === leadId);
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              stage: nextStage,
              lostReason: nextStage === 'Lost' ? reason : l.lostReason,
              timeline: [
                {
                  id: Date.now(),
                  type: 'stage',
                  text: nextStage === 'Lost' ? `Marked as Lost: ${reason}` : `Stage moved to ${nextStage}`,
                  time: 'Just now',
                  by: l.counsellor,
                },
                ...l.timeline,
              ],
            }
          : l
      )
    );
    if (targetLead) {
      onLeadSync?.({
        type: 'stage',
        lead: { ...targetLead, stage: nextStage },
        nextStage,
        reason,
      });
    }
    setLostReasonPrompt(false);
    setPendingLostReason('');
  };

  const handleAssignCounsellor = (leadId, counsellor) => {
    const targetLead = leads.find((l) => l.id === leadId);
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              counsellor,
              timeline: [
                { id: Date.now(), type: 'assign', text: `Assigned to ${counsellor}`, time: 'Just now', by: 'Admin' },
                ...l.timeline,
              ],
            }
          : l
      )
    );
    if (targetLead) {
      onLeadSync?.({
        type: 'assign',
        lead: { ...targetLead, counsellor },
        counsellor,
      });
    }
  };

  const handleReminderPreset = (leadId, label, hoursOffset) => {
    const dt = new Date(Date.now() + hoursOffset * 3600 * 1000);
    const iso = dt.toISOString().slice(0, 16);
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              followUpAt: iso,
              followUpWindow: hoursOffset <= 24 ? 'Today' : 'Next 7 Days',
              timeline: [
                { id: Date.now(), type: 'reminder', text: `Follow-up set: ${label}`, time: 'Just now', by: l.counsellor },
                ...l.timeline,
              ],
            }
          : l
      )
    );
  };

  const handleAddNote = (leadId) => {
    if (!newNote.trim()) return;
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              notes: newNote.trim(),
              timeline: [
                { id: Date.now(), type: 'note', text: newNote.trim(), time: 'Just now', by: l.counsellor },
                ...l.timeline,
              ],
            }
          : l
      )
    );
    setNewNote('');
  };

  const handleAddOption = (leadId) => {
    if (!newOption.trim()) return;
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              optionsShared: [...l.optionsShared, newOption.trim()],
              timeline: [
                { id: Date.now(), type: 'note', text: `Shared option: ${newOption.trim()}`, time: 'Just now', by: l.counsellor },
                ...l.timeline,
              ],
            }
          : l
      )
    );
    setNewOption('');
  };

  const handleBulkAssign = () => {
    if (selectedIds.length === 0 || !bulkCounsellor) return;
    const targets = leads.filter((l) => selectedIds.includes(l.id));
    setLeads((prev) =>
      prev.map((l) =>
        selectedIds.includes(l.id)
          ? {
              ...l,
              counsellor: bulkCounsellor,
              timeline: [
                { id: Date.now(), type: 'assign', text: `Bulk assigned to ${bulkCounsellor}`, time: 'Just now', by: 'Admin' },
                ...l.timeline,
              ],
            }
          : l
      )
    );
    targets.forEach((lead) => {
      onLeadSync?.({ type: 'assign', lead: { ...lead, counsellor: bulkCounsellor }, counsellor: bulkCounsellor });
    });
    setSelectedIds([]);
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Name', 'Phone', 'Email', 'Status', 'Target Degree', 'University', 'Stage', 'Counsellor', 'Source', 'Follow-up'];
    const rows = filteredLeads.map((l) => [
      l.id,
      l.name,
      l.phone,
      l.email,
      l.currentStatus,
      l.targetDegree,
      l.university,
      l.stage,
      l.counsellor,
      l.source,
      l.followUpAt,
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `degreechahiye-crm-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLogCall = (leadId) => {
    const targetLead = leads.find((l) => l.id === leadId);
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              timeline: [
                { id: Date.now(), type: 'call', text: 'Outbound counselling call logged', time: 'Just now', by: l.counsellor },
                ...l.timeline,
              ],
            }
          : l
      )
    );
    if (targetLead) {
      onLeadSync?.({ type: 'call', lead: targetLead });
    }
  };

  const handleCreateLead = (e) => {
    e.preventDefault();
    if (!newLead.name.trim() || !newLead.phone.trim()) return;
    const assignedTo = newLead.counsellor || COUNSELLORS[0] || 'Priya Sharma';
    const optionsShared = newLead.optionsSharedText
      ? newLead.optionsSharedText.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const created = {
      id: `LD-${1040 + leads.length + 1}`,
      name: newLead.name.trim(),
      phone: newLead.phone.trim(),
      email: newLead.email.trim(),
      currentStatus: newLead.currentStatus || 'Working',
      targetDegree: newLead.targetDegree.trim(),
      university: newLead.university.trim(),
      source: newLead.source,
      counsellor: assignedTo,
      stage: newLead.stage || 'New Lead',
      lostReason: '',
      attribution: {
        campaign: newLead.campaign.trim() || 'Manual_Entry',
        adSet: newLead.adSet.trim() || 'Admin_Portal',
        keyword: newLead.keyword.trim() || '-',
        utm: newLead.source.toLowerCase().replace(/\s+/g, '_'),
        landingPage: newLead.landingPage.trim() || '/admin/crm',
      },
      followUpAt: newLead.followUpAt || new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 16),
      followUpWindow: 'Today',
      optionsShared,
      notes: newLead.notes.trim() || 'Manually added lead.',
      timeline: [{ id: Date.now(), type: 'assign', text: `Lead created & assigned to ${assignedTo}`, time: 'Just now', by: 'Admin' }],
    };
    setLeads((prev) => [created, ...prev]);
    onLeadSync?.({ type: 'create', lead: created, counsellor: assignedTo });
    setStageFilter('All');
    setCounsellorFilter('All');
    setSourceFilter('All');
    setFollowUpFilter('All');
    setShowAddModal(false);
    setNewLead({
      name: '',
      phone: '',
      email: '',
      currentStatus: 'Working',
      targetDegree: '',
      university: '',
      stage: 'New Lead',
      source: 'WALK IN',
      campaign: 'Manual Entry',
      adSet: 'Admin_Portal',
      keyword: '-',
      landingPage: '/admin/crm',
      counsellor: COUNSELLORS[0] || '',
      followUpAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 16),
      notes: '',
      optionsSharedText: '',
    });
  };

  const parseCsvLine = (line, delimiter = ',') => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const sanitizeCell = (val) => {
    const str = String(val ?? '').trim();
    // Prevent CSV formula injection (=, +, -, @, tab, CR)
    return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  };

  const normalizeLeadRecord = (raw) => {
    const map = {};
    Object.entries(raw || {}).forEach(([k, v]) => {
      map[String(k).toLowerCase().replace(/[^a-z0-9]/g, '')] = sanitizeCell(v);
    });
    const name = map.name || map.fullname || map.studentname || '';
    const phone = map.phone || map.mobile || map.phonenumber || map.contact || '';
    if (!name || !phone) return null;
    return {
      name,
      phone,
      email: map.email || map.emailaddress || '',
      currentStatus: map.currentstatus || map.status || 'Working',
      targetDegree: map.targetdegree || map.degree || map.course || map.programme || '',
      university: map.university || map.preferreduniversity || '',
      source: map.source || 'Bulk Import',
      counsellor: map.counsellor || map.counselor || COUNSELLORS[0] || 'Priya Sharma',
      stage: STAGES.includes(map.stage) ? map.stage : 'New Lead',
      campaign: map.campaign || 'Bulk_Import',
      adSet: map.adset || 'Admin_Portal',
      keyword: map.keyword || '-',
      landingPage: map.landingpage || '/admin/crm',
      followUpAt: map.followupat || '',
      notes: map.notes || 'Imported via bulk upload.',
      optionsShared: map.optionsshared
        ? map.optionsshared.split(/[;|]/).map((s) => s.trim()).filter(Boolean)
        : [],
    };
  };

  const parsedBulkResult = useMemo(() => {
    const trimmed = bulkText.trim();
    if (!trimmed) return { valid: [], skipped: 0, error: null };
    try {
      let rows = [];
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        const parsed = JSON.parse(trimmed);
        rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.leads) ? parsed.leads : [parsed];
      } else {
        const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length < 2) {
          return { valid: [], skipped: 0, error: 'CSV must include a header row and at least one data row.' };
        }
        const delimiter = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
        const headers = parseCsvLine(lines[0], delimiter);
        rows = lines.slice(1).map((line) => {
          const vals = parseCsvLine(line, delimiter);
          const obj = {};
          headers.forEach((h, idx) => {
            obj[h] = vals[idx] ?? '';
          });
          return obj;
        });
      }
      const valid = [];
      let skipped = 0;
      const MAX_BULK_ROWS = 1000;
      rows.slice(0, MAX_BULK_ROWS).forEach((row) => {
        const norm = normalizeLeadRecord(row);
        if (norm) valid.push(norm);
        else skipped += 1;
      });
      if (rows.length > MAX_BULK_ROWS) {
        return {
          valid,
          skipped,
          error: `Row limit exceeded: maximum ${MAX_BULK_ROWS} rows per import (got ${rows.length}).`,
        };
      }
      return { valid, skipped, error: null };
    } catch (err) {
      return { valid: [], skipped: 0, error: `Invalid format: ${err.message}` };
    }
  }, [bulkText, COUNSELLORS]);

  const handleBulkFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isValidExt = /\.(csv|json)$/i.test(file.name);
    if (!isValidExt) {
      setBulkFileName('');
      setBulkText('');
      alert('Invalid file type. Only .csv and .json files are allowed.');
      return;
    }
    const MAX_BYTES = 2 * 1024 * 1024; // 2 MB limit
    if (file.size > MAX_BYTES) {
      setBulkFileName('');
      setBulkText('');
      alert('File too large. Maximum allowed size is 2 MB.');
      return;
    }
    setBulkFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setBulkText(String(ev.target?.result || ''));
    };
    reader.readAsText(file);
  };

  const handleBulkImport = (e) => {
    e.preventDefault();
    if (parsedBulkResult.valid.length === 0) return;
    const nowIso = new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 16);
    const createdLeads = parsedBulkResult.valid.map((item, idx) => {
      const assignedTo = item.counsellor || COUNSELLORS[0] || 'Priya Sharma';
      return {
        id: `LD-${1040 + leads.length + idx + 1}`,
        name: item.name,
        phone: item.phone,
        email: item.email,
        currentStatus: item.currentStatus,
        targetDegree: item.targetDegree,
        university: item.university,
        source: item.source,
        counsellor: assignedTo,
        stage: item.stage || 'New Lead',
        lostReason: '',
        attribution: {
          campaign: item.campaign || 'Bulk_Import',
          adSet: item.adSet || 'Admin_Portal',
          keyword: item.keyword || '-',
          utm: 'bulk_import',
          landingPage: item.landingPage || '/admin/crm',
        },
        followUpAt: item.followUpAt || nowIso,
        followUpWindow: 'Today',
        optionsShared: item.optionsShared || [],
        notes: item.notes || 'Imported via bulk upload.',
        timeline: [
          {
            id: Date.now() + idx,
            type: 'assign',
            text: `Lead bulk-imported & assigned to ${assignedTo}`,
            time: 'Just now',
            by: 'Admin',
          },
        ],
      };
    });
    setLeads((prev) => [...createdLeads, ...prev]);
    createdLeads.forEach((lead) => {
      onLeadSync?.({ type: 'create', lead, counsellor: lead.counsellor });
    });
    setStageFilter('All');
    setCounsellorFilter('All');
    setSourceFilter('All');
    setFollowUpFilter('All');
    setBulkText('');
    setBulkFileName('');
    setAddMode('single');
    setShowAddModal(false);
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#111842] tracking-tight">CRM & Lead Pipeline</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Manage student leads end-to-end across stages, counsellors, follow-ups, and ad attribution.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* View Switcher */}
          <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5">
            <button
              onClick={() => setViewMode('kanban')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${
                viewMode === 'kanban' ? 'bg-[#121943] text-white' : 'text-slate-600 hover:text-[#111842]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
            <button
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
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-[12px] font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#121943] text-white rounded-lg text-[12px] font-semibold hover:bg-[#1E275E] transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 text-[#F59E0B]" />
            Add Lead
          </button>
        </div>
      </div>

      {/* Stage Pipeline Summary Strip (4-col responsive grid, no truncation) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {STAGES.map((stage) => {
          const count = leads.filter((l) => l.stage === stage).length;
          const isActive = stageFilter === stage;
          const dotColor =
            stage === 'New Lead'
              ? 'bg-sky-500'
              : stage === 'Contacted'
              ? 'bg-indigo-500'
              : stage === 'Interested'
              ? 'bg-violet-500'
              : stage === 'Counselling Scheduled'
              ? 'bg-amber-500'
              : stage === 'Follow Up'
              ? 'bg-orange-500'
              : stage === 'Admission in Progress'
              ? 'bg-teal-500'
              : stage === 'Converted'
              ? 'bg-emerald-500'
              : 'bg-rose-500';
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setStageFilter(isActive ? 'All' : stage)}
              className={`group p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                isActive
                  ? 'bg-[#121943] text-white border-[#121943] shadow-md ring-2 ring-[#F59E0B]/30'
                  : 'bg-white text-[#111842] border-slate-200/80 hover:border-[#121943]/30 hover:shadow-sm'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-[#F59E0B]' : dotColor}`} />
                  <p className={`text-[12px] font-semibold leading-snug ${isActive ? 'text-slate-100' : 'text-slate-600'}`}>
                    {stage}
                  </p>
                </div>
              </div>
              <span
                className={`text-[20px] font-bold leading-none shrink-0 ${
                  isActive ? 'text-[#F59E0B]' : 'text-[#111842]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters & Bulk Actions */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 font-medium"
          >
            <option value="All">All Stages</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={counsellorFilter}
            onChange={(e) => setCounsellorFilter(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 font-medium"
          >
            <option value="All">All Counsellors</option>
            {COUNSELLORS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 font-medium"
          >
            <option value="All">All Sources</option>
            {SOURCES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={followUpFilter}
            onChange={(e) => setFollowUpFilter(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 font-medium"
          >
            <option value="All">All Follow-ups</option>
            <option value="Overdue">Overdue</option>
            <option value="Today">Today</option>
            <option value="Next 7 Days">Next 7 Days</option>
          </select>

          {(stageFilter !== 'All' || counsellorFilter !== 'All' || sourceFilter !== 'All' || followUpFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setStageFilter('All');
                setCounsellorFilter('All');
                setSourceFilter('All');
                setFollowUpFilter('All');
              }}
              className="text-[12px] font-semibold text-rose-600 hover:underline px-2 py-1"
            >
              Reset Filters
            </button>
          )}
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
            <span className="text-[12px] font-semibold text-amber-900">{selectedIds.length} selected</span>
            <select
              value={bulkCounsellor}
              onChange={(e) => setBulkCounsellor(e.target.value)}
              className="text-[12px] border border-amber-300 rounded px-2 py-1 bg-white text-slate-700"
            >
              {COUNSELLORS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button
              onClick={handleBulkAssign}
              className="flex items-center gap-1 text-[12px] font-semibold bg-[#121943] text-white px-2.5 py-1 rounded hover:bg-[#1E275E]"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Assign Selected
            </button>
          </div>
        )}
      </div>

      {/* Responsive Cards View (Zero Horizontal Scroll) */}
      {viewMode === 'kanban' ? (
        filteredLeads.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200/80 p-10 text-center text-[13px] text-slate-500">
            No leads match the selected filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredLeads.map((lead) => (
              <div
                key={lead.id}
                onClick={() => {
                  setActiveLeadId(lead.id);
                  setLostReasonPrompt(false);
                }}
                className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs hover:border-[#121943]/40 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[14px] font-bold text-[#111842]">{lead.name}</p>
                      <p className="text-[11px] text-slate-500">{lead.id} · {lead.currentStatus}</p>
                    </div>
                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                      {lead.source}
                    </span>
                  </div>

                  <div className="mt-3">
                    <p className="text-[13px] font-semibold text-slate-800 truncate">{lead.targetDegree}</p>
                    <p className="text-[12px] text-slate-500 truncate">{lead.university}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STAGE_STYLES[lead.stage]}`}>
                    {lead.stage}
                  </span>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-slate-600 font-medium">{lead.counsellor}</span>
                    <span
                      className={`font-semibold ${
                        lead.followUpWindow === 'Overdue'
                          ? 'text-rose-600'
                          : lead.followUpWindow === 'Today'
                          ? 'text-amber-600'
                          : 'text-slate-500'
                      }`}
                    >
                      · {lead.followUpWindow}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* Table View */
        <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="p-3 w-8">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === filteredLeads.length && filteredLeads.length > 0}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? filteredLeads.map((l) => l.id) : [])
                      }
                    />
                  </th>
                  <th className="p-3">Lead</th>
                  <th className="p-3">Target Course & University</th>
                  <th className="p-3">Stage</th>
                  <th className="p-3">Counsellor</th>
                  <th className="p-3">Source</th>
                  <th className="p-3">Follow-up</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filteredLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(lead.id)}
                        onChange={() => toggleSelect(lead.id)}
                      />
                    </td>
                    <td className="p-3">
                      <p className="font-bold text-[#111842]">{lead.name}</p>
                      <p className="text-[11px] text-slate-500">{lead.phone} · {lead.currentStatus}</p>
                    </td>
                    <td className="p-3">
                      <p className="font-medium text-slate-800">{lead.targetDegree}</p>
                      <p className="text-[11px] text-slate-500">{lead.university}</p>
                    </td>
                    <td className="p-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STAGE_STYLES[lead.stage]}`}>
                        {lead.stage}
                      </span>
                    </td>
                    <td className="p-3 text-slate-700 font-medium">{lead.counsellor}</td>
                    <td className="p-3 text-slate-600">{lead.source}</td>
                    <td className="p-3">
                      <span
                        className={`text-[12px] font-semibold ${
                          lead.followUpWindow === 'Overdue'
                            ? 'text-rose-600'
                            : lead.followUpWindow === 'Today'
                            ? 'text-amber-600'
                            : 'text-slate-600'
                        }`}
                      >
                        {lead.followUpWindow}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => {
                          setActiveLeadId(lead.id);
                          setLostReasonPrompt(false);
                        }}
                        className="text-[12px] font-semibold text-[#121943] hover:underline inline-flex items-center gap-0.5"
                      >
                        Open <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Lead Detail Slide-Over Drawer */}
      {activeLead && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
          <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#121943] text-white">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[17px] font-bold">{activeLead.name}</h2>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-white/15 font-medium">{activeLead.id}</span>
                </div>
                <p className="text-[12px] text-slate-300 mt-0.5">
                  {activeLead.targetDegree} · {activeLead.university}
                </p>
              </div>
              <button
                onClick={() => setActiveLeadId(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto scroll-smooth p-6 space-y-5 bg-[#F8FAFC] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300/80 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400">
              {/* Stage Selector */}
              <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Pipeline Stage
                </label>
                <select
                  value={activeLead.stage}
                  onChange={(e) => handleStageChange(activeLead.id, e.target.value)}
                  className="w-full text-[13px] font-semibold border border-slate-300 rounded-lg px-3 py-2 bg-white text-[#111842]"
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>

                {lostReasonPrompt && (
                  <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-lg space-y-2">
                    <p className="text-[12px] font-semibold text-rose-800">
                      Lost Reason is required when marking a lead as Lost:
                    </p>
                    <input
                      type="text"
                      value={pendingLostReason}
                      onChange={(e) => setPendingLostReason(e.target.value)}
                      placeholder="e.g., Budget constraints, joined another university..."
                      className="w-full text-[12px] border border-rose-300 rounded-md px-2.5 py-1.5 bg-white"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setLostReasonPrompt(false)}
                        className="text-[12px] px-2.5 py-1 text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleStageChange(activeLead.id, 'Lost', pendingLostReason)}
                        disabled={!pendingLostReason.trim()}
                        className="text-[12px] font-semibold px-3 py-1 bg-rose-600 text-white rounded-md disabled:opacity-50"
                      >
                        Confirm Lost
                      </button>
                    </div>
                  </div>
                )}

                {activeLead.stage === 'Lost' && activeLead.lostReason && (
                  <p className="mt-2 text-[12px] text-rose-700 font-medium">
                    Lost Reason: {activeLead.lostReason}
                  </p>
                )}
              </div>

              {/* Student & Context Card + Attribution */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                  <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-500">Student Details</h3>
                  <p className="text-[13px] font-semibold text-[#111842]">{activeLead.phone}</p>
                  <p className="text-[12px] text-slate-600">{activeLead.email}</p>
                  <p className="text-[12px] text-slate-600">
                    Status: <span className="font-semibold text-slate-800">{activeLead.currentStatus}</span>
                  </p>
                  <div className="pt-2 flex flex-wrap gap-2">
                    <a
                      href={`tel:${activeLead.phone}`}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[12px] font-semibold text-slate-700"
                    >
                      <Phone className="w-3.5 h-3.5" /> Call
                    </a>
                    <a
                      href={buildWhatsAppUrl(
                        activeLead.phone,
                        `Hi ${activeLead.name}, this is the DegreeChahiye counselling team following up regarding ${activeLead.targetDegree} (${activeLead.university}).`,
                        ''
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[12px] font-semibold text-emerald-700 border border-emerald-200"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => handleLogCall(activeLead.id)}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[12px] font-semibold text-[#1C246B] border border-indigo-200 cursor-pointer"
                    >
                      Log Call
                    </button>
                    <a
                      href={`mailto:${activeLead.email}`}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[12px] font-semibold text-slate-700"
                    >
                      <Mail className="w-3.5 h-3.5" /> Email
                    </a>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 space-y-1.5 bg-slate-50/50">
                  <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-500">Attribution</h3>
                  <p className="text-[12px] text-slate-700">
                    <span className="font-semibold">Source:</span> {activeLead.source}
                  </p>
                  <p className="text-[12px] text-slate-700">
                    <span className="font-semibold">Campaign:</span> {activeLead.attribution.campaign}
                  </p>
                  <p className="text-[12px] text-slate-700">
                    <span className="font-semibold">Ad Set / Keyword:</span> {activeLead.attribution.keyword}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Landing: {activeLead.attribution.landingPage}
                  </p>
                </div>
              </div>

              {/* Assignment & Reminder Bar */}
              <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-500">
                  Assignment & Follow-up Reminder
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Assigned Counsellor</label>
                    <select
                      value={activeLead.counsellor}
                      onChange={(e) => handleAssignCounsellor(activeLead.id, e.target.value)}
                      className="w-full text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white font-medium"
                    >
                      {COUNSELLORS.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Next Follow-up</label>
                    <input
                      type="datetime-local"
                      value={activeLead.followUpAt}
                      onChange={(e) =>
                        setLeads((prev) =>
                          prev.map((l) => (l.id === activeLead.id ? { ...l, followUpAt: e.target.value } : l))
                        )
                      }
                      className="w-full text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] text-slate-500 font-medium">Quick Presets:</span>
                  <button
                    onClick={() => handleReminderPreset(activeLead.id, '+2 hours', 2)}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                  >
                    +2 hours
                  </button>
                  <button
                    onClick={() => handleReminderPreset(activeLead.id, 'Tomorrow 11 AM', 24)}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                  >
                    Tomorrow 11 AM
                  </button>
                  <button
                    onClick={() => handleReminderPreset(activeLead.id, '+3 days', 72)}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                  >
                    +3 days
                  </button>
                </div>
              </div>

              {/* Counselling Notes & Options Shared */}
              <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-500">
                  Counselling Notes & Options Shared
                </h3>
                <p className="text-[12px] text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  {activeLead.notes}
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="Add objective counselling note..."
                    className="flex-1 text-[12px] border border-slate-200 rounded-lg px-3 py-1.5"
                  />
                  <button
                    onClick={() => handleAddNote(activeLead.id)}
                    className="px-3 py-1.5 bg-[#121943] text-white text-[12px] font-semibold rounded-lg"
                  >
                    Save Note
                  </button>
                </div>

                <div className="pt-2">
                  <p className="text-[11px] font-semibold text-slate-500 mb-1.5">Shortlisted Options Discussed:</p>
                  <ul className="space-y-1 mb-2">
                    {activeLead.optionsShared.map((opt, idx) => (
                      <li key={idx} className="text-[12px] text-slate-700 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        {opt}
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newOption}
                      onChange={(e) => setNewOption(e.target.value)}
                      placeholder="Add shortlisted university/course..."
                      className="flex-1 text-[12px] border border-slate-200 rounded-lg px-3 py-1.5"
                    />
                    <button
                      onClick={() => handleAddOption(activeLead.id)}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12px] font-semibold rounded-lg"
                    >
                      + Option
                    </button>
                  </div>
                </div>
              </div>

              {/* Activity Timeline */}
              <div>
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Activity Timeline
                </h3>
                <div className="space-y-3 border-l-2 border-slate-200 pl-4 ml-1.5">
                  {activeLead.timeline.map((item) => (
                    <div key={item.id} className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#121943] absolute -left-[21px] top-1 ring-4 ring-white" />
                      <p className="text-[12px] font-medium text-slate-800">{item.text}</p>
                      <p className="text-[11px] text-slate-400">
                        {item.time} · {item.by}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Lead Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <div>
                <h3 className="text-[16px] font-bold text-[#111842]">Add New Lead</h3>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  Create a single lead or bulk import from CSV / JSON
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="shrink-0 px-6 pt-4 pb-3 border-b border-slate-100 bg-white">
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setAddMode('single')}
                  className={`py-2 px-3 rounded-lg text-[12.5px] font-semibold transition-all ${
                    addMode === 'single'
                      ? 'bg-white text-[#111842] shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Single Entry
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode('bulk')}
                  className={`py-2 px-3 rounded-lg text-[12.5px] font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    addMode === 'bulk'
                      ? 'bg-white text-[#111842] shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Bulk Import (CSV / JSON)
                </button>
              </div>
            </div>

            {addMode === 'single' ? (
              <form onSubmit={handleCreateLead} className="p-6 pt-4 space-y-4 overflow-y-auto">
                {/* Pipeline Stage & Student Status */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                      Pipeline Stage
                    </label>
                    <select
                      value={newLead.stage}
                      onChange={(e) => setNewLead({ ...newLead, stage: e.target.value })}
                      className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943] transition-all"
                    >
                      {STAGES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                      Student Status
                    </label>
                    <select
                      value={newLead.currentStatus}
                      onChange={(e) => setNewLead({ ...newLead, currentStatus: e.target.value })}
                      className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943] transition-all"
                    >
                      <option value="Working">Working</option>
                      <option value="Student">Student</option>
                      <option value="Fresh Graduate">Fresh Graduate</option>
                      <option value="Job Seeker">Job Seeker</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                {/* Student Details */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Student Details</div>
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Student Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      required
                      placeholder="e.g., Aarav Sharma"
                      value={newLead.name}
                      onChange={(e) => setNewLead({ ...newLead, name: e.target.value })}
                      className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943] transition-all"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                        Phone <span className="text-rose-500">*</span>
                      </label>
                      <input
                        required
                        placeholder="+91 98765 43210"
                        value={newLead.phone}
                        onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                        className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943] transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                        Email
                      </label>
                      <input
                        placeholder="aarav@example.com"
                        value={newLead.email}
                        onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                        className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943] transition-all"
                      />
                    </div>
                  </div>
                  {newLead.phone.trim().length >= 6 &&
                    leads.some((l) => l.phone.replace(/\s+/g, '').includes(newLead.phone.replace(/\s+/g, ''))) && (
                      <p className="text-[11.5px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                        Possible duplicate: A lead with a matching phone number already exists.
                      </p>
                    )}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                        Target Degree
                      </label>
                      <input
                        placeholder="e.g., Online MBA"
                        value={newLead.targetDegree}
                        onChange={(e) => setNewLead({ ...newLead, targetDegree: e.target.value })}
                        className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943] transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                        Preferred University
                      </label>
                      <input
                        placeholder="e.g., Amity Online"
                        value={newLead.university}
                        onChange={(e) => setNewLead({ ...newLead, university: e.target.value })}
                        className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943] transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* Attribution */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Attribution</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">Source</label>
                      <input
                        readOnly
                        value={newLead.source}
                        className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2 bg-slate-100 text-slate-600 cursor-not-allowed focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">Campaign</label>
                      <input
                        readOnly
                        value={newLead.campaign}
                        className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2 bg-slate-100 text-slate-600 cursor-not-allowed focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">Ad Set</label>
                      <input
                        placeholder="Admin_Portal"
                        value={newLead.adSet}
                        onChange={(e) => setNewLead({ ...newLead, adSet: e.target.value })}
                        className="w-full text-[12.5px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">Keyword</label>
                      <input
                        placeholder="-"
                        value={newLead.keyword}
                        onChange={(e) => setNewLead({ ...newLead, keyword: e.target.value })}
                        className="w-full text-[12.5px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">Landing Page</label>
                      <input
                        placeholder="/admin/crm"
                        value={newLead.landingPage}
                        onChange={(e) => setNewLead({ ...newLead, landingPage: e.target.value })}
                        className="w-full text-[12.5px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943]"
                      />
                    </div>
                  </div>
                </div>

                {/* Assignment & Follow-up Reminder */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Assignment &amp; Follow-up Reminder
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                        Assigned Counsellor
                      </label>
                      <select
                        value={newLead.counsellor}
                        onChange={(e) => setNewLead({ ...newLead, counsellor: e.target.value })}
                        className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943] transition-all"
                      >
                        {COUNSELLORS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                        Next Follow-up
                      </label>
                      <input
                        type="datetime-local"
                        value={newLead.followUpAt}
                        onChange={(e) => setNewLead({ ...newLead, followUpAt: e.target.value })}
                        className="w-full text-[12.5px] border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943]"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] text-slate-500">Quick Presets:</span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewLead({
                          ...newLead,
                          followUpAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 16),
                        })
                      }
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
                    >
                      +2 hours
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const d = new Date(Date.now() + 24 * 3600 * 1000);
                        d.setHours(11, 0, 0, 0);
                        setNewLead({ ...newLead, followUpAt: d.toISOString().slice(0, 16) });
                      }}
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
                    >
                      Tomorrow 11 AM
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setNewLead({
                          ...newLead,
                          followUpAt: new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString().slice(0, 16),
                        })
                      }
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
                    >
                      +3 days
                    </button>
                  </div>
                </div>

                {/* Counselling Notes & Options Shared */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Counselling Notes &amp; Options Shared
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Initial Counselling Note
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Add objective counselling note..."
                      value={newLead.notes}
                      onChange={(e) => setNewLead({ ...newLead, notes: e.target.value })}
                      className="w-full text-[12.5px] border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Shortlisted Options Discussed (comma-separated)
                    </label>
                    <input
                      placeholder="e.g., Amity Online MBA, Manipal Online MBA"
                      value={newLead.optionsSharedText}
                      onChange={(e) => setNewLead({ ...newLead, optionsSharedText: e.target.value })}
                      className="w-full text-[12.5px] border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943]"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 text-[12.5px] font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#121943] hover:bg-[#1a245e] text-white text-[12.5px] font-semibold rounded-lg shadow-sm transition-colors"
                  >
                    Create Lead
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleBulkImport} className="p-6 pt-4 space-y-3.5">
                {/* File Upload Dropzone */}
                <label className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-slate-200 hover:border-[#121943]/40 bg-slate-50/70 hover:bg-slate-50 rounded-xl p-4 cursor-pointer transition-all">
                  <Upload className="w-5 h-5 text-[#121943]" />
                  <span className="text-[12.5px] font-semibold text-[#111842]">
                    {bulkFileName ? `Selected: ${bulkFileName}` : 'Click to upload .csv or .json file'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Or paste CSV / JSON data directly below
                  </span>
                  <input
                    type="file"
                    accept=".csv,.json,text/csv,application/json"
                    onChange={handleBulkFileUpload}
                    className="hidden"
                  />
                </label>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11.5px] font-semibold text-slate-600">
                      Paste CSV or JSON Data
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setBulkFileName('');
                        setBulkText(
                          'name,phone,email,targetDegree,university,source\nRohan Verma,+91 9811122334,rohan@example.com,Online MBA,Amity Online,Website Form\nSneha Nair,+91 9822233445,sneha@example.com,Online MCA,Manipal Online,Google Ads'
                        );
                      }}
                      className="text-[11px] font-semibold text-[#121943] hover:underline"
                    >
                      Load sample CSV
                    </button>
                  </div>
                  <textarea
                    rows={5}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={`name,phone,email,targetDegree,university,source\nAarav Sharma,+91 9876543210,aarav@example.com,Online MBA,Amity Online,Website Form`}
                    className="w-full font-mono text-[11.5px] border border-slate-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#121943]/15 focus:border-[#121943] transition-all"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Required fields: <span className="font-semibold text-slate-600">name</span>,{' '}
                    <span className="font-semibold text-slate-600">phone</span>. Optional: email, targetDegree, university, source, counsellor.
                  </p>
                </div>

                {/* Validation / Preview Banner */}
                {bulkText.trim() && (
                  parsedBulkResult.error ? (
                    <div className="flex items-start gap-2 text-[12px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{parsedBulkResult.error}</span>
                    </div>
                  ) : (
                    <div className="bg-emerald-50/80 border border-emerald-200 rounded-lg px-3 py-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[12px] font-semibold text-emerald-800">
                        <span>Ready to import {parsedBulkResult.valid.length} lead(s)</span>
                        {parsedBulkResult.skipped > 0 && (
                          <span className="text-amber-700 font-medium">
                            {parsedBulkResult.skipped} skipped (missing name/phone)
                          </span>
                        )}
                      </div>
                      {parsedBulkResult.valid.length > 0 && (
                        <div className="text-[11px] text-emerald-700 space-y-0.5 max-h-20 overflow-y-auto">
                          {parsedBulkResult.valid.slice(0, 3).map((item, idx) => (
                            <div key={idx} className="truncate">
                              • {item.name} ({item.phone}){item.targetDegree ? ` — ${item.targetDegree}` : ''}
                            </div>
                          ))}
                          {parsedBulkResult.valid.length > 3 && (
                            <div className="text-emerald-600 italic">
                              + {parsedBulkResult.valid.length - 3} more...
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                )}

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 text-[12.5px] font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={parsedBulkResult.valid.length === 0}
                    className="px-4 py-2 bg-[#121943] hover:bg-[#1a245e] disabled:opacity-40 disabled:cursor-not-allowed text-white text-[12.5px] font-semibold rounded-lg shadow-sm transition-colors"
                  >
                    Import {parsedBulkResult.valid.length > 0 ? `${parsedBulkResult.valid.length} ` : ''}Leads
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

