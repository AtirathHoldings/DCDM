import { U, P } from '../../data/universities';
import { UNI_LOGOS } from '../../lib/uniLogos';

const CODE_BADGE_STYLES = [
  'bg-[#1C246B] text-white',
  'bg-[#FEF3C7] text-[#B45309]',
  'bg-indigo-50 text-[#1C246B]',
  'bg-slate-100 text-slate-700',
];

const PROG_TYPE_MAP = {
  MCom: 'M.Com',
  BCom: 'B.Com',
  MSc: 'M.Sc',
  BSc: 'B.Sc',
};

const PROG_META = new Map(P.map((row) => [row[0], { durationLabel: row[1], specsLabel: row[2] }]));

export function toSlug(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getInitialsCode(name) {
  const words = String(name || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !['of', 'and', 'for', 'the', 'university', 'online', 'institute'].includes(w.toLowerCase()));
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  const fallback = String(name || 'DC').replace(/[^a-zA-Z0-9]/g, '');
  return (fallback.slice(0, 2) || 'DC').toUpperCase();
}

function parseNaac(rawNaac) {
  if (!rawNaac) {
    return { grade: 'N/A', badge: 'As Stated' };
  }
  const match = String(rawNaac).match(/(A\+\+|A\+|A|B\+\+|B\+|B|C)/i);
  const grade = match ? match[1].toUpperCase() : String(rawNaac).split(' ')[0];
  const isAsStated = /per university|claimed|stated/i.test(rawNaac);
  return {
    grade: grade || 'N/A',
    badge: isAsStated ? 'As Stated' : 'Verified',
  };
}

function formatTotalFee(rawFee, rawFn) {
  if (typeof rawFn === 'number' && rawFn > 0) {
    return rawFn.toLocaleString('en-IN');
  }
  if (!rawFee) return '';
  const match = String(rawFee).replace(/₹/g, '').match(/[\d,]+/);
  return match ? match[0] : '';
}

export const UNIVERSITY_STATES = [...new Set(U.map((u) => u.s))].sort((a, b) => a.localeCompare(b));
export const UNIVERSITY_TYPES = [...new Set(U.map((u) => u.t))].sort((a, b) => a.localeCompare(b));
export const UNIVERSITY_NAMES = U.map((u) => u.n);

export function buildAdminUniversities() {
  return U.map((u, idx) => {
    const naac = parseNaac(u.naac);
    const firstSrc = u.src ? Object.values(u.src)[0] : '';
    const hasPendingVerification = u.vd
      ? Object.values(u.vd).some((v) => /unverified|pending|verify/i.test(String(v)))
      : false;

    return {
      id: idx + 1,
      code: getInitialsCode(u.n),
      codeBg: CODE_BADGE_STYLES[idx % CODE_BADGE_STYLES.length],
      logoUrl: UNI_LOGOS[u.n] || '',
      name: u.n,
      officialName: u.n,
      slug: toSlug(u.n),
      type: u.t,
      state: u.s,
      ugcStatus: hasPendingVerification ? 'Needs Verification' : 'Verified Entitled',
      nirf: u.nirf || (u.nirfo ? `${u.nirfo} Overall` : '—'),
      naacGrade: naac.grade,
      naacBadge: naac.badge,
      activeCourses: u.c || (Array.isArray(u.p) ? u.p.length : 0),
      programmes: Array.isArray(u.p) ? u.p : [],
      portalUrl: firstSrc || 'https://deb.ugc.ac.in',
      entitlementStatus: u.t === 'State Open' || /IGNOU/i.test(u.n) ? 'Entitled (ODL & Online)' : 'Entitled (Online Programmes)',
    };
  });
}

export function buildAdminCourses() {
  const rows = [];
  let nextId = 1;

  for (const u of U) {
    const progs = Array.isArray(u.p) ? u.p : [];
    for (const progCode of progs) {
      const displayType = PROG_TYPE_MAP[progCode] || progCode;
      const meta = PROG_META.get(progCode);
      const rawFee = u.fees?.[progCode];
      const rawFn = u.fn?.[progCode];
      const feeAmount = formatTotalFee(rawFee, rawFn);
      const feeConfirmed = Boolean(feeAmount);
      const eligText = u.elig?.[progCode] || '';
      const eligibilityConfirmed = Boolean(eligText && !/verify|ask/i.test(eligText));
      const specs = Array.isArray(u.sp?.[progCode]) ? u.sp[progCode] : [];
      const durationMonths = /PG|M|MBA|MCA|MSc|MCom|MA/i.test(progCode) ? '24' : '36';
      const srcUrl = u.src?.[progCode] || (u.src ? Object.values(u.src)[0] : '') || '';
      const specLabel = specs.length ? ` (${specs.slice(0, 2).join(', ')})` : '';

      rows.push({
        id: nextId++,
        name: `Online ${displayType}${specLabel}`,
        university: u.n,
        session: '2026-27',
        type: displayType,
        duration: durationMonths,
        feeConfirmed,
        feeAmount,
        eligibilityConfirmed,
        eligibilityText:
          eligText ||
          (durationMonths === '24'
            ? "Bachelor's degree in any discipline from a recognised university."
            : '10+2 or equivalent from a recognised board.'),
        emiNote: '',
        sourceUrl: srcUrl,
        studyOverview: `${displayType} online degree programme offered by ${u.n} (${u.s}).${
          meta?.specsLabel ? ` Core tracks include ${meta.specsLabel}.` : ''
        }`,
        specialisations: specs.map((name) => ({
          name,
          feeOverride: '',
          confirmed: feeConfirmed,
        })),
      });
    }
  }

  return rows;
}
