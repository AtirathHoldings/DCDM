import React, { useState } from 'react';
import { X, Building2, ShieldCheck, Award, AlertTriangle, Upload, Trash2 } from 'lucide-react';
import {
  UNIVERSITY_STATES,
  UNIVERSITY_TYPES,
  toSlug,
  getInitialsCode,
} from '../data/catalogAdapter';

const PUBLIC_PROGRAMME_CODES = ['MBA', 'MCA', 'MSc', 'BBA', 'BCA', 'MCom', 'MA', 'BCom', 'BA', 'BSc'];

function processLogoFile(file, onSuccess, onError) {
  if (!file) return;
  if (!/^image\//.test(file.type)) {
    onError('Please upload a PNG, JPG, WebP, or SVG image file.');
    return;
  }
  if (file.type === 'image/svg+xml') {
    if (file.size > 250 * 1024) {
      onError('SVG logo must be under 250 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onSuccess(String(reader.result || ''));
    reader.onerror = () => onError('Could not read the SVG logo file.');
    reader.readAsDataURL(file);
    return;
  }

  const img = new Image();
  const objUrl = URL.createObjectURL(file);
  img.onload = () => {
    const maxDim = 240;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(objUrl);
    const outType = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const dataUrl = canvas.toDataURL(outType, 0.85);
    onSuccess(dataUrl);
  };
  img.onerror = () => {
    URL.revokeObjectURL(objUrl);
    onError('Could not decode image file. Try another PNG or JPG.');
  };
  img.src = objUrl;
}

function buildInitialForm(university) {
  const name = university?.name || '';
  const initialProgs =
    Array.isArray(university?.programmes) && university.programmes.length > 0
      ? university.programmes
      : university?.id
      ? ['MBA']
      : ['MBA', 'BBA'];

  return {
    name,
    officialName: university?.officialName || name,
    slug: university?.slug || toSlug(name),
    logoUrl: university?.logoUrl || '',
    logoRemoved: Boolean(university?.logoRemoved),
    programmes: initialProgs,
    session: '2026-27',
    state: university?.state || UNIVERSITY_STATES[0] || 'Uttar Pradesh',
    type: university?.type || UNIVERSITY_TYPES[0] || 'Private',
    portalUrl: university?.portalUrl || 'https://deb.ugc.ac.in',
    entitlementStatus: university?.entitlementStatus || 'Entitled (Online Programmes)',
    validityNote: 'Valid for Academic Session 2026-27',
    ugcVerified: university ? university.ugcStatus === 'Verified Entitled' : true,
    sourceNote:
      university?.sourceNote ||
      'Verified via UGC-DEB public notice F.No. 30-14/2026 (DEB-I) dated 12 Jan 2026.',
    nirfRank: university?.nirf || '—',
    naacGrade: university?.naacGrade || 'A+',
    naacVerified: university ? university.naacBadge === 'Verified' : true,
  };
}

function DrawerContent({ university, onClose, onSave }) {
  const isNew = !university?.id;
  const [form, setForm] = useState(() => buildInitialForm(university));
  const [logoError, setLogoError] = useState('');

  const stateOptions = form.state && !UNIVERSITY_STATES.includes(form.state)
    ? [form.state, ...UNIVERSITY_STATES]
    : UNIVERSITY_STATES;

  const typeOptions = form.type && !UNIVERSITY_TYPES.includes(form.type)
    ? [form.type, ...UNIVERSITY_TYPES]
    : UNIVERSITY_TYPES;

  const gradeBase = ['A++', 'A+', 'A', 'B++', 'B+', 'B', 'N/A'];
  const gradeOptions = form.naacGrade && !gradeBase.includes(form.naacGrade)
    ? [form.naacGrade, ...gradeBase]
    : gradeBase;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = form.name.trim() || form.officialName.trim();
    if (!trimmedName) return;

    onSave({
      ...university,
      id: university?.id || Date.now(),
      code: university?.code || getInitialsCode(trimmedName),
      codeBg: university?.codeBg || 'bg-[#1C246B] text-white',
      logoUrl: form.logoUrl || '',
      logoRemoved: Boolean(form.logoRemoved && !form.logoUrl),
      programmes: form.programmes,
      name: trimmedName,
      officialName: form.officialName.trim() || trimmedName,
      slug: form.slug.trim() || toSlug(trimmedName),
      state: form.state,
      type: form.type,
      portalUrl: form.portalUrl,
      entitlementStatus: form.entitlementStatus,
      ugcStatus: form.ugcVerified ? 'Verified Entitled' : 'Needs Verification',
      sourceNote: form.sourceNote,
      nirf: form.nirfRank || '—',
      naacGrade: form.naacGrade,
      naacBadge: form.naacVerified ? 'Verified' : 'As Stated',
      activeCourses: university?.activeCourses ?? form.programmes.length,
    });
  };

  return (
    <div className="relative w-full max-w-[540px] bg-white h-full shadow-2xl flex flex-col z-10 border-l border-slate-200">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10.5px] font-bold tracking-wider uppercase text-slate-400">
              UNIVERSITY RECORD
            </span>
            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#1C246B] text-[10.5px] font-semibold">
              {isNew ? 'Draft' : 'Live'}
            </span>
          </div>
          <h2 className="text-[17px] font-bold text-[#111842]">
            {isNew ? 'Add New University' : `Edit University: ${university.name}`}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
        {/* 1. Identity & Session */}
        <section className="space-y-3.5">
          <div className="flex items-center gap-2 text-[13px] font-bold text-[#111842]">
            <Building2 className="w-4 h-4 text-[#262B8C]" />
            <span>1. Identity &amp; Session</span>
          </div>

          {/* University Logo Upload */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2">
            <label className="block text-[11.5px] font-semibold text-slate-600">
              University Logo (shown in Admin &amp; Public Website)
            </label>
            <div className="flex items-center gap-3.5">
              {form.logoUrl ? (
                <img
                  src={form.logoUrl}
                  alt={form.name || 'University logo preview'}
                  className="w-14 h-14 rounded-xl object-contain border border-slate-200 bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-[#1C246B] text-white font-bold text-[15px] flex items-center justify-center shrink-0">
                  {getInitialsCode(form.name || 'UNI')}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[12px] font-semibold text-[#111842] cursor-pointer whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5 text-[#262B8C]" />
                  <span>{form.logoUrl ? 'Change Logo' : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      setLogoError('');
                      processLogoFile(
                        file,
                        (dataUrl) => setForm((prev) => ({ ...prev, logoUrl: dataUrl })),
                        (err) => setLogoError(err)
                      );
                      e.target.value = '';
                    }}
                  />
                </label>
                {form.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, logoUrl: '', logoRemoved: true }))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11.5px] font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
            {logoError && <p className="text-[11px] font-semibold text-rose-600">{logoError}</p>}
          </div>

          {/* Offered Online Programmes */}
          <div>
            <label className="block text-[11.5px] font-semibold text-slate-600 mb-1.5">
              Approved Online Programmes (for Public Filters)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PUBLIC_PROGRAMME_CODES.map((code) => {
                const active = form.programmes.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setForm((prev) => {
                        const next = active
                          ? prev.programmes.filter((p) => p !== code)
                          : [...prev.programmes, code];
                        return { ...prev, programmes: next.length ? next : [code] };
                      });
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1C246B] text-white border-[#1C246B]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Amity University Online"
              value={form.name}
              onChange={(e) => {
                const nextName = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  name: nextName,
                  slug: isNew ? toSlug(nextName) : prev.slug,
                }));
              }}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-[#111842] focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
            />
          </div>

          <div>
            <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
              Official Name (matched to deb.ugc.ac.in)
            </label>
            <input
              type="text"
              value={form.officialName}
              onChange={(e) => setForm({ ...form, officialName: e.target.value })}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-[#111842] focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">Slug</label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
              />
            </div>
            <div>
              <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                Academic Session
              </label>
              <input
                type="text"
                value={form.session}
                onChange={(e) => setForm({ ...form, session: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">State</label>
              <select
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
              >
                {stateOptions.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                University Type
              </label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
              >
                {typeOptions.map((tp) => (
                  <option key={tp} value={tp}>{tp}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
              Official Portal URL
            </label>
            <input
              type="url"
              value={form.portalUrl}
              onChange={(e) => setForm({ ...form, portalUrl: e.target.value })}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
            />
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* 2. UGC-DEB Approval & Verification Block */}
        <section className="space-y-3.5">
          <div className="flex items-center gap-2 text-[13px] font-bold text-[#111842]">
            <ShieldCheck className="w-4 h-4 text-[#262B8C]" />
            <span>2. UGC-DEB Approval &amp; Verification Block</span>
          </div>

          <div className="bg-[#FEF3C7]/70 border border-[#FDE68A] rounded-lg px-3.5 py-2.5 flex items-start gap-2.5 text-[11.5px] text-[#92400E]">
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <span>
              Always cross-check programme-wise entitlement on <strong>deb.ugc.ac.in</strong>{' '}
              before toggling Verified status for 2026-27.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                Approval / Entitlement Status
              </label>
              <select
                value={form.entitlementStatus}
                onChange={(e) => setForm({ ...form, entitlementStatus: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
              >
                <option>Entitled (Online Programmes)</option>
                <option>Entitled (ODL &amp; Online)</option>
                <option>Pending Renewal</option>
              </select>
            </div>
            <div>
              <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                Session Validity Note
              </label>
              <input
                type="text"
                value={form.validityNote}
                onChange={(e) => setForm({ ...form, validityNote: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] font-semibold text-slate-600 mb-1.5">
              Verification Toggle
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForm({ ...form, ugcVerified: true })}
                className={`py-2 px-3 rounded-lg text-[11.5px] font-semibold border transition-colors ${
                  form.ugcVerified
                    ? 'bg-[#1C246B] text-white border-[#1C246B]'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Verified against UGC-DEB 2026-27
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, ugcVerified: false })}
                className={`py-2 px-3 rounded-lg text-[11.5px] font-semibold border transition-colors ${
                  !form.ugcVerified
                    ? 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Needs verification / Claimed
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
              Source / Reference Note
            </label>
            <textarea
              rows={2}
              value={form.sourceNote}
              onChange={(e) => setForm({ ...form, sourceNote: e.target.value })}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
            />
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* 3. Rankings & Accreditation Block */}
        <section className="space-y-3.5">
          <div className="flex items-center gap-2 text-[13px] font-bold text-[#111842]">
            <Award className="w-4 h-4 text-[#262B8C]" />
            <span>3. Rankings &amp; Accreditation Block</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                NIRF 2025 Rank (University)
              </label>
              <input
                type="text"
                value={form.nirfRank}
                onChange={(e) => setForm({ ...form, nirfRank: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
              />
            </div>
            <div>
              <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                NAAC Grade
              </label>
              <select
                value={form.naacGrade}
                onChange={(e) => setForm({ ...form, naacGrade: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12.5px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#1C246B]/20"
              >
                {gradeOptions.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] font-semibold text-slate-600 mb-1.5">
              NAAC Verification Toggle
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setForm({ ...form, naacVerified: true })}
                className={`px-3 py-1.5 rounded-lg text-[11.5px] font-semibold border ${
                  form.naacVerified
                    ? 'bg-indigo-50 text-[#1C246B] border-[#1C246B]/30'
                    : 'bg-white text-slate-500 border-slate-200'
                }`}
              >
                Verified
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, naacVerified: false })}
                className={`px-3 py-1.5 rounded-lg text-[11.5px] font-semibold border ${
                  !form.naacVerified
                    ? 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/40'
                    : 'bg-white text-slate-500 border-slate-200'
                }`}
              >
                As Stated
              </button>
            </div>
          </div>
        </section>
      </form>

      {/* Footer */}
      <div className="px-6 py-3.5 border-t border-slate-200 bg-white flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg border border-slate-200 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="px-4 py-2 rounded-lg bg-[#1C246B] hover:bg-[#121943] text-white text-[12.5px] font-semibold transition-colors"
        >
          {isNew ? 'Add University' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}

export default function EditUniversityDrawer({ university, isOpen, onClose, onSave }) {
  if (!isOpen || !university) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#111842]/30 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
      />
      <DrawerContent
        key={university.id ?? 'new'}
        university={university}
        onClose={onClose}
        onSave={onSave}
      />
    </div>
  );
}
