import React, { useMemo, useState } from 'react';
import {
  Star,
  CheckCircle2,
  XCircle,
  Flag,
  ShieldAlert,
  MessageSquareReply,
  Search,
  Download,
  Trash2,
  BadgeCheck,
  Edit3,
  ExternalLink,
  Clock,
} from 'lucide-react';
import { getAdminSessionUser } from '../data/counsellorsData';

const STATUS_BADGES = {
  Pending: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Flagged: 'bg-orange-50 text-orange-700 border-orange-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

const REPLY_TEMPLATES = [
  {
    label: 'Thank student',
    text: 'Thank you for sharing your honest experience! Our counselling team is always available if you need help during your programme.',
  },
  {
    label: 'Address concern',
    text: 'Thank you for bringing this to our notice. Our academic support desk has noted your feedback and a senior counsellor will reach out to assist you directly.',
  },
  {
    label: 'Clarify fees & UGC-DEB',
    text: 'Thanks for reviewing! For the latest 2026-27 UGC-DEB approvals and official semester fee structure, please refer to deb.ugc.ac.in or message our team.',
  },
];

function renderStars(rating) {
  const n = Math.max(1, Math.min(5, Number(rating) || 5));
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

function formatDate(iso) {
  if (!iso) return 'Recently';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function StudentReviews({
  searchQuery = '',
  reviews = [],
  setReviews,
}) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [ratingFilter, setRatingFilter] = useState('All');
  const [verifiedFilter, setVerifiedFilter] = useState('All');
  const [localSearch, setLocalSearch] = useState('');
  const [selectedId, setSelectedId] = useState(() => reviews[0]?.id ?? null);
  const [replyDraft, setReplyDraft] = useState(() => reviews[0]?.adminReply || '');
  const [editingBody, setEditingBody] = useState(false);
  const [bodyDraft, setBodyDraft] = useState(() => reviews[0]?.body || '');
  const [flagReasonDraft, setFlagReasonDraft] = useState(() => reviews[0]?.flaggedReason || '');
  const [toast, setToast] = useState('');
  const [adminUser] = useState(getAdminSessionUser);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const effectiveSearch = (localSearch || searchQuery).trim().toLowerCase();

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      const mQ =
        !effectiveSearch ||
        (r.name || '').toLowerCase().includes(effectiveSearch) ||
        (r.university || '').toLowerCase().includes(effectiveSearch) ||
        (r.email || '').toLowerCase().includes(effectiveSearch) ||
        (r.body || '').toLowerCase().includes(effectiveSearch);
      const st = r.status || 'Approved';
      const mS = statusFilter === 'All' || st === statusFilter;
      const mR =
        ratingFilter === 'All' ||
        (ratingFilter === 'low' ? Number(r.rating) <= 2 : Number(r.rating) === Number(ratingFilter));
      const mV =
        verifiedFilter === 'All' ||
        (verifiedFilter === 'verified' ? Boolean(r.verified) : !r.verified);
      return mQ && mS && mR && mV;
    });
  }, [reviews, effectiveSearch, statusFilter, ratingFilter, verifiedFilter]);

  const selected = useMemo(
    () => filtered.find((r) => r.id === selectedId) || reviews.find((r) => r.id === selectedId) || filtered[0] || null,
    [filtered, reviews, selectedId]
  );

  const stats = useMemo(() => {
    const approved = reviews.filter((r) => (r.status || 'Approved') === 'Approved');
    const pending = reviews.filter((r) => r.status === 'Pending');
    const blocked = reviews.filter((r) => r.status === 'Flagged' || r.status === 'Rejected');
    const avg = approved.length
      ? (approved.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / approved.length).toFixed(1)
      : '0.0';
    return {
      total: reviews.length,
      pending: pending.length,
      approved: approved.length,
      blocked: blocked.length,
      avg,
    };
  }, [reviews]);

  const selectReview = (rev) => {
    setSelectedId(rev.id);
    setReplyDraft(rev.adminReply || '');
    setEditingBody(false);
    setBodyDraft(rev.body || '');
    setFlagReasonDraft(rev.flaggedReason || '');
  };

  const updateReview = (id, patch, message) => {
    setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    if (message) showToast(message);
  };

  const handleSetStatus = (rev, nextStatus) => {
    const reason =
      nextStatus === 'Flagged' || nextStatus === 'Rejected'
        ? flagReasonDraft.trim() ||
          rev.flaggedReason ||
          'Held by Admin moderation (suspected negative campaign / unverified claim)'
        : '';
    updateReview(
      rev.id,
      { status: nextStatus, flaggedReason: reason },
      `Review by ${rev.name} marked as ${nextStatus}.`
    );
  };

  const handleToggleVerified = (rev) => {
    const next = !rev.verified;
    updateReview(
      rev.id,
      { verified: next },
      next
        ? `Marked ${rev.name} as Verified student (ID checked).`
        : `Removed Verified student badge from ${rev.name}.`
    );
  };

  const handleClearIdDoc = (rev) => {
    updateReview(
      rev.id,
      { idDoc: '', verified: true },
      `Verified ${rev.name} and purged uploaded ID document per privacy policy.`
    );
  };

  const handleSaveBodyEdit = (rev) => {
    if (!bodyDraft.trim()) return;
    updateReview(rev.id, { body: bodyDraft.trim() }, 'Updated / redacted review text.');
    setEditingBody(false);
  };

  const handleSaveReply = (rev) => {
    const text = replyDraft.trim();
    if (!text) return;
    updateReview(
      rev.id,
      {
        adminReply: text,
        adminReplyBy: adminUser.name,
        adminReplyAt: new Date().toISOString(),
      },
      `Published official reply to ${rev.name}'s review.`
    );
  };

  const handleRemoveReply = (rev) => {
    setReplyDraft('');
    updateReview(
      rev.id,
      { adminReply: '', adminReplyBy: '', adminReplyAt: '' },
      'Removed admin reply.'
    );
  };

  const handleDeleteReview = (rev) => {
    setReviews((prev) => prev.filter((r) => r.id !== rev.id));
    if (selectedId === rev.id) setSelectedId(null);
    showToast(`Deleted review by ${rev.name}.`);
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Status',
      'Rating',
      'Student Name',
      'Phone (Private)',
      'Email (Private)',
      'University',
      'Programme',
      'Verified Student',
      'Review Text',
      'Admin Reply',
      'Replied By',
      'Created At',
    ];
    const rows = filtered.map((r) => [
      r.id,
      r.status || 'Approved',
      r.rating,
      r.name,
      r.phone || '',
      r.email || '',
      r.university,
      r.programme || '',
      r.verified ? 'Yes' : 'No',
      r.body,
      r.adminReply || '',
      r.adminReplyBy || '',
      r.createdAt || '',
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student-reviews-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filtered.length} review(s) to CSV.`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[21px] font-bold text-[#111842] tracking-tight">
              Student Reviews Moderation
            </h1>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10.5px] font-bold border border-amber-200 whitespace-nowrap">
              <ShieldAlert className="w-3 h-3" />
              Anti-Spam &amp; Negative Campaign Shield
            </span>
          </div>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Approve, verify student IDs, filter suspicious competitor attacks, and publish official
            Admin replies shown on the public Reviews page.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/reviews"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-[12px] font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View Public Page
          </a>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#121943] text-white text-[12px] font-semibold hover:bg-[#1E275E] whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {toast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-[12.5px] font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          {toast}
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('All')}
          className="bg-white rounded-xl border border-slate-200/80 p-3.5 text-left hover:border-[#121943]/30 cursor-pointer"
        >
          <p className="text-[11.5px] font-semibold text-slate-500">Total Submitted</p>
          <p className="text-[22px] font-bold text-[#111842] mt-1">{stats.total}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Pending')}
          className="bg-amber-50/70 rounded-xl border border-amber-200 p-3.5 text-left hover:bg-amber-100/60 cursor-pointer"
        >
          <p className="text-[11.5px] font-semibold text-amber-800">Pending Approval</p>
          <p className="text-[22px] font-bold text-amber-950 mt-1">{stats.pending}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Approved')}
          className="bg-white rounded-xl border border-slate-200/80 p-3.5 text-left hover:border-emerald-300 cursor-pointer"
        >
          <p className="text-[11.5px] font-semibold text-emerald-700">Live on Website</p>
          <p className="text-[22px] font-bold text-emerald-800 mt-1">{stats.approved}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Flagged')}
          className="bg-rose-50/60 rounded-xl border border-rose-200 p-3.5 text-left hover:bg-rose-100/60 cursor-pointer"
        >
          <p className="text-[11.5px] font-semibold text-rose-700">Flagged / Hidden</p>
          <p className="text-[22px] font-bold text-rose-800 mt-1">{stats.blocked}</p>
        </button>

        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5">
          <p className="text-[11.5px] font-semibold text-slate-500 flex items-center gap-1">
            <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" /> Published Rating
          </p>
          <p className="text-[22px] font-bold text-[#111842] mt-1">
            {stats.avg} <span className="text-[12px] font-medium text-slate-400">/ 5</span>
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[210px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search student, university, email, or review text..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-[12.5px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['All', 'Pending', 'Approved', 'Flagged', 'Rejected'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#121943] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}

          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 font-medium"
          >
            <option value="All">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="low">1–2 Stars (Low)</option>
          </select>

          <select
            value={verifiedFilter}
            onChange={(e) => setVerifiedFilter(e.target.value)}
            className="text-[12px] border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 font-medium"
          >
            <option value="All">All Verification</option>
            <option value="verified">Verified Student</option>
            <option value="unverified">Unverified</option>
          </select>
        </div>
      </div>

      {/* Split List & Moderation Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Review Queue */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-xs">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-slate-500">
              No student reviews match these filters.
            </div>
          ) : (
            filtered.map((rev) => {
              const st = rev.status || 'Approved';
              const isSelected = selected?.id === rev.id;
              return (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => selectReview(rev)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    isSelected ? 'bg-indigo-50/70 border-l-4 border-[#121943]' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[13px] font-bold text-[#111842]">{rev.name}</span>
                      <p className="text-[11.5px] text-slate-500">
                        {rev.university}
                        {rev.programme ? ` · ${rev.programme}` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                        STATUS_BADGES[st] || 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {st}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-1.5 text-[12px]">
                    <span className="text-[#F59E0B] font-bold tracking-wider">
                      {renderStars(rev.rating)}
                    </span>
                    {rev.verified && (
                      <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                        <BadgeCheck className="w-3 h-3" /> Verified
                      </span>
                    )}
                    {rev.adminReply && (
                      <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[#1C246B] bg-indigo-50 px-1.5 py-0.5 rounded">
                        <MessageSquareReply className="w-3 h-3" /> Replied
                      </span>
                    )}
                  </div>

                  <p className="text-[12px] text-slate-600 mt-1.5 line-clamp-2">{rev.body}</p>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail, Moderation & Reply Panel */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs space-y-5">
          {!selected ? (
            <div className="py-12 text-center text-[13px] text-slate-500">
              Select a student review from the left queue to inspect, moderate, or reply.
            </div>
          ) : (
            <>
              {/* Review Header & Student Contact Verification */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[17px] font-bold text-[#111842]">{selected.name}</h2>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        STATUS_BADGES[selected.status || 'Approved']
                      }`}
                    >
                      {selected.status || 'Approved'}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-slate-600 mt-0.5">
                    {selected.university}
                    {selected.programme ? ` · ${selected.programme}` : ''}
                    {selected.relation ? ` · ${selected.relation}` : ''}
                  </p>
                  <p className="text-[11.5px] text-slate-400 mt-1 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Submitted {formatDate(selected.createdAt)}
                    {selected.phone ? ` · Phone: ${selected.phone}` : ''}
                    {selected.email ? ` · Email: ${selected.email}` : ''}
                  </p>
                </div>

                <div className="text-right">
                  <div className="text-[#F59E0B] text-[18px] font-bold tracking-wider">
                    {renderStars(selected.rating)}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleVerified(selected)}
                    className={`mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      selected.verified
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <BadgeCheck className="w-3.5 h-3.5" />
                    {selected.verified ? 'Verified Student' : 'Mark ID Verified'}
                  </button>
                </div>
              </div>

              {/* Negative Campaign / Spam Warning */}
              {(selected.flaggedReason || (!selected.verified && Number(selected.rating) <= 2)) && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[12px] text-amber-900 space-y-2">
                  <div className="flex items-start gap-2 font-semibold">
                    <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      {selected.flaggedReason ||
                        'Low-rating unverified review — verify student phone/email or ID card before approving live.'}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={flagReasonDraft}
                    onChange={(e) => setFlagReasonDraft(e.target.value)}
                    placeholder="Moderation note (e.g., Competitor spam / awaiting call confirmation)"
                    className="w-full bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 text-[12px] text-slate-700"
                  />
                </div>
              )}

              {/* Uploaded ID Card Inspection */}
              {selected.idDoc && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#111842]">
                      Uploaded Student ID Card (Private Verification)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleClearIdDoc(selected)}
                      className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 cursor-pointer"
                    >
                      Verify &amp; Purge ID
                    </button>
                  </div>
                  {selected.idDoc.startsWith('data:image/') ? (
                    <img
                      src={selected.idDoc}
                      alt="Uploaded Student ID"
                      className="max-h-44 rounded-lg border border-slate-200 bg-white object-contain"
                    />
                  ) : (
                    <a
                      href={selected.idDoc}
                      download={`student-id-${selected.id}.pdf`}
                      className="text-[12px] font-semibold text-[#1C246B] underline"
                    >
                      Download Uploaded PDF ID
                    </a>
                  )}
                </div>
              )}

              {/* Review Body + Inline Redact/Edit */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-slate-600">Student Review Content</span>
                  <button
                    type="button"
                    onClick={() => {
                      setBodyDraft(selected.body);
                      setEditingBody((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#1C246B] hover:underline cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {editingBody ? 'Cancel Edit' : 'Redact / Edit Text'}
                  </button>
                </div>

                {editingBody ? (
                  <div className="space-y-2">
                    <textarea
                      rows={4}
                      value={bodyDraft}
                      onChange={(e) => setBodyDraft(e.target.value)}
                      className="w-full border border-slate-200 rounded-lg p-3 text-[12.5px] text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveBodyEdit(selected)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#121943] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      Save Edited Text
                    </button>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 text-[13px] text-slate-700 leading-relaxed">
                    {selected.body}
                  </div>
                )}
              </div>

              {/* Moderation Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleSetStatus(selected, 'Approved')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Approve &amp; Publish
                </button>
                <button
                  type="button"
                  onClick={() => handleSetStatus(selected, 'Flagged')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[12px] font-semibold cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Flag Suspicious
                </button>
                <button
                  type="button"
                  onClick={() => handleSetStatus(selected, 'Rejected')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[12px] font-semibold cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject &amp; Hide
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteReview(selected)}
                  className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-rose-50 hover:text-rose-700 text-slate-500 text-[12px] font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>

              {/* Official Admin Reply Box */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-[#111842] flex items-center gap-1.5">
                    <MessageSquareReply className="w-4 h-4 text-[#F59E0B]" />
                    Official Admin Reply (Displayed on Public Website)
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {REPLY_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => setReplyDraft(tpl.text)}
                        className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder="Write an official response from DegreeChahiye Team..."
                  className="w-full border border-slate-200 rounded-xl p-3 text-[12.5px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/15"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    {selected.adminReply
                      ? `Last replied by ${selected.adminReplyBy || 'Admin'} (${formatDate(
                          selected.adminReplyAt
                        )})`
                      : 'Only visible publicly when review status is Approved.'}
                  </span>
                  <div className="flex items-center gap-2">
                    {selected.adminReply && (
                      <button
                        type="button"
                        onClick={() => handleRemoveReply(selected)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 text-[12px] font-semibold cursor-pointer"
                      >
                        Remove Reply
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSaveReply(selected)}
                      className="px-4 py-1.5 rounded-lg bg-[#121943] hover:bg-[#1E275E] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      {selected.adminReply ? 'Update Reply' : 'Publish Reply'}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
