import React, { useEffect, useState } from 'react';
import {
  FileText,
  ShieldAlert,
  HelpCircle,
  Plus,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Eye,
  Save,
} from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { fetchCmsContentDb, saveCmsContentDb } from '../../lib/supabaseDb';

const INITIAL_FAQS = [
  {
    id: 1,
    question: 'Are all universities listed on DegreeChahiye UGC-DEB approved for 2026-27?',
    answer:
      'We cross-check every university against the official deb.ugc.ac.in entitlement list for the 2026-27 academic session. Students are still advised to verify programme-wise approval before paying fees.',
    published: true,
  },
  {
    id: 2,
    question: 'Why do some courses say "Ask counsellor" instead of showing a fee?',
    answer:
      'Under our Zero-Guesswork Rule, we never display estimated or unverified fees. If a university brochure or fee structure is pending verification, we show "Ask counsellor" until confirmed.',
    published: true,
  },
  {
    id: 3,
    question: 'Does DegreeChahiye guarantee admission or job placement?',
    answer:
      'No. DegreeChahiye provides objective information and free counselling. We do not guarantee admissions, jobs, or salary hikes.',
    published: false,
  },
];

const CONTENT_STORAGE_KEY = 'dc_admin_content_v1';

function loadStoredContent() {
  try {
    const raw = localStorage.getItem(CONTENT_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore invalid storage
  }
  return null;
}

export default function ContentManagement({ userRole = '' }) {
  const canEditSettings = ['Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'].includes(userRole);
  const [stored] = useState(loadStoredContent);
  const [heroTitle, setHeroTitle] = useState(
    stored?.heroTitle || 'Compare UGC-DEB Approved Online Degrees Without Guesswork'
  );
  const [heroSubtitle, setHeroSubtitle] = useState(
    stored?.heroSubtitle ||
      'Verified fees, NAAC grades, and transparent eligibility for 146 universities across 10 programme types.'
  );
  const [showCounters, setShowCounters] = useState(stored?.showCounters ?? true);
  const [counters, setCounters] = useState(
    stored?.counters || {
      universities: '146 universities listed',
      programmes: '10 programme types',
      session: '2026-27 UGC-DEB session',
    }
  );

  const [globalNotice, setGlobalNotice] = useState(
    stored?.globalNotice ||
      'Important Notice: Please verify programme and session approval directly on deb.ugc.ac.in before paying any university fees. DegreeChahiye provides objective counselling only and does not guarantee admissions, jobs, or salary hikes.'
  );

  const [faqs, setFaqs] = useState(Array.isArray(stored?.faqs) ? stored.faqs : INITIAL_FAQS);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(
        CONTENT_STORAGE_KEY,
        JSON.stringify({ heroTitle, heroSubtitle, showCounters, counters, globalNotice, faqs })
      );
    } catch {
      // Ignore quota errors
    }
  }, [heroTitle, heroSubtitle, showCounters, counters, globalNotice, faqs]);

  const totalChars = heroTitle.length + heroSubtitle.length;
  const densityStatus =
    totalChars <= 160
      ? { label: 'Optimal & Concise', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : totalChars <= 230
      ? { label: 'Moderate Length', color: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]' }
      : { label: 'Too Dense — Simplify', color: 'bg-red-50 text-red-700 border-red-200' };

  const moveFaq = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= faqs.length) return;
    const copy = [...faqs];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setFaqs(copy);
  };

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    fetchCmsContentDb()
      .then((remote) => {
        if (!remote) return;
        if (remote.heroTitle) setHeroTitle(remote.heroTitle);
        if (remote.heroSubtitle) setHeroSubtitle(remote.heroSubtitle);
        if (typeof remote.showCounters === 'boolean') setShowCounters(remote.showCounters);
        if (remote.counters) setCounters(remote.counters);
        if (remote.globalNotice) setGlobalNotice(remote.globalNotice);
        if (Array.isArray(remote.faqs) && remote.faqs.length > 0) setFaqs(remote.faqs);
      })
      .catch(() => {});
  }, []);

  const handleSaveAll = () => {
    if (isSupabaseConfigured) {
      saveCmsContentDb(
        { heroTitle, heroSubtitle, showCounters, counters, globalNotice, faqs },
        { canEditSettings }
      ).catch(() => {});
    }
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#111842] tracking-tight">
            Content &amp; Notices Management
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Keep public pages concise, uncluttered, and aligned with the student-first promise.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {savedBanner && (
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Changes published
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C246B] hover:bg-[#121943] text-white text-[12.5px] font-semibold transition-colors"
          >
            <Save className="w-4 h-4" />
            Save &amp; Publish
          </button>
        </div>
      </div>

      {/* Section Blocks Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-5 space-y-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#262B8C]" />
              <h2 className="text-[14.5px] font-bold text-[#111842]">
                Homepage Hero &amp; Counter Blocks
              </h2>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${densityStatus.color}`}
            >
              Copy Density: {densityStatus.label} ({totalChars} chars)
            </span>
          </div>

          <div>
            <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
              Hero Headline
            </label>
            <input
              type="text"
              value={heroTitle}
              disabled={!canEditSettings}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[13px] font-medium text-[#111842] focus:outline-none focus:ring-2 focus:ring-[#1C246B]/15 disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <div>
            <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
              Hero Subheadline
            </label>
            <textarea
              rows={2}
              value={heroSubtitle}
              disabled={!canEditSettings}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/15 disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[12px] font-bold text-[#111842]">
                Homepage Counter Labels
              </span>
              <label className="flex items-center gap-2 text-[12px] text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCounters}
                  disabled={!canEditSettings}
                  onChange={(e) => setShowCounters(e.target.checked)}
                  className="rounded border-slate-300 text-[#1C246B]"
                />
                Show counters on homepage
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={counters.universities}
                disabled={!canEditSettings}
                onChange={(e) => setCounters({ ...counters, universities: e.target.value })}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-[12px] text-slate-700 disabled:bg-slate-50 disabled:text-slate-500"
              />
              <input
                type="text"
                value={counters.programmes}
                disabled={!canEditSettings}
                onChange={(e) => setCounters({ ...counters, programmes: e.target.value })}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-[12px] text-slate-700 disabled:bg-slate-50 disabled:text-slate-500"
              />
              <input
                type="text"
                value={counters.session}
                disabled={!canEditSettings}
                onChange={(e) => setCounters({ ...counters, session: e.target.value })}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-[12px] text-slate-700 disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
          </div>
        </div>

        {/* Standard Disclaimers & Notices */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 p-5 space-y-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#D97706]" />
            <h2 className="text-[14.5px] font-bold text-[#111842]">
              Standard Disclaimers &amp; Notices
            </h2>
          </div>

          <div className="bg-[#FEF3C7]/70 border border-[#FDE68A] rounded-lg p-3 text-[11.5px] text-[#92400E]">
            {canEditSettings
              ? 'Global compliance notice appears on university pages, course cards, and enquiry forms.'
              : 'Read-only for Editors. Contact an Admin or Super Admin to update global site settings & notices.'}
          </div>

          <div>
            <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
              Global Student Advisory Text
            </label>
            <textarea
              rows={5}
              value={globalNotice}
              disabled={!canEditSettings}
              onChange={(e) => setGlobalNotice(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/15 disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <div className="flex items-center justify-between text-[11.5px] text-slate-500 pt-1">
            <span>Includes deb.ugc.ac.in verification reminder</span>
            <span className="inline-flex items-center gap-1 text-[#1C246B] font-semibold">
              <Eye className="w-3.5 h-3.5" /> Active on all public pages
            </span>
          </div>
        </div>
      </div>

      {/* FAQ Accordion Manager */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 space-y-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#262B8C]" />
            <h2 className="text-[14.5px] font-bold text-[#111842]">FAQ Accordion Manager</h2>
          </div>
          <button
            type="button"
            onClick={() =>
              setFaqs([
                ...faqs,
                {
                  id: Date.now(),
                  question: 'New Student FAQ Question',
                  answer: 'Enter clear, student-first answer here.',
                  published: false,
                },
              ])
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12px] font-semibold text-[#1C246B] hover:bg-slate-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Add FAQ
          </button>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => (
            <div
              key={faq.id}
              className="border border-slate-200/80 rounded-xl p-4 bg-slate-50/40 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <input
                  type="text"
                  value={faq.question}
                  onChange={(e) => {
                    const copy = [...faqs];
                    copy[idx] = { ...faq, question: e.target.value };
                    setFaqs(copy);
                  }}
                  className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-[13px] font-semibold text-[#111842]"
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveFaq(idx, -1)}
                    className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    title="Move Up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveFaq(idx, 1)}
                    className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    title="Move Down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const copy = [...faqs];
                      copy[idx] = { ...faq, published: !faq.published };
                      setFaqs(copy);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                      faq.published
                        ? 'bg-indigo-50 text-[#1C246B]'
                        : 'bg-[#FEF3C7] text-[#92400E]'
                    }`}
                  >
                    {faq.published ? 'Published' : 'Draft'}
                  </button>
                </div>
              </div>
              <textarea
                rows={2}
                value={faq.answer}
                onChange={(e) => {
                  const copy = [...faqs];
                  copy[idx] = { ...faq, answer: e.target.value };
                  setFaqs(copy);
                }}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-[12px] text-slate-600"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

