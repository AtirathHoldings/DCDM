import React, { useState, useMemo } from 'react';
import {
  Phone,
  MessageCircle,
  Mail,
  UserPlus,
  Flag,
  ExternalLink,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { buildWhatsAppUrl } from '../../lib/whatsapp';

export default function StudentEnquiries({
  searchQuery = '',
  enquiries = [],
  setEnquiries,
  counsellorNames = [],
  onNavigate,
  onAssignToCounsellor,
  onFlagDataIssue,
}) {
  const [filterMode, setFilterMode] = useState('All');
  const [selectedId, setSelectedId] = useState(() => enquiries[0]?.id ?? null);
  const [selectedCounsellor, setSelectedCounsellor] = useState(() => counsellorNames[0] || '');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [actionToast, setActionToast] = useState('');

  const effectiveCounsellor =
    selectedCounsellor && counsellorNames.includes(selectedCounsellor)
      ? selectedCounsellor
      : counsellorNames[0] || '';

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return enquiries.filter((e) => {
      const mQ =
        !q ||
        e.student.toLowerCase().includes(q) ||
        e.course.toLowerCase().includes(q) ||
        e.university.toLowerCase().includes(q);
      if (!mQ) return false;
      if (filterMode === 'Unread') return e.status === 'Unread';
      if (filterMode === 'Ask counsellor') return e.source === 'Ask counsellor';
      return true;
    });
  }, [enquiries, filterMode, searchQuery]);

  const active = enquiries.find((e) => e.id === selectedId) || filtered[0] || enquiries[0];

  const triggerToast = (msg) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(''), 3000);
  };

  const handleAssignCounsellor = () => {
    if (!active || !effectiveCounsellor) return;
    setEnquiries((prev) =>
      prev.map((e) =>
        e.id === active.id ? { ...e, status: 'Assigned', counsellor: effectiveCounsellor } : e
      )
    );
    if (onAssignToCounsellor) {
      onAssignToCounsellor(active, effectiveCounsellor);
    }
    setShowAssignModal(false);
    triggerToast(`Assigned ${active.student} to ${effectiveCounsellor} & synced to CRM.`);
  };

  const handleFlag = () => {
    if (!active) return;
    setEnquiries((prev) =>
      prev.map((e) =>
        e.id === active.id ? { ...e, status: e.status === 'Unread' ? 'Reviewed' : e.status } : e
      )
    );
    onFlagDataIssue?.(active);
    triggerToast(`Flagged "${active.triggerField}" for ${active.university} to Courses & Dashboard Queue.`);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#111842] tracking-tight">
            Student Enquiry Management
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Triage specific questions and &quot;Ask counsellor&quot; requests before or alongside
            CRM pipeline tracking.
          </p>
        </div>
        {actionToast && (
          <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 px-3.5 py-1.5 rounded-lg text-[12px] font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            {actionToast}
          </div>
        )}
      </div>

      {/* Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Enquiry Queue */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
          <div className="p-3 border-b border-slate-100 flex flex-wrap items-center gap-1.5">
            {['All', 'Unread', 'Ask counsellor'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterMode(tab)}
                className={`px-3 py-1 rounded-lg text-[11.5px] font-semibold transition-colors ${
                  filterMode === tab
                    ? 'bg-[#1C246B] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
            {filtered.map((item) => {
              const isSelected = active?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    isSelected ? 'bg-indigo-50/50 border-l-4 border-[#1C246B]' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[13px] text-[#111842]">{item.student}</span>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {item.timestamp}
                    </span>
                  </div>
                  <div className="text-[12px] font-medium text-[#262B8C] mt-0.5 truncate">
                    {item.course}
                  </div>
                  <div className="text-[11.5px] text-slate-500 mt-1 line-clamp-1">
                    {item.question}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                        item.status === 'Unread'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : item.status === 'Converted'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.status}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#1C246B] text-[10.5px] font-semibold">
                      {item.source}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Enquiry Detail & Quick Actions */}
        {active && (
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-5 space-y-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-[17px] font-bold text-[#111842]">{active.student}</h2>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  {active.phone} · {active.email} · Assigned: <strong>{active.counsellor}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`tel:${active.phone}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Phone className="w-3.5 h-3.5 text-[#1C246B]" />
                  Call
                </a>
                <a
                  href={buildWhatsAppUrl(
                    active.phone,
                    `Hi ${active.student}, this is the DegreeChahiye counselling team following up on your enquiry for ${active.course} (${active.university}).`,
                    ''
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    const digits = String(active.phone || '').replace(/\D/g, '');
                    if (digits.length < 10) {
                      e.preventDefault();
                      triggerToast(`No valid phone number for ${active.student}`);
                      return;
                    }
                    triggerToast(`Opened WhatsApp chat with ${active.student}`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
                <a
                  href={`mailto:${active.email}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Mail className="w-3.5 h-3.5 text-slate-600" />
                  Email
                </a>
              </div>
            </div>

            {/* Source Context */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-1.5 text-[12px]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Exact Trigger Context
              </div>
              <div className="font-semibold text-[#111842]">
                {active.course} — {active.university}
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>
                  Clicked from: <strong>{active.triggerField}</strong>
                </span>
                <span className="inline-flex items-center gap-1 text-[#262B8C] font-medium">
                  {active.pageUrl} <ExternalLink className="w-3 h-3" />
                </span>
              </div>
            </div>

            {/* Student Question */}
            <div>
              <h3 className="text-[12.5px] font-bold text-[#111842] mb-1.5">
                Student Question &amp; Notes
              </h3>
              <div className="border border-slate-200 rounded-xl p-4 text-[13px] text-slate-700 leading-relaxed bg-white">
                {active.question}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleFlag}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[12px] font-semibold hover:bg-[#FDE68A]/70"
              >
                <Flag className="w-3.5 h-3.5 text-[#D97706]" />
                Flag Data Issue
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('crm')}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Open CRM Pipeline
                </button>
                <button
                  type="button"
                  onClick={() => setShowAssignModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C246B] hover:bg-[#121943] text-white text-[12.5px] font-semibold transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Assign to Counsellor
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      {/* Assign to Counsellor Modal */}
      {showAssignModal && active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-[#121943] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-bold">Assign to Counsellor</h3>
                <p className="text-[12px] text-slate-300 mt-0.5">
                  {active.student} · {active.course}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="text-slate-300 hover:text-white text-[13px] font-semibold"
              >
                Close
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                  Select Counsellor
                </label>
                <select
                  value={effectiveCounsellor}
                  onChange={(e) => setSelectedCounsellor(e.target.value)}
                  className="w-full text-[13px] border border-slate-200 rounded-lg px-3 py-2.5 bg-slate-50 text-[#111842] font-medium"
                >
                  {counsellorNames.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>
              <p className="text-[12px] text-slate-500">
                Confirming will assign this enquiry to <strong>{effectiveCounsellor}</strong> and sync it to{' '}
                <strong>CRM &amp; Leads</strong> &amp; <strong>Counsellor Management</strong>.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2 text-[12px] font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAssignCounsellor}
                  className="px-4 py-2 bg-[#121943] hover:bg-[#1E275E] text-white text-[12px] font-semibold rounded-lg cursor-pointer"
                >
                  Confirm &amp; Sync to CRM
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

