import img_digital_marketing from '../assets/digital_marketing.jpg';

import { esc, safeUrl } from './sanitize.js';
import { mountTurnstile } from './turnstile.js';
import img_content_creation from '../assets/content_creation.jpg';
import img_warehouse_logistics from '../assets/warehouse_logistics.jpg';
import img_supply_chain from '../assets/supply_chain.jpg';
import img_ph_pair from '../assets/ph_pair.jpg';
import img_ph_man from '../assets/ph_man.jpg';
import img_ph_woman from '../assets/ph_woman.jpg';
import img_n_student from '../assets/n_student.jpg';
import img_n_hotel from '../assets/n_hotel.jpg';
import img_n_lawyer from '../assets/n_lawyer.jpg';
import img_n_designer from '../assets/n_designer.jpg';
import img_n_finance from '../assets/n_finance.jpg';
import img_n_exec from '../assets/n_exec.jpg';
import img_n_doctor from '../assets/n_doctor.jpg';
import img_n_coder from '../assets/n_coder.jpg';
import img_n_engineer from '../assets/n_engineer.jpg';
import { getPublicCatalog, syncPublicCatalogFromDb } from './liveCatalog.js';
import { isSupabaseConfigured } from './supabaseClient.js';
import {
  fetchPublicApprovedReviewsDb,
  insertEnquiryDb,
  submitPublicReviewDb,
} from './supabaseDb.js';
import {
  WHATSAPP,
  GOVSHORT,
  GOVMSG,
  SCHOL_UNIS,
  P,
  cols,
  isGov,
  govByName,
  SPL,
} from '../data/universities.js';
import { QZ } from '../data/quizQuestions.js';
import { readStoredReviews, saveStoredReviews } from '../data/reviewsData.js';

const SITE_CORPUS = [
  { t: 'Confirm that the university and the exact programme are on the UGC-DEB approved list for the session you are joining (deb.ugc.ac.in). Approval is given per programme and per session.', s: 'Things to note while choosing (Check the approvals first)', g: 0, route: '/guide?open=0' },
  { t: 'For MBA and MCA, ask whether the programme also carries AICTE approval, and ask for the approval letter.', s: 'Things to note while choosing (Check the approvals first)', g: 0, route: '/guide?open=0' },
  { t: 'NAAC grade shows how the whole institution was assessed. Check the grade and its validity date at naac.gov.in.', s: 'Things to note while choosing (Read accreditation and rankings sensibly)', g: 1, route: '/guide?open=1' },
  { t: 'NIRF rank is for the university as a whole (and in separate categories such as Management), not for its online programme.', s: 'Things to note while choosing (Read accreditation and rankings sensibly)', g: 1, route: '/guide?open=1' },
  { t: 'Ask for the full programme fee and the fee per semester or year in rupees, in writing. Add one-time costs: registration, exam, LMS or certificate fees.', s: 'Things to note while choosing (Work out the real total cost)', g: 2, route: '/guide?open=2' },
  { t: 'No-cost EMI can still carry processing charges or conditions. Read the terms and compare with paying by semester.', s: 'Things to note while choosing (Work out the real total cost)', g: 2, route: '/guide?open=2' },
  { t: 'Ask for the refund policy: what is refunded if you withdraw, and until what date.', s: 'Things to note while choosing (Work out the real total cost)', g: 2, route: '/guide?open=2' },
  { t: 'Check minimum marks, subject requirements (for example mathematics for some MCA and MSc programmes) and whether a bridge course is needed.', s: 'Things to note while choosing (Match eligibility, duration and dates)', g: 3, route: '/guide?open=3' },
  { t: 'Ask whether exams are online proctored or held at physical exam centres, where the centres are, and how rescheduling and re-attempts work.', s: 'Things to note while choosing (Understand how classes and exams work)', g: 5, route: '/guide?open=5' },
  { t: 'Placement assistance usually means resume help, interview practice and job portals, not a guaranteed job.', s: 'Things to note while choosing (Ask about support and career help)', g: 6, route: '/guide?open=6' },
  { t: 'For government jobs and exams, read the recruiting body’s rules on online and distance degrees.', s: 'Things to note while choosing (Check the degree will be accepted where you need it)', g: 7, route: '/guide?open=7' },
  { t: 'Pay only to the university’s official account and get a receipt in the university’s name. Check that the institution is not on UGC’s list of fake universities.', s: 'Things to note while choosing (Protect yourself from false claims)', g: 8, route: '/guide?open=8' },
  { t: 'Online programmes offer placement assistance: a career cell, job portals, resume and interview help. The placement team opens doors; it does not promise a job.', s: 'Support, not a guarantee', route: '/careers' },
  { t: 'Published salary pages show the same job title paying from about ₹1.3 lakh to ₹23 lakh a year, depending on employer and experience. Average salary hikes in India were about 9% in 2024.', s: 'Pay varies enormously', route: '/careers' },
  { t: 'NIRF ranks the whole university, not its online programme. Approval, accreditation and the specialisation come first; rank is a tie-breaker.', s: 'Does the university’s ranking matter?', route: '/careers#pl-rank' },
  { t: 'DegreeChahiye is a brand of Degedu Solutions Private Limited, based in Kolkata, India. We are an information and counselling service, not a university.', s: 'Who we are', route: '/about' },
  { t: 'The universities and programmes listed come from the UGC-DEB 2026-27 online lists. Fees, eligibility and specialisations come from the universities’ own programme pages and brochures.', s: 'How we get our information', route: '/about#about-data' },
];

export function mountAppController({ onNavigate } = {}) {
  let { universities: U, logos: UNI_LOGOS } = getPublicCatalog();
  const ac = new AbortController();
  const sig = ac.signal;
  const origSetTimeout = window.setTimeout.bind(window);
  const origSetInterval = window.setInterval.bind(window);
  const timeouts = [];
  const intervals = [];

  const docAdd = (type, fn, opts) => {
    const o = typeof opts === 'boolean' ? { capture: opts, signal: sig } : { ...(opts || {}), signal: sig };
    return document.addEventListener(type, fn, o);
  };
  const winAdd = (type, fn, opts) => {
    const o = typeof opts === 'boolean' ? { capture: opts, signal: sig } : { ...(opts || {}), signal: sig };
    return window.addEventListener(type, fn, o);
  };
  const elAdd = (el, type, fn, opts) => {
    if (!el) return;
    const o = typeof opts === 'boolean' ? { capture: opts, signal: sig } : { ...(opts || {}), signal: sig };
    return el.addEventListener(type, fn, o);
  };
  const setTimeout = (fn, ms, ...args) => {
    const id = origSetTimeout(fn, ms, ...args);
    timeouts.push(id);
    return id;
  };
  const setInterval = (fn, ms, ...args) => {
    const id = origSetInterval(fn, ms, ...args);
    intervals.push(id);
    return id;
  };

  function nav(target) {
    if (onNavigate) onNavigate(target);
    else window.location.href = target;
  }

  function qs(o) {
    const a = [];
    for (const k in o) {
      if (o[k] !== '' && o[k] != null && o[k] !== false) {
        a.push(`${encodeURIComponent(k)}=${encodeURIComponent(o[k])}`);
      }
    }
    return a.length ? `?${a.join('&')}` : '';
  }

  // Expose legacy globals for external scripts / Header.jsx
  window.isGov = isGov;
  window.govByName = govByName;
  window.GOVSHORT = GOVSHORT;
  window.GOVMSG = GOVMSG;
  window.SCHOL_UNIS = SCHOL_UNIS;
  window.scholList = function () {
    try {
      const o = [];
      U.forEach((u) => {
        if (SCHOL_UNIS.indexOf(u.n) > -1) {
          o.push(`<li><b>${esc(u.n)}</b>${u.p && u.p.length ? ` \u2013 ${esc(u.p.join(', '))}` : ''}</li>`);
        }
      });
      return o.length ? `<p><b>Currently eligible for the DegreeChahiye scholarship:</b></p><ul class="qzel">${o.join('')}</ul>` : '';
    } catch {
      return '';
    }
  };

  function $(i) {
    return document.getElementById(i);
  }
  function mono(n) {
    return n
      .replace(/\(.*?\)/g, '')
      .split(' ')
      .filter((w) => /^[A-Z]/.test(w) && w !== 'of')
      .slice(0, 2)
      .map((w) => w[0])
      .join('');
  }

  const PHOTOS = { spec: {} };
  const GR = {
    finance: ['#0e9f8e', '#1b1f4b'],
    marketing: ['#d6336c', '#5b1633'],
    hr: ['#7c4dff', '#2c1a73'],
    data: ['#2b6cb0', '#1b1f4b'],
    ai: ['#5b21b6', '#1b1f4b'],
    cyber: ['#243b6b', '#0b0f26'],
    ops: ['#b7791f', '#5a3406'],
    global: ['#0e7490', '#164e63'],
    health: ['#059669', '#064e3b'],
    media: ['#c05621', '#6b2410'],
    edu: ['#4338ca', '#2b2578'],
    code: ['#0f766e', '#134e4a'],
    econ: ['#2f855a', '#1c4532'],
    mgmt: ['#1b1f4b', '#2b3a8c'],
    hospitality: ['#9c4221', '#3b1a0b'],
    legal: ['#7b341e', '#2d1b0e'],
    design: ['#b83280', '#4a1942'],
    construction: ['#b7791f', '#5a3406'],
  };

  function catOf(p, s) {
    const t = `${s || ''} ${p || ''}`.toLowerCase();
    if (/construction|infrastructure|\boil\b|power|civil/.test(t)) return 'construction';
    if (/hotel|hospitality|tourism|travel|airline|airport|event/.test(t)) return 'hospitality';
    if (/design|animation|fashion|multimedia|graphic/.test(t)) return 'design';
    if (/\blaw\b|legal|public policy|public admin|political|international relation/.test(t)) return 'legal';
    if (/cyber|security/.test(t)) return 'cyber';
    if (/\bai\b|artificial|machine/.test(t)) return 'ai';
    if (/data|analytic|statistic/.test(t)) return 'data';
    if (/digital|marketing|brand|retail/.test(t)) return 'marketing';
    if (/financ|bank|account|tax|invest|fintech|esg/.test(t)) return 'finance';
    if (/human|\bhr\b/.test(t)) return 'hr';
    if (/logistic|supply|operation|shipping/.test(t)) return 'ops';
    if (/international|global/.test(t)) return 'global';
    if (/hospital|health|pharma/.test(t)) return 'health';
    if (/journalism|media|mass comm|animation/.test(t)) return 'media';
    if (/educat|library|history|english|hindi|sociolog|political|philosoph|sanskrit/.test(t)) return 'edu';
    if (/economic/.test(t)) return 'econ';
    if (/comput|software|cloud|information|mca|bca/.test(t)) return 'code';
    const q = p || '';
    if (q === 'MCom' || q === 'BCom') return 'finance';
    if (q === 'MA' || q === 'BA') return 'edu';
    if (q === 'MSc' || q === 'BSc') return 'data';
    return 'mgmt';
  }

  const MO = {
    finance: '<rect x="10" y="120" width="30" height="60" rx="4"/><rect x="55" y="92" width="30" height="88" rx="4"/><rect x="100" y="60" width="30" height="120" rx="4"/><rect x="145" y="24" width="30" height="156" rx="4"/><circle cx="160" cy="12" r="20" fill="#f5a524" fill-opacity="1"/><text x="160" y="19" font-size="20" font-weight="800" text-anchor="middle" fill="#1b1f4b" font-family="Sora,sans-serif">₹</text>',
    marketing: '<path d="M20 90 L130 40 V150 L20 110Z"/><rect x="8" y="88" width="26" height="26" rx="6"/><path d="M40 112 L55 168 H78 L66 128Z"/><circle cx="150" cy="30" r="12"/><circle cx="170" cy="95" r="10"/><circle cx="150" cy="160" r="12"/>',
    hr: '<circle cx="95" cy="30" r="18"/><circle cx="35" cy="110" r="18"/><circle cx="155" cy="110" r="18"/><circle cx="95" cy="170" r="18"/><path d="M95 48 L40 95 M95 48 L150 95 M45 124 L90 158 M150 124 L100 158" stroke="#fff" stroke-width="4" fill="none"/>',
    data: '<rect x="0" y="10" width="190" height="150" rx="10"/><polyline points="18,130 60,90 95,108 140,56 172,70" stroke="#2b6cb0" stroke-width="6" fill="none"/><circle cx="60" cy="90" r="5" fill="#2b6cb0"/><circle cx="140" cy="56" r="5" fill="#2b6cb0"/><rect x="18" y="26" width="46" height="12" rx="4" fill="#2b6cb0" fill-opacity=".35"/>',
    ai: '<rect x="45" y="45" width="100" height="100" rx="14"/><g stroke="#fff" stroke-width="6"><path d="M70 45V20M95 45V20M120 45V20M70 145V170M95 145V170M120 145V170M45 70H20M45 95H20M45 120H20M145 70H170M145 95H170M145 120H170"/></g><text x="95" y="108" font-size="40" font-weight="800" text-anchor="middle" fill="#5b21b6" font-family="Sora,sans-serif">AI</text>',
    cyber: '<path d="M95 10 L170 40 V100 Q170 150 95 182 Q20 150 20 100 V40Z"/><rect x="68" y="88" width="54" height="42" rx="8" fill="#243b6b"/><path d="M78 88 V76 Q78 58 95 58 Q112 58 112 76 V88" stroke="#243b6b" stroke-width="7" fill="none"/>',
    ops: '<rect x="0" y="70" width="120" height="70" rx="6"/><path d="M120 90 H160 L184 118 V140 H120Z"/><circle cx="36" cy="146" r="16" fill="#b7791f"/><circle cx="36" cy="146" r="7" fill="#fff"/><circle cx="148" cy="146" r="16" fill="#b7791f"/><circle cx="148" cy="146" r="7" fill="#fff"/><rect x="14" y="30" width="40" height="36" rx="4"/><rect x="62" y="40" width="40" height="26" rx="4"/>',
    global: '<circle cx="95" cy="95" r="82" fill-opacity=".2"/><circle cx="95" cy="95" r="82" fill="none" stroke="#fff" stroke-width="5"/><ellipse cx="95" cy="95" rx="38" ry="82" fill="none" stroke="#fff" stroke-width="4"/><path d="M13 95H177M25 55H165M25 135H165" stroke="#fff" stroke-width="4" fill="none"/>',
    health: '<rect x="20" y="20" width="150" height="150" rx="26"/><path d="M80 50H110V80H140V110H110V140H80V110H50V80H80Z" fill="#059669"/>',
    media: '<rect x="10" y="50" width="130" height="90" rx="12"/><circle cx="75" cy="95" r="28" fill="#c05621"/><circle cx="75" cy="95" r="14" fill="#fff"/><rect x="40" y="34" width="40" height="18" rx="5"/><rect x="150" y="70" width="26" height="70" rx="13"/><path d="M146 120 Q163 150 180 120" stroke="#fff" stroke-width="5" fill="none"/>',
    edu: '<path d="M95 40 Q50 20 8 40 V150 Q50 132 95 152 Q140 132 182 150 V40 Q140 20 95 40Z"/><path d="M95 40V152" stroke="#4338ca" stroke-width="5"/>',
    code: '<rect x="20" y="20" width="150" height="100" rx="10"/><rect x="0" y="126" width="190" height="14" rx="7"/><text x="95" y="86" font-size="40" font-weight="800" text-anchor="middle" fill="#0f766e" font-family="monospace">&lt;/&gt;</text>',
    econ: '<path d="M20 20V160H175" stroke="#fff" stroke-width="6" fill="none"/><polyline points="35,140 75,100 110,115 165,45" stroke="#fff" stroke-width="7" fill="none"/><circle cx="165" cy="45" r="9"/>',
    mgmt: '<path d="M95 10 L185 55 L95 100 L5 55Z" fill="#f5a524" fill-opacity="1"/><path d="M40 82 V120 Q95 160 150 120 V82 L95 108Z"/><rect x="176" y="55" width="6" height="60"/><circle cx="179" cy="120" r="9" fill="#f5a524" fill-opacity="1"/>',
  };
  MO.hospitality = MO.global;
  MO.legal = MO.mgmt;
  MO.design = MO.media;
  MO.construction = MO.ops;

  function bust(x, y, o) {
    const s = o.skin;
    const h = '#1c1c1c';
    let g = `<g transform="translate(${x},${y})">`;
    g += `<path d="M-48 120 Q-48 66 0 62 Q48 66 48 120Z" fill="${o.top}"/>`;
    if (o.saree) g += `<path d="M-44 120 Q-40 76 -4 66 L34 66 Q44 92 42 120Z" fill="${o.saree}" opacity=".95"/>`;
    if (o.f) g += `<path d="M-27 34 Q-38 100 -24 114 L-10 70Z M27 34 Q38 100 24 114 L10 70Z" fill="${h}"/>`;
    g += `<rect x="-8" y="48" width="16" height="18" rx="6" fill="${s}"/><circle cx="0" cy="30" r="27" fill="${s}"/>`;
    g += `<path d="M-28 28 Q-31 -3 0 -3 Q31 -3 28 28 Q16 10 0 12 Q-16 10 -28 28Z" fill="${h}"/>`;
    g += '<circle cx="-9" cy="32" r="2.6" fill="#222"/><circle cx="9" cy="32" r="2.6" fill="#222"/><path d="M-8 42 Q0 49 8 42" stroke="#7a3b2e" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    if (o.bindi) g += '<circle cx="0" cy="19" r="2" fill="#c0262d"/>';
    if (o.tie) g += `<path d="M-5 64H5L3 94L0 100L-3 94Z" fill="${o.tie}"/>`;
    if (o.lan) g += '<path d="M-10 64L0 98L10 64" stroke="#f5a524" stroke-width="3" fill="none"/>';
    return `${g}</g>`;
  }

  const SK = {
    Maharashtra: (c) => `<path d="M${c - 60} 300V238H${c + 60}V300H${c + 30}V262Q${c} 226 ${c - 30} 262V300Z"/><rect x="${c - 66}" y="226" width="22" height="16"/><rect x="${c + 44}" y="226" width="22" height="16"/>`,
    Delhi: (c) => `<path d="M${c - 36} 300V222H${c + 36}V300H${c + 17}V252Q${c} 236 ${c - 17} 252V300Z"/><rect x="${c - 44}" y="214" width="88" height="10"/>`,
    'Tamil Nadu': (c) => {
      let s = '';
      for (let i = 0; i < 6; i++) s += `<rect x="${c - 64 + i * 9}" y="${300 - 14 * (i + 1)}" width="${128 - 18 * i}" height="12"/>`;
      return `${s}<rect x="${c - 4}" y="204" width="8" height="12"/>`;
    },
    Kerala: (c) => {
      let s = '';
      [-50, 0, 50].forEach((d, i) => {
        const x = c + d;
        const h = 52 + i * 8;
        s += `<path d="M${x} 300Q${x + 6} ${300 - h / 2} ${x} ${300 - h}" stroke="#fff" stroke-width="6" fill="none"/><path d="M${x} ${300 - h}q-34 -6 -44 14M${x} ${300 - h}q34 -6 44 14M${x} ${300 - h}q-20 -22 -34 -18M${x} ${300 - h}q20 -22 34 -18" stroke="#fff" stroke-width="6" fill="none"/>`;
      });
      return s;
    },
    Telangana: (c) => {
      let s = `<rect x="${c - 40}" y="256" width="80" height="44"/>`;
      [-44, 36].forEach((d) => {
        s += `<rect x="${c + d}" y="214" width="8" height="86"/><circle cx="${c + d + 4}" cy="212" r="7"/>`;
      });
      return `${s}<rect x="${c - 14}" y="236" width="28" height="22"/><circle cx="${c}" cy="236" r="14"/>`;
    },
    Karnataka: (c) => `<rect x="${c - 64}" y="262" width="128" height="38"/><path d="M${c - 32} 262Q${c} 206 ${c + 32} 262Z"/><rect x="${c - 3}" y="200" width="6" height="14"/>`,
    'West Bengal': (c) => `<rect x="${c - 70}" y="226" width="10" height="74"/><rect x="${c + 60}" y="226" width="10" height="74"/><path d="M${c - 70} 232Q${c} 300 ${c + 70} 232" stroke="#fff" stroke-width="6" fill="none"/><path d="M${c - 70} 286H${c + 70}" stroke="#fff" stroke-width="6"/>`,
    Rajasthan: (c) => {
      let s = `<rect x="${c - 70}" y="252" width="140" height="48"/>`;
      for (let i = 0; i < 8; i++) s += `<rect x="${c - 70 + i * 18}" y="244" width="10" height="10"/>`;
      return `${s}<rect x="${c - 84}" y="226" width="26" height="74"/><rect x="${c + 58}" y="226" width="26" height="74"/><path d="M${c - 84} 226L${c - 71} 208L${c - 58} 226ZM${c + 58} 226L${c + 71} 208L${c + 84} 226Z"/>`;
    },
    'Uttar Pradesh': (c) => {
      let s = `<rect x="${c - 56}" y="274" width="112" height="26"/><circle cx="${c}" cy="256" r="26"/><rect x="${c - 4}" y="218" width="8" height="14"/>`;
      [-70, 62].forEach((d) => {
        s += `<rect x="${c + d}" y="232" width="8" height="68"/><circle cx="${c + d + 4}" cy="230" r="6"/>`;
      });
      return s;
    },
    Punjab: (c) => `<rect x="${c - 60}" y="270" width="120" height="30"/><path d="M${c - 26} 270Q${c} 214 ${c + 26} 270Z"/><circle cx="${c - 44}" cy="262" r="9"/><circle cx="${c + 44}" cy="262" r="9"/>`,
    Gujarat: (c) => {
      let s = '';
      for (let i = 0; i < 6; i++) s += `<rect x="${c - 70 + i * 10}" y="${244 + i * 9}" width="${140 - i * 20}" height="9"/>`;
      return s;
    },
  };
  SK['Andhra Pradesh'] = SK.Telangana;
  SK.Haryana = SK.Delhi;
  SK['Himachal Pradesh'] = SK.Karnataka;

  function sky(st) {
    const f = SK[st];
    if (f) return f(520);
    let s = '';
    [[430, 70], [470, 100], [515, 60], [555, 120], [600, 80]].forEach((b) => {
      s += `<rect x="${b[0]}" y="${300 - b[1]}" width="34" height="${b[1]}"/>`;
    });
    return s;
  }

  function scene(prog, spec, state, ttl) {
    const key = spec || prog || '';
    const ph = PHOTOS.spec[spec] || PHOTOS.spec[prog];
    if (ph) return `<img src="${ph}" alt="${key}" style="width:100%;display:block;border-radius:18px">`;
    const c = catOf(prog, spec);
    const G = GR[c];
    const title = ttl || spec || prog || 'Online degrees';
    const sub = `${state ? `${state} · ` : ''}UGC-DEB approved online degrees`;
    return `<svg viewBox="0 0 640 300" role="img" aria-label="Illustration: ${title}${state ? `, ${state}` : ''}" style="width:100%;height:auto;display:block;border-radius:18px"><defs><linearGradient id="g${c}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${G[0]}"/><stop offset="1" stop-color="${G[1]}"/></linearGradient></defs><rect width="640" height="300" fill="url(#g${c})"/><g fill="#fff" opacity=".2">${sky(state)}</g><g transform="translate(410,30)" fill="#fff" fill-opacity=".92">${MO[c]}</g>${bust(86, 92, { skin: '#a86b3c', top: '#4c6ef5', tie: '#f5a524', lan: 1 })}${bust(188, 104, { skin: '#c68642', top: '#0e6f63', f: 1, bindi: 1, saree: '#f5a524' })}${bust(290, 92, { skin: '#8d5524', top: '#eceef6', tie: '#c0262d' })}<text x="24" y="262" font-family="Sora,system-ui,sans-serif" font-size="${title.length > 22 ? 20 : 26}" font-weight="800" fill="#fff">${title}</text><text x="24" y="285" font-family="Nunito Sans,system-ui,sans-serif" font-size="14" fill="#fff" fill-opacity=".9">${sub}</text></svg>`;
  }

  const IMG = {
    digital_marketing: img_digital_marketing,
    content_creation: img_content_creation,
    warehouse_logistics: img_warehouse_logistics,
    supply_chain: img_supply_chain,
    ph_pair: img_ph_pair,
    ph_man: img_ph_man,
    ph_woman: img_ph_woman,
    n_student: img_n_student,
    n_hotel: img_n_hotel,
    n_lawyer: img_n_lawyer,
    n_designer: img_n_designer,
    n_finance: img_n_finance,
    n_exec: img_n_exec,
    n_doctor: img_n_doctor,
    n_coder: img_n_coder,
    n_engineer: img_n_engineer,
  };
  const ALT = {
    digital_marketing: 'Digital marketer presenting analytics',
    content_creation: 'Content creators recording a discussion',
    warehouse_logistics: 'Warehouse worker scanning inventory',
    supply_chain: 'Containers and trucks at a port',
    ph_pair: 'Two business professionals reviewing a tablet and documents',
    ph_man: 'Smiling professional working on a laptop',
    ph_woman: 'Professional reviewing documents beside a laptop',
    n_student: 'Student reading at a desk with books and a laptop',
    n_hotel: 'Hotel front-desk professional holding a tablet',
    n_lawyer: 'Lawyer writing notes at a desk',
    n_designer: 'Fashion designer sketching on a drawing tablet',
    n_finance: 'Analyst reviewing charts and financial reports',
    n_exec: 'Business professional standing in a modern office',
    n_doctor: 'Healthcare professional in a hospital ward',
    n_coder: 'Software developer coding on a laptop',
    n_engineer: 'Civil engineer with a tablet at a construction site',
  };
  const PH = {
    finance: ['n_finance', 'ph_woman', 'ph_pair'],
    econ: ['ph_woman', 'n_finance'],
    marketing: ['digital_marketing', 'content_creation'],
    hr: ['ph_pair', 'ph_woman', 'n_exec'],
    mgmt: ['n_exec', 'ph_pair', 'ph_man'],
    data: ['n_finance', 'ph_man'],
    ai: ['n_coder', 'ph_man'],
    code: ['n_coder', 'ph_man'],
    cyber: ['n_coder'],
    ops: ['warehouse_logistics', 'supply_chain'],
    global: ['supply_chain'],
    edu: ['n_student'],
    health: ['n_doctor'],
    hospitality: ['n_hotel'],
    legal: ['n_lawyer'],
    design: ['n_designer'],
    construction: ['n_engineer'],
  };

  function pickPh(c, key) {
    const L = PH[c];
    if (!L) return null;
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 997;
    return L[h % L.length];
  }

  function banner(p, s, stVal, t) {
    const c = catOf(p, s);
    const k = pickPh(c, (s || '') + (p || ''));
    if (!k) return scene(p, s, stVal, t);
    const G = GR[c];
    const title = t || s || p || 'Online degrees';
    return `<div class="spp" role="img" aria-label="${esc(title)}${stVal ? `, ${esc(stVal)}` : ''}" style="background:linear-gradient(135deg,${esc(G[0])},${esc(G[1])})"><div class="spt"><svg class="sps" viewBox="430 190 190 110" preserveAspectRatio="xMaxYMax meet" aria-hidden="true"><g fill="#fff" opacity=".2">${sky(stVal)}</g></svg><div class="spx"><b>${esc(title)}</b><span>${stVal ? `${esc(stVal)} \u00b7 ` : ''}UGC-DEB approved online degrees</span></div></div><img class="${k.indexOf('n_') === 0 ? 'sq' : ''}" src="${esc(safeUrl(IMG[k], ''))}" alt="${esc(ALT[k])}"></div>`;
  }

  function heroPh() {
    return `<div class="hph"><img src="${IMG.ph_pair}" alt="${ALT.ph_pair}"><img src="${IMG.ph_man}" alt="${ALT.ph_man}"><img src="${IMG.ph_woman}" alt="${ALT.ph_woman}"></div>`;
  }

  let sel = 'All';
  let st = '';
  let spv = '';
  let shown = 12;
  let bud = 0;
  let binc = false;
  let autoSt = false;
  const PARTNERS = [];

  function plab(u) {
    if (!PARTNERS.length) return '';
    return PARTNERS.indexOf(u.n) > -1
      ? '<div class="plb p1">Partner university: we earn a commission if you enrol through us</div>'
      : '<div class="plb p0">Not a partner: we still guide you free</div>';
  }
  function inb(f, b) {
    return b === 1 ? f < 1e5 : b === 2 ? f >= 1e5 && f <= 1.5e5 : b === 3 ? f > 1.5e5 && f <= 2e5 : b === 4 ? f > 2e5 && f <= 2.5e5 : b === 5 ? f > 2.5e5 : true;
  }
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fd(s) {
    if (!s) return '';
    const p = s.split('-');
    return `${+p[2]} ${MON[+p[1] - 1]} ${p[0]}`;
  }
  function fpg(u) {
    if (sel !== 'All') return sel;
    let b = null;
    let m = null;
    for (const k in u.fn || {}) {
      if (m == null || u.fn[k] < m) {
        m = u.fn[k];
        b = k;
      }
    }
    return b;
  }
  function modeOf(u, p) {
    return (u.md && u.md[p]) || 'Online';
  }
  function mpill(u, p) {
    const m = modeOf(u, p);
    return m === 'Online' ? '<span class="mdp on">Online</span>' : `<span class="mdp di">${esc(m)}</span>`;
  }
  function hostOf(x) {
    try {
      return new URL(x).hostname.replace(/^www\./, '');
    } catch {
      return x;
    }
  }
  function srcl(u, p) {
    if (!p || !u.fn || u.fn[p] == null) return '';
    const s = u.src && u.src[p];
    const d = u.vd && u.vd[p];
    const cleanSrc = s ? safeUrl(s, '') : '';
    return `Source: ${cleanSrc ? `<a href="#" class="srcg" data-n="${esc(encodeURIComponent(u.n))}" data-p="${esc(p)}" data-s="${esc(encodeURIComponent(cleanSrc))}" title="Opens the university page after a quick enquiry">${esc(hostOf(cleanSrc))}</a>` : 'not recorded yet'}${d ? ` · checked ${esc(fd(d))}` : ''}`;
  }
  function mblock(u) {
    const p = fpg(u) || (sel !== 'All' ? sel : u.p[0]);
    let o = mpill(u, p);
    if (u.ad && u.ad[p]) o += ' <span class="mdp aw">Admission unconfirmed</span>';
    else if (sel === 'All' && u.md && modeOf(u, p) === 'Online') o += ' <span class="mdp di">Some programmes are distance (ODL)</span>';
    return o;
  }
  function fv(u) {
    if (!u.fn) return null;
    if (sel !== 'All') return u.fn[sel] == null ? null : u.fn[sel];
    let m = null;
    for (const k in u.fn) {
      if (m == null || u.fn[k] < m) m = u.fn[k];
    }
    return m;
  }
  function has(u, g, s) {
    return u.p.indexOf(g) > -1 && (!s || (u.sp && u.sp[g] && u.sp[g].indexOf(s) > -1));
  }

  if ($('heroart')) $('heroart').innerHTML = heroPh();
  if ($('prog')) {
    $('prog').innerHTML = P.map(
      (x) =>
        `<a class="pc" href="/universities?prog=${esc(encodeURIComponent(x[0]))}"><svg viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="${esc(x[3])}"/><path d="M6 20l18-8 18 8-18 8z" fill="#f5a524"/><path d="M14 25v8c0 4 20 4 20 0v-8l-10 4z" fill="#fff"/></svg><h3>${esc(x[0])}</h3><b>${esc(x[1])}</b><small>${esc(((s) => {
          const a = s.split(', ');
          return a.length > 3 ? `${a.slice(0, 3).join(', ')} & more` : s;
        })(x[2]))}</small></a>`
    ).join('');
  }

  /* ===== Universities Directory (only on /universities) ===== */
  let draw = () => {};
  let fillSp = () => {};
  let selUni = () => null;
  if ($('chips') && $('tiles')) {
    const cn = ['All'].concat(P.map((x) => x[0]));
    $('chips').innerHTML = cn.map((c) => `<button class="chip" aria-pressed="${c === 'All'}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
    $('chips').onclick = function (e) {
      const c = e.target.dataset.c;
      if (!c) return;
      sel = c;
      spv = '';
      fillSp();
      shown = 12;
      [].forEach.call(this.children, (b) => b.setAttribute('aria-pressed', b.dataset.c === c));
      draw();
    };

    const fillSt = () => {
      const q = $('q').value.toLowerCase().trim();
      const sts = U.filter((u) => (sel === 'All' || u.p.indexOf(sel) > -1) && (spv === '' || (u.sp && u.sp[sel] && u.sp[sel].indexOf(spv) > -1)) && (!q || u.n.toLowerCase().indexOf(q) > -1))
        .map((u) => u.s)
        .filter((x, i, a) => a.indexOf(x) === i)
        .sort();
      if (st && sts.indexOf(st) === -1) st = '';
      const selEl = $('st');
      const allStOpt = document.createElement('option');
      allStOpt.value = '';
      allStOpt.textContent = 'All states';
      selEl.replaceChildren(
        allStOpt,
        ...sts.map((s) => {
          const opt = document.createElement('option');
          opt.value = s;
          opt.textContent = s;
          return opt;
        })
      );
      selEl.value = st;
      let w = selEl.parentNode;
      if (!w || !w.classList || !w.classList.contains('st-dd')) {
        w = document.createElement('div');
        w.className = 'st-dd';
        selEl.parentNode.insertBefore(w, selEl);
        w.appendChild(selEl);
        selEl.style.display = 'none';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'st-btn';
        btn.setAttribute('aria-haspopup', 'listbox');
        btn.setAttribute('aria-expanded', 'false');
        const ul = document.createElement('ul');
        ul.className = 'st-menu';
        ul.setAttribute('role', 'listbox');
        ul.hidden = true;
        btn.onclick = (e) => {
          e.stopPropagation();
          const open = ul.hidden;
          ul.hidden = !open;
          btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        };
        docAdd('click', (e) => {
          if (!w.contains(e.target)) {
            ul.hidden = true;
            btn.setAttribute('aria-expanded', 'false');
          }
        });
        docAdd('keydown', (e) => {
          if (e.key === 'Escape') {
            ul.hidden = true;
            btn.setAttribute('aria-expanded', 'false');
          }
        });
        w.appendChild(btn);
        w.appendChild(ul);
      }
      const btn = w.querySelector('.st-btn');
      const ul = w.querySelector('.st-menu');
      ul.innerHTML = '';
      btn.textContent = st || 'All states';
      ['All states'].concat(sts).forEach((label, idx) => {
        const val = idx === 0 ? '' : label;
        const li = document.createElement('li');
        li.setAttribute('role', 'option');
        li.dataset.val = val;
        li.textContent = label;
        if (val === st) li.setAttribute('aria-selected', 'true');
        li.onclick = () => {
          selEl.value = val;
          btn.textContent = label;
          [].forEach.call(ul.children, (x) => x.setAttribute('aria-selected', x === li ? 'true' : 'false'));
          ul.hidden = true;
          btn.setAttribute('aria-expanded', 'false');
          selEl.onchange();
        };
        ul.appendChild(li);
      });
    };

    const syncSps = () => {
      const e = $('sps');
      let w = e.parentNode;
      if (!w || !w.classList || !w.classList.contains('st-dd')) {
        w = document.createElement('div');
        w.className = 'st-dd';
        e.parentNode.insertBefore(w, e);
        w.appendChild(e);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'st-btn';
        btn.setAttribute('aria-haspopup', 'listbox');
        btn.setAttribute('aria-expanded', 'false');
        const ul = document.createElement('ul');
        ul.className = 'st-menu';
        ul.setAttribute('role', 'listbox');
        ul.hidden = true;
        btn.onclick = (ev) => {
          ev.stopPropagation();
          const open = ul.hidden;
          ul.hidden = !open;
          btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        };
        docAdd('click', (ev) => {
          if (!w.contains(ev.target)) {
            ul.hidden = true;
            btn.setAttribute('aria-expanded', 'false');
          }
        });
        docAdd('keydown', (ev) => {
          if (ev.key === 'Escape') {
            ul.hidden = true;
            btn.setAttribute('aria-expanded', 'false');
          }
        });
        w.appendChild(btn);
        w.appendChild(ul);
      }
      const btn = w.querySelector('.st-btn');
      const ul = w.querySelector('.st-menu');
      w.style.display = e.style.display === 'none' ? 'none' : 'inline-block';
      e.style.display = 'none';
      ul.innerHTML = '';
      const curVal = e.value || '';
      btn.textContent = 'All specialisations';
      const opts = [].slice.call(e.options);
      const first = opts.slice(0, 1);
      const rest = opts.slice(1).sort((a, b) => a.textContent.localeCompare(b.textContent));
      first.concat(rest).forEach((opt) => {
        const li = document.createElement('li');
        li.setAttribute('role', 'option');
        li.dataset.val = opt.value;
        li.textContent = opt.textContent;
        if (opt.value === curVal) {
          li.setAttribute('aria-selected', 'true');
          btn.textContent = opt.textContent;
        }
        li.onclick = () => {
          e.value = opt.value;
          btn.textContent = opt.textContent;
          [].forEach.call(ul.children, (x) => x.setAttribute('aria-selected', x === li ? 'true' : 'false'));
          ul.hidden = true;
          btn.setAttribute('aria-expanded', 'false');
          if (e.onchange) e.onchange();
        };
        ul.appendChild(li);
      });
    };

    selUni = () => {
      const v = $('q').value;
      for (let i = 0; i < U.length; i++) if (U[i].n === v) return U[i];
      return null;
    };

    fillSp = () => {
      const e = $('sps');
      const u = selUni();
      const opts = [];
      const mkOpt = (value, text) => {
        const opt = document.createElement('option');
        opt.value = value;
        opt.textContent = text;
        return opt;
      };
      opts.push(mkOpt('', 'All specialisations'));
      let n = 0;
      if (u) {
        if (sel === 'All') {
          u.p.forEach((p) => {
            ((u.sp && u.sp[p]) || []).forEach((s) => {
              opts.push(mkOpt(`${p}|${s}`, `${s} (${p})`));
              n++;
            });
          });
        } else {
          ((u.sp && u.sp[sel]) || []).forEach((s) => {
            opts.push(mkOpt(s, s));
            n++;
          });
        }
        if (!n) {
          e.style.display = 'none';
          e.replaceChildren();
          syncSps();
          return;
        }
        e.replaceChildren(...opts);
        e.style.display = 'inline-block';
        syncSps();
        return;
      }
      if (sel === 'All') {
        e.style.display = 'none';
        e.replaceChildren();
        syncSps();
        return;
      }
      const spList = st
        ? (() => {
            const m = {};
            U.forEach((x) => {
              if (x.s === st && x.p.indexOf(sel) > -1 && x.sp && x.sp[sel]) {
                x.sp[sel].forEach((s) => {
                  m[s] = (m[s] || 0) + 1;
                });
              }
            });
            return Object.keys(m).map((s) => [s, m[s]]);
          })()
        : SPL(sel);
      if (spv && !spList.some((x) => x[0] === spv)) spv = '';
      e.replaceChildren(
        ...opts,
        ...spList.map((x) => mkOpt(x[0], `${x[0]} (${x[1]})`))
      );
      e.value = spv;
      e.style.display = 'inline-block';
      syncSps();
    };

    draw = () => {
      fillSt();
      const q = $('q').value.toLowerCase();
      let unk = 0;
      const base = U.filter(
        (u) =>
          (sel === 'All' || u.p.indexOf(sel) > -1) &&
          (st === '' || u.s === st) &&
          (spv === '' || (u.sp && u.sp[sel] && u.sp[sel].indexOf(spv) > -1)) &&
          u.n.toLowerCase().indexOf(q) > -1
      );
      const L = base.filter((u) => {
        if (bud === 0) return true;
        const f = fv(u);
        if (f == null) {
          unk++;
          return binc;
        }
        return inb(f, bud);
      });
      $('bun').hidden = bud === 0;
      $('bnote').hidden = bud === 0;
      $('bcnt').textContent = unk;
      $('tiles').innerHTML = L.length
        ? L.slice(0, shown)
            .map((u) => {
              const k = cols[U.indexOf(u) % cols.length];
              return `<div class="tile"><div class="cover" style="background:linear-gradient(135deg,${k},#1b1f4b)"><span class="uni-crest" aria-hidden="true">${UNI_LOGOS[u.n] ? `<img class="uni-logo-img" src="${esc(safeUrl(UNI_LOGOS[u.n], ''))}" alt="" loading="lazy" />` : esc(mono(u.n))}</span>${u.naac ? `<span class="nb naac-b">NAAC ${esc(u.naac.split(/[\s(]/)[0])}</span>` : ''}${u.nirf && /\d/.test(u.nirf) ? `<span class="nb">NIRF ${esc(u.nirf.replace(/^Band\s+/i, ''))}</span>` : ''}</div><div class="tb"><h3>${esc(u.n)}</h3><div class="meta">${esc(u.s)} · ${esc(u.t)} university</div><div class="tags">${u.p.slice(0, 5).map((x) => `<i>${esc(x)}</i>`).join('')}</div><div class="meta">${esc(u.c)} approved programmes (UGC-DEB 2026–27 list)</div><div class="meta">${mblock(u)}</div>${plab(u)}${(() => {
                const f = fv(u);
                return f != null
                  ? `<div class="meta fee"><b>Total fee:</b> ₹${f.toLocaleString('en-IN')}${sel === 'All' ? ` (lowest listed, ${esc(fpg(u))})` : ' (list price)'}</div><div class="meta srcl">${srcl(u, fpg(u))}</div>`
                  : isGov(u)
                    ? '<div class="meta na">Fee: see the university\'s official page</div>'
                    : '<div class="meta na">Fee: ask counsellor</div>';
              })()}${sel !== 'All' && u.sp && u.sp[sel] ? `<div class="meta"><b>Specialisations:</b> ${esc(u.sp[sel].slice(0, 4).join(', '))}${u.sp[sel].length > 4 ? ` +${u.sp[sel].length - 4} more` : ''}</div>` : ''}<button type="button" class="btn gfd" data-n="${esc(encodeURIComponent(u.n))}">Get fees &amp; details</button></div></div>`;
            })
            .join('')
        : '<p>No match. Try another filter.</p>';
      $('more').style.display = L.length > shown ? 'inline-block' : 'none';
      $('more').textContent = `Show ${Math.min(12, L.length - shown)} more universities (${L.length - shown} remaining)`;
      $('cnt').textContent = `${L.length} universities`;
      $('spb1').innerHTML = banner(sel === 'All' ? '' : sel, spv, st);
    };

    $('q').oninput = () => {
      shown = 12;
      fillSt();
      draw();
    };
    $('st').onchange = function () {
      st = this.value;
      autoSt = false;
      shown = 12;
      fillSp();
      draw();
    };
    $('more').onclick = () => {
      shown += 12;
      draw();
    };
    [].forEach.call(document.querySelectorAll('#bud [data-b]'), (c) => {
      c.onclick = function () {
        bud = +this.dataset.b;
        [].forEach.call(document.querySelectorAll('#bud [data-b]'), (x) => x.setAttribute('aria-pressed', x === c ? 'true' : 'false'));
        shown = 12;
        draw();
      };
    });
    $('binc').onchange = function () {
      binc = this.checked;
      shown = 12;
      draw();
    };
    $('sps').onchange = function () {
      const v = this.value;
      if (v.indexOf('|') > -1) {
        const a = v.split('|');
        const b = document.querySelector(`#chips [data-c="${a[0]}"]`);
        if (b) b.click();
        $('sps').value = a[1];
        spv = a[1];
        shown = 12;
        draw();
        return;
      }
      spv = v;
      shown = 12;
      draw();
    };
    fillSt();
    draw();

    // Autocomplete combobox for #q
    (() => {
      const inp = $('q');
      const lst = $('usl');
      let act = -1;
      let vis = [];
      let wasSel = false;
      function cands() {
        return U.filter((u) => {
          if (!(sel === 'All' || u.p.indexOf(sel) > -1)) return false;
          if (st !== '' && !autoSt && u.s !== st) return false;
          if (spv !== '' && !(u.sp && u.sp[sel] && u.sp[sel].indexOf(spv) > -1)) return false;
          if (bud !== 0) {
            const f = fv(u);
            if (f == null) return binc;
            return inb(f, bud);
          }
          return true;
        });
      }
      function render() {
        const q = inp.value.toLowerCase().trim();
        vis = cands()
          .filter((u) => !q || u.n.toLowerCase().indexOf(q) > -1)
          .sort((a, b) => a.n.localeCompare(b.n));
        lst.innerHTML = vis.length
          ? vis.map((u, k) => `<li role="option" id="uso${k}" data-k="${k}">${esc(u.n)}<small>${esc(u.s)}</small></li>`).join('')
          : '<li class="none">No university matches. Try another word or filter.</li>';
        act = -1;
      }
      function openL() {
        render();
        lst.hidden = false;
        inp.setAttribute('aria-expanded', 'true');
      }
      function closeL() {
        lst.hidden = true;
        inp.setAttribute('aria-expanded', 'false');
        act = -1;
      }
      function pick(u) {
        inp.value = u.n;
        closeL();
        if (sel !== 'All' && u.p.indexOf(sel) < 0) {
          const b = document.querySelector('#chips [data-c="All"]');
          if (b) b.click();
        }
        st = u.s;
        autoSt = true;
        $('st').value = u.s;
        spv = '';
        wasSel = true;
        fillSp();
        shown = 12;
        draw();
        inp.blur();
      }
      window.dcUniReset = () => {
        inp.value = '';
        wasSel = false;
        autoSt = false;
        closeL();
      };
      elAdd(inp, 'focus', openL);
      elAdd(inp, 'click', openL);
      elAdd(inp, 'input', () => {
        render();
        lst.hidden = false;
        inp.setAttribute('aria-expanded', 'true');
        const n = !!selUni();
        if (n !== wasSel) {
          wasSel = n;
          if (!n && autoSt) {
            autoSt = false;
            st = '';
            $('st').value = '';
          }
          spv = '';
          fillSp();
          shown = 12;
          draw();
        }
      });
      elAdd(lst, 'mousedown', (e) => {
        const li = e.target.closest('li[data-k]');
        if (li) {
          e.preventDefault();
          pick(vis[+li.dataset.k]);
        }
      });
      elAdd(inp, 'keydown', (e) => {
        const it = lst.querySelectorAll('li[data-k]');
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (lst.hidden) openL();
          act = Math.min(act + 1, it.length - 1);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          act = Math.max(act - 1, 0);
        } else if (e.key === 'Enter') {
          if (!lst.hidden && act >= 0 && vis[act]) {
            e.preventDefault();
            pick(vis[act]);
          } else {
            closeL();
          }
          return;
        } else if (e.key === 'Escape') {
          closeL();
          return;
        } else {
          return;
        }
        it.forEach((li, k) => li.setAttribute('aria-selected', k === act ? 'true' : 'false'));
        if (it[act]) {
          it[act].scrollIntoView({ block: 'nearest' });
          inp.setAttribute('aria-activedescendant', it[act].id);
        }
      });
      docAdd('click', (e) => {
        if (!e.target.closest('.usw')) closeL();
      });
    })();
  }

  /* ===== Compare Tool (only on /compare) ===== */
  let quick = null;
  let fillS = () => {};
  let fillP = () => {};
  let fill = () => {};
  let cmp = () => {};
  if ($('s0') && $('ct')) {
    const curU = () => {
      const v = $('s0').value;
      return v === '' ? null : U[+v];
    };
    fillP = () => {
      const u = curU();
      const c = $('s2').value;
      const L = P.filter((x) => !u || u.p.indexOf(x[0]) > -1).map((x) => x[0]);
      $('s2').replaceChildren(
        ...L.map((x) => {
          const opt = document.createElement('option');
          opt.value = x;
          opt.textContent = x;
          return opt;
        })
      );
      $('s2').value = L.indexOf(c) > -1 ? c : L[0] || '';
    };
    fillS = () => {
      const u = curU();
      const g = $('s2').value;
      const c = $('s3').value;
      const L = u ? ((u.sp && u.sp[g]) || []).map((s) => [s, 0]) : SPL(g);
      const first = document.createElement('option');
      first.value = '';
      first.textContent = 'All specialisations';
      $('s3').replaceChildren(
        first,
        ...L.map((x) => {
          const opt = document.createElement('option');
          opt.value = x[0];
          opt.textContent = `${x[0]}${x[1] ? ` (${x[1]})` : ''}`;
          return opt;
        })
      );
      $('s3').value = L.some((x) => x[0] === c) ? c : '';
    };
    fill = () => {
      const g = $('s2').value;
      const sS = $('s3').value;
      const a = $('s0').value;
      const b = $('s1').value;
      const buildUniOpts = (excludeVal) => {
        const list = [];
        const def = document.createElement('option');
        def.value = '';
        def.textContent = 'Select university';
        list.push(def);
        U.forEach((u, i) => {
          if (has(u, g, sS) && (excludeVal == null || String(i) !== excludeVal)) {
            const opt = document.createElement('option');
            opt.value = String(i);
            opt.textContent = u.n;
            list.push(opt);
          }
        });
        return list;
      };
      $('s0').replaceChildren(...buildUniOpts(null));
      $('s1').replaceChildren(...buildUniOpts(a));
      const ok = U.map((u, i) => (has(u, g, sS) ? i : -1)).filter((i) => i > -1);
      $('s0').value = a !== '' && ok.indexOf(+a) > -1 ? a : '';
      $('s1').value = b !== '' && b !== a && ok.indexOf(+b) > -1 ? b : '';
    };
    const v = (x) => (x ? esc(x) : '<span class="na">Ask counsellor</span>');
    cmp = () => {
      const g = $('s2').value;
      const pr = P.filter((x) => x[0] === g)[0] || P[0];
      $('spb2').innerHTML = banner(g, $('s3').value, (curU() || {}).s || '');
      const S = ['s0', 's1']
        .map((id) => U[$(id).value])
        .filter(Boolean)
        .filter((u, i, a) => a.indexOf(u) === i);
      if (S.length < 1) {
        $('ct').innerHTML = '<tr><td class="cempty"><b>Start here.</b> Choose a university in step 1, or tap a popular comparison above. Programme and specialisation options will then show only what that university offers.</td></tr>';
        return;
      }
      const nn = (u) => {
        const m = u.nirf && u.nirf.match(/\d+/);
        return m ? +m[0] : 9999;
      };
      let best = null;
      if (S.length === 2) {
        const na = nn(S[0]);
        const nb = nn(S[1]);
        if (na < 9999 && nb < 9999 && na !== nb) best = na < nb ? S[0] : S[1];
      }
      const rows = [
        ['University', (u) => `<b>${esc(u.n)}</b>`],
        ['Programme', () => `${esc(g)} (${esc(pr[1])})`],
        ['State', (u) => esc(u.s)],
        ['Type', (u) => esc(u.t)],
        ['Approved online programmes', (u) => esc(u.c)],
        ['Specialisations offered', (u) => { const a = u.sp && u.sp[g]; return a ? esc(a.join(', ')) : '<span class="na">Ask counsellor</span>'; }],
        ['All programmes', (u) => esc(u.p.join(', '))],
        ['NAAC grade', (u) => v(u.naac)],
        ['NIRF 2025 rank (University)', (u) => esc(u.nirf || 'Not in the top 200') + (best === u ? ' <span class="bdg">Higher ranked</span>' : '')],
        ['NIRF 2025 rank (Overall)', (u) => esc(u.nirfo ? (u.nirfo.charAt(0) === '#' ? `${u.nirfo} of 100` : u.nirfo) : 'Not in the top 200')],
        ['Fee structure', (u) => v(u.fees && u.fees[g])],
        ['Eligibility', (u) => v(u.elig && u.elig[g])],
        ['Mode of study', (u) => mpill(u, g) + (u.ad && u.ad[g] ? ' <span class="mdp aw">Admission unconfirmed</span>' : '')],
        ['Approval basis', () => 'Listed for this programme in the UGC-DEB 2026–27 approved list. <a href="https://deb.ugc.ac.in/" target="_blank" rel="noopener">Verify at deb.ugc.ac.in</a>'],
        ['Fee source and date checked', (u) => srcl(u, g) || '<span class="na">No fee recorded yet</span>'],
        ['USP', (u) => v(u.usp && u.usp[g])],
      ];
      $('ct').innerHTML =
        rows
          .map(
            (r) =>
              `<tr><th>${r[0]}</th>${S.map((u) => {
                let h = String(r[1](u));
                if (isGov(u)) h = h.replace(/Ask counsellor/g, 'See official website');
                return `<td>${h}</td>`;
              }).join('')}</tr>`
          )
          .join('') +
        `<tr><td class="srcn" colspan="${S.length + 1}">Fee basis: figures are the university's published fees. Unless the text says otherwise they are totals for the whole programme, and exam, registration, certificate and other charges may be extra. Prices can change each intake, so confirm with the university before paying. The source link opens the university&#39;s own page after a quick enquiry, so a counsellor can also help with the questions a web page cannot answer.</td></tr>` +
        (S.length < 2 ? '<tr><td class="na" colspan="2">Tap "Add another university" to compare side by side.</td></tr>' : '');
      [].forEach.call($('ct').rows, (r) => {
        const t = r.cells[0] && r.cells[0].textContent;
        if (/^Fee/.test(t)) r.classList.add('key');
      });
    };
    const ix = (n) => {
      for (let i = 0; i < U.length; i++) if (U[i].n === n) return i;
      return -1;
    };
    quick = (p, a, b) => {
      $('s0').value = '';
      fillP();
      $('s2').value = p;
      fillS();
      $('s3').value = '';
      fill();
      $('s0').value = ix(a);
      fillP();
      $('s2').value = p;
      fillS();
      fill();
      if ($('s1').style.display === 'none') $('add2').click();
      $('s1').value = ix(b);
      cmp();
    };
    window.fillS = fillS;
    window.quick = quick;

    $('s0').onchange = () => { fillP(); fillS(); fill(); cmp(); };
    $('s2').onchange = () => { fillS(); fill(); cmp(); };
    $('s3').onchange = () => { fill(); cmp(); };
    $('s1').onchange = cmp;
    fillP();
    fillS();
    fill();
    $('s1').style.display = '';
    $('add2').style.display = 'none';
    $('add2').onclick = function () {
      const e = $('s1');
      const open = e.style.display === 'none';
      e.style.display = open ? '' : 'none';
      if (!open) e.value = '';
      this.textContent = open ? '− Remove second university' : '+ Add another university to compare';
      cmp();
    };
    [].forEach.call(document.querySelectorAll('.qk [data-q]'), (c) => {
      c.onclick = function () {
        const d = this.dataset.q.split('|');
        quick(d[0], d[1], d[2]);
      };
    });
    cmp();
  }

  /* ===== Guide Accordion Buttons (only on /guide) ===== */
  if ($('gexp') || $('gcol')) {
    const ds = () => document.querySelectorAll('#guide .gc');
    if ($('gexp')) $('gexp').onclick = () => ds().forEach((d) => { d.open = true; });
    if ($('gcol')) $('gcol').onclick = () => ds().forEach((d) => { d.open = false; });
  }

  /* ===== Contact Form (only on /contact) ===== */
  let contactCaptcha = null;
  let popupCaptcha = null;
  let quizCaptcha = null;
  let reviewCaptcha = null;
  if ($('g') && $('go')) {
    contactCaptcha = mountTurnstile($('cf-ts-contact'));
    $('g').onchange = function () {
      const L = SPL(this.value).slice(0, 14);
      const sq = $('sq');
      if (!this.value) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'Select programme first';
        sq.replaceChildren(opt);
        return;
      }
      const mk = (val, text) => {
        const o = document.createElement('option');
        o.value = val;
        o.textContent = text;
        return o;
      };
      sq.replaceChildren(
        mk('', 'Select specialisation'),
        ...L.map((x) => mk(x[0], x[0])),
        mk('Not sure - need guidance', 'Not sure - need guidance')
      );
    };
    $('go').onclick = async () => {
      const n = $('n').value.trim();
      const p = $('p').value.trim();
      const e = $('e').value.trim();
      const ql = $('ql').value;
      const g = $('g').value;
      if (!n || p.replace(/\D/g, '').length < 10) {
        $('msg').textContent = 'Enter your name and a 10-digit phone number.';
        return;
      }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) {
        $('msg').textContent = 'Enter a valid email ID.';
        return;
      }
      if (!ql) {
        $('msg').textContent = 'Select your highest educational qualification.';
        return;
      }
      if (!g) {
        $('msg').textContent = 'Select a programme.';
        return;
      }
      const sq = $('sq').value;
      if (!sq) {
        $('msg').textContent = 'Select a preferred specialisation.';
        return;
      }
      const capStatus = contactCaptcha ? contactCaptcha.getStatus() : { token: '', expired: false, errored: false, ready: false };
      if (isSupabaseConfigured && !capStatus.ready) {
        $('msg').textContent = capStatus.expired
          ? 'Verification expired. Please complete the check again.'
          : capStatus.errored
            ? 'Verification failed. Please retry the check.'
            : contactCaptcha?.configured
              ? 'Please complete the bot verification check.'
              : 'Bot verification is not configured on this environment.';
        return;
      }
      const hpVal = $('cf-hp-contact') ? $('cf-hp-contact').value : '';
      const btn = $('go');
      btn.disabled = true;
      $('msg').textContent = 'Submitting your request...';
      try {
        if (window.dcSend) {
          await window.dcSend({ source: 'contact-form', name: n, phone: p, email: e, qualification: ql, programme: g, specialisation: sq, consent: false, consent_text: 'no tick box on this form', captchaToken: capStatus.token, website: hpVal });
        }
        contactCaptcha?.reset();
        $('msg').textContent = 'Request received! Opening WhatsApp to confirm your request.';
        window.open(
          `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hi, I'm ${n} (${p}, ${e}). Highest qualification: ${ql}. I want counselling for ${g} (${sq}) online.`)}`,
          '_blank'
        );
      } catch (err) {
        contactCaptcha?.reset();
        $('msg').textContent = err?.message || 'Unable to submit right now. Please try again.';
      } finally {
        btn.disabled = false;
      }
    };
  }

  /* ===== Career Explorer Data (global for Chat Assistant) + UI (only on /careers) ===== */
  const TK = {
    gm: [['Management Trainee', 'Business Development Executive', 'Operations Executive', 'Sales Executive', 'Customer Success Associate'], ['Assistant Manager', 'Business Analyst', 'Project Coordinator', 'Account Manager', 'Senior Executive'], ['Manager', 'Project Manager', 'Programme or Product Manager', 'Business Unit Manager', 'Key Account Manager'], ['Senior Manager', 'Associate Director', 'Head of Department', 'Regional Manager', 'Strategy Manager'], ['Director', 'General Manager', 'Vice President', 'Business Head', 'Entrepreneur']],
    fin: [['Junior Financial Analyst', 'Accounts Executive', 'Credit or Loan Officer', 'Audit Associate', 'Banking Relationship Executive'], ['Senior Analyst', 'Credit Analyst', 'FP&A Analyst', 'Tax and Compliance Executive', 'Research Associate'], ['Finance Manager', 'FP&A Manager', 'Credit or Risk Manager', 'Audit Manager', 'Treasury Manager'], ['Senior Finance Manager', 'Associate Director, Finance', 'Financial Controller', 'Head of Credit or Risk'], ['Finance Director', 'Vice President, Finance', 'CFO track', 'Chief Risk Officer track']],
    mkt: [['Digital Marketing Executive', 'Social Media Executive', 'Content or SEO Executive', 'Brand Associate', 'Sales and Marketing Trainee'], ['Digital Marketing Specialist', 'Performance Marketing Executive', 'Campaign or CRM Executive', 'Product Marketing Executive', 'Senior Marketing Executive'], ['Marketing Manager', 'Brand Manager', 'Performance Marketing Manager', 'Growth Manager', 'Category Manager'], ['Senior Marketing Manager', 'Associate Director, Marketing', 'Head of Digital', 'Regional Marketing Head'], ['Director or VP, Marketing', 'Chief Marketing Officer track', 'Head of Growth']],
    hr: [['HR Executive', 'Talent Acquisition Executive', 'HR Operations Associate', 'Payroll and Compliance Executive', 'Learning and Development Coordinator'], ['HR Generalist', 'Senior Recruiter', 'Junior HR Business Partner', 'Compensation and Benefits Analyst', 'Employee Engagement Specialist'], ['HR Manager', 'HR Business Partner', 'Talent Acquisition Manager', 'L&D Manager', 'Compensation and Benefits Manager'], ['Senior HR Manager', 'Associate Director, HR', 'Head of Talent', 'HR Head for a business unit'], ['HR Director', 'Vice President, HR', 'CHRO track', 'Head of People and Culture']],
    ops: [['Operations Executive', 'Supply Chain or Logistics Executive', 'Procurement Executive', 'Planning Coordinator', 'Project Coordinator'], ['Senior Operations Executive', 'Supply Chain Analyst', 'Buyer or Procurement Officer', 'Logistics Coordinator', 'Project Executive'], ['Operations Manager', 'Supply Chain Manager', 'Procurement Manager', 'Project Manager', 'Logistics Manager'], ['Senior Manager, Operations', 'Associate Director, Supply Chain', 'Business Operations Head', 'Programme Manager'], ['Director, Operations', 'Vice President, Supply Chain', 'COO track', 'Head of Operations']],
    data: [['Junior Data Analyst', 'MIS Executive', 'Junior Business Analyst', 'Reporting Analyst', 'Research Associate'], ['Data Analyst', 'Business Intelligence Analyst', 'Senior Business Analyst', 'Data Operations Analyst', 'Analytics Associate Consultant'], ['Senior Data Analyst', 'Analytics Manager', 'BI Lead', 'Data Product Analyst', 'Data Scientist (with strong skills)'], ['Senior Analytics Manager', 'Associate Director, Analytics', 'Data Science Lead', 'Head of BI'], ['Director, Analytics or Data', 'Vice President, Data', 'Chief Data or Analytics Officer track']],
    ai: [['Junior ML or AI Engineer', 'Data Analyst', 'AI Research Associate', 'AI Operations Associate', 'Python Developer'], ['Machine Learning Engineer', 'Data Scientist', 'NLP Engineer', 'Computer Vision Engineer', 'AI Solutions Associate'], ['Senior ML Engineer', 'Senior Data Scientist', 'Lead AI Engineer', 'MLOps Engineer', 'AI Product Manager'], ['ML or AI Lead', 'Principal Data Scientist', 'AI Architect', 'AI Programme Manager'], ['Head of AI or ML', 'Director, Data Science and AI', 'AI strategy leader', 'CTO track']],
    it: [['Trainee Software Developer', 'Junior Web or Mobile Developer', 'QA or Test Engineer', 'Support Engineer', 'IT Analyst'], ['Software Developer', 'Full-stack Developer', 'Junior DevOps or Cloud Engineer', 'Business Systems Analyst', 'Technical Support Lead'], ['Senior Software Engineer', 'Technical Lead', 'Cloud or DevOps Engineer', 'Junior Solutions Architect', 'IT Project Manager'], ['Engineering Manager', 'Solutions Architect', 'Senior IT Programme Manager', 'Technical Architect'], ['Director, Engineering or IT', 'Vice President, Technology', 'CTO or CIO track', 'Head of IT']],
    cyber: [['SOC Analyst (Level 1)', 'Junior Penetration Tester', 'IT Security Associate', 'Vulnerability Analyst', 'Compliance Associate'], ['SOC Analyst (Level 2)', 'Cyber Security Analyst', 'Penetration Tester', 'Cloud Security Associate', 'Incident Response Analyst'], ['Senior Security Analyst', 'Security Engineer', 'Threat Intelligence Analyst', 'GRC Specialist', 'Security Consultant'], ['Security Architect', 'Security Manager', 'Incident Response Lead', 'GRC or Compliance Manager'], ['Head of Security or CISO track', 'Director, Information Security', 'Security Practice Lead']],
    health: [['Hospital Administration Executive', 'Patient Relations Executive', 'Quality or Medical Records Executive', 'Healthcare Operations Associate', 'Insurance or TPA Coordinator'], ['Hospital Operations Executive', 'Quality Coordinator', 'Healthcare Business Development Executive', 'Billing or Revenue Cycle Analyst', 'Healthcare Analyst'], ['Hospital Operations Manager', 'Quality Manager', 'Healthcare Business Manager', 'Revenue Cycle Manager', 'Pharma Sales or Marketing Manager'], ['Senior Manager, Hospital Operations', 'Associate Director, Healthcare', 'Unit Head', 'Healthcare Consultant'], ['Director, Hospital Administration', 'Vice President, Healthcare Business', 'COO track at a hospital group']],
    hosp: [['Front Office or Guest Relations Executive', 'Travel Consultant', 'Events Coordinator', 'Ground Operations Trainee', 'Hospitality Management Trainee'], ['Front Office or Operations Supervisor', 'Travel Sales Executive', 'Event Executive', 'Reservations or Revenue Executive', 'Guest Experience Coordinator'], ['Hotel or Resort Operations Manager', 'Events Manager', 'Travel Business Manager', 'Airline or Airport Operations Manager', 'Sales Manager, Hospitality'], ['Senior Manager, Operations or Sales', 'Assistant General Manager', 'Regional Manager', 'Revenue Manager'], ['General Manager', 'Director, Operations or Sales', 'Vice President, Hospitality', 'Business Owner']],
    media: [['Content Writer', 'Junior Journalist or Reporter', 'Social Media or Content Executive', 'PR or Communications Executive', 'Junior Designer'], ['Senior Content Writer', 'Journalist or Correspondent', 'Communications Executive', 'Video or Multimedia Producer', 'Designer'], ['Content or Editorial Manager', 'Communications Manager', 'Senior Designer or Art Director', 'Producer', 'PR Manager'], ['Senior Editor', 'Head of Communications', 'Creative Director', 'Associate Director, Corporate Communications'], ['Editor-in-Chief', 'Director, Communications or Creative', 'Vice President, Corporate Affairs', 'Media entrepreneur']],
    arts: [['Research Assistant', 'Content or Editorial Executive', 'Social Sector or Policy Associate', 'Teaching Assistant (check eligibility rules)', 'Competitive-exam aspirant for government roles'], ['Content Strategist', 'Programme Executive (NGO or CSR)', 'Policy Research Analyst', 'Academic Coordinator', 'HR or Operations Executive (after a switch)'], ['Programme Manager (NGO or CSR)', 'Senior Research Analyst', 'Policy Manager', 'Communications Manager', 'Lecturer (eligibility rules apply)'], ['Senior Programme Manager', 'Policy Advisor', 'Head of Research', 'Assistant Professor (needs NET or PhD as per rules)'], ['Director, Programmes or Policy', 'Consultant', 'Senior academic or policy leader', 'Public administration roles (through exams)']],
  };
  const TN = { gm: 'General management', fin: 'Finance & accounting', mkt: 'Marketing & digital', hr: 'HR & people', ops: 'Operations, supply chain & projects', data: 'Data & analytics', ai: 'AI & machine learning', it: 'Software & IT', cyber: 'Cyber security', health: 'Healthcare & hospital management', hosp: 'Travel, hospitality & events', media: 'Media, communication & design', arts: 'Arts, policy & public administration' };
  const ST = ['You will mostly be hired on skills, projects and internships. An online degree helps you clear the eligibility filter, but campus drives are rare, so build a portfolio and apply directly.', 'This is the strongest window to switch role or industry. Your work experience counts for more than the degree, and the degree helps with eligibility for the next level.', "Managers are hired on track record. A recognised master's degree is often a stated requirement for people-manager or lead roles, so check the job posts you are aiming for.", 'Senior roles depend on results and your network. An online MBA can help the move from specialist to general management, but it is rarely the only factor.', 'At this level, leadership record and network decide outcomes. The degree mostly adds a formal credential, so use it for a specific goal such as consulting, teaching or a board role.'];
  const HP = ['A university with a known name and a working career cell makes it easier to get a first interview. Ask for placement numbers for your programme, not a headline percentage.', 'Ranking helps most when you change employers or industries. For an internal promotion, your manager and results matter more.', 'A recognised degree plus approvals (UGC-DEB, and AICTE for MBA or MCA) is what most employers check. Rank is a tie-breaker, not the deciding factor.', 'Brand and alumni network matter more for moves into general management or a new company. Ask alumni of your target programme where they work now.', 'Rank matters little here. Approvals and the credential itself are usually enough.'];
  const C2 = { mgmt: 'gm', global: 'gm', finance: 'fin', econ: 'fin', marketing: 'mkt', hr: 'hr', ops: 'ops', construction: 'ops', data: 'data', ai: 'ai', code: 'it', cyber: 'cyber', health: 'health', hospitality: 'hosp', media: 'media', design: 'media', edu: 'arts', legal: 'arts' };
  window.DCP = { TK, TN, ST, HP, C2 };

  if ($('pxd') && $('pxr')) {
    let x = 0;
    const UG = { BBA: 1, BCA: 1, BCom: 1, BA: 1, BSc: 1 };
    const dd = $('pxd');
    const ss = $('pxs');
    const BL = ['Fresher to 2 years', '2 to 5 years', '5 to 8 years', '8 to 12 years', '12+ years'];
    dd.replaceChildren(
      ...P.map((p) => {
        const o = document.createElement('option');
        o.value = p[0];
        o.textContent = p[0];
        return o;
      })
    );
    const fillExpS = () => {
      const L = SPL(dd.value).slice(0, 16);
      const def = document.createElement('option');
      def.value = '';
      def.textContent = 'Any or general';
      ss.replaceChildren(
        def,
        ...L.map((a) => {
          const o = document.createElement('option');
          o.value = a[0];
          o.textContent = a[0];
          return o;
        })
      );
    };
    const pay = (t) => {
      let s = '<div class="pay"><b>Pay reality:</b> ';
      if (t === 'data' || t === 'ai' || t === 'it' || t === 'cyber') s += 'Published example for a tech role: Data Engineer averages about \u20b98 LPA at 1 to 3 years, \u20b911.9 LPA at 3 to 6 years and \u20b918.4 LPA at 6 to 9 years (AmbitionBox, Oct 2026). Your role, employer and city can move this a lot.';
      else if (t === 'gm' || t === 'fin' || t === 'mkt' || t === 'hr' || t === 'ops') s += 'A third-party review of online MBAs reports freshers entering at about \u20b93 to 5 LPA and experienced professionals moving up to about \u20b910 to 12 LPA (unverified). Outcomes vary by specialisation, experience and city.';
      else s += 'We have no verified salary figure for this track yet. Check live data for your exact role and city before you decide.';
      return `${s} Average salary hikes in India were about 9% in 2024.</div>`;
    };
    const rn = () => {
      const d = dd.value;
      const sp = ss.value;
      const t = C2[catOf(d, sp)] || 'gm';
      const ro = TK[t][x];
      $('pxbn').innerHTML = banner(d, sp, '');
      const note = UG[d] && x === 0 ? '<p>With a bachelor\u2019s degree you will usually start at junior or associate level. Many people add a master\u2019s later for manager-track roles.</p>' : UG[d] && x >= 2 ? '<p>Check whether the roles you want ask for a master\u2019s degree.</p>' : '';
      const lad = `<div class="lad">${TK[t].map((r, k) => `<button type="button" class="ls${k === x ? ' on' : ''}" data-l="${k}"><small>${esc(BL[k])}</small><b>${esc(r[0])}</b></button>`).join('')}</div>`;
      $('pxr').innerHTML = `<div class="pxh2"><div><h4>${esc(d)}${sp ? ` \u00b7 ${esc(sp)}` : ''}</h4><span>${esc(TN[t])}</span></div><span class="pill">${esc(BL[x])}</span></div><div class="pxbd"><b class="pxk">Career ladder <em>(tap a stage)</em></b>${lad}<b class="pxk">Typical roles at this stage</b><div class="rl">${ro.map((r) => `<span>${esc(r)}</span>`).join('')}</div><div class="pxi"><div class="pxc"><b>What this stage looks like</b><p>${esc(ST[x])}</p></div><div class="pxc"><b>How the degree and university help</b><p>${esc(HP[x])}</p></div></div>${note}${pay(t)}<div class="pxa"><button type="button" class="btn" id="pxc">Compare universities for ${esc(d)}</button><button type="button" class="btn o" id="pxt">Talk to a counsellor</button></div></div>`;
      $('pxc').onclick = () => nav(`/compare?p=${encodeURIComponent(d)}`);
      $('pxt').onclick = () => nav(`/contact?g=${encodeURIComponent(d)}`);
      [].forEach.call(document.querySelectorAll('#pxr .ls'), (b) => {
        b.onclick = function () { setBand(+this.dataset.l); };
      });
    };
    const setBand = (i) => {
      x = i;
      [].forEach.call(document.querySelectorAll('#pxb [data-x]'), (y) => y.setAttribute('aria-pressed', +y.dataset.x === i ? 'true' : 'false'));
      rn();
    };
    dd.onchange = () => { fillExpS(); rn(); };
    ss.onchange = rn;
    [].forEach.call(document.querySelectorAll('#pxb [data-x]'), (c) => {
      c.onclick = function () { setBand(+this.dataset.x); };
    });
    [].forEach.call(document.querySelectorAll('.pxx [data-qd]'), (c) => {
      c.onclick = function () {
        dd.value = this.dataset.qd;
        fillExpS();
        const s = this.dataset.qs;
        ss.value = [].some.call(ss.options, (o) => o.value === s) ? s : '';
        setBand(+this.dataset.qb);
      };
    });
    fillExpS();
    rn();
  }

  /* ===== Home "Why a degree?" Combobox (only on /) ===== */
  if ($('rsi')) {
    const RS = [
      { t: 'Get a promotion or salary hike', p: ['MBA'], b: ['Ask HR or your manager which qualification actually matters for your next role, and whether the company recognises or reimburses an online degree.', 'Pick a programme and specialisation that match the role you want, not just the cheapest option.', 'Look for live weekend or evening sessions plus recordings, so your job is not disrupted.', 'Check the NAAC grade and NIRF rank, and for MBA or MCA ask whether the programme also has AICTE approval.', 'Ask whether certifications, projects or career services are included in the fee or cost extra.', 'A degree can help, but it does not guarantee a promotion or raise.'] },
      { t: 'Switch to a new career or industry', p: ['MCA', 'MSc'], b: ['Choose the specialisation that matches your target role, and read the subject list and tools taught.', 'Check eligibility: your degree stream may need a bridge course (for example, mathematics for some MCA and MSc programmes).', 'Ask whether projects, internships or portfolio work are open to online learners.', 'Placement assistance is not a guaranteed job. Ask for examples of learners who changed careers.', 'Consider a short certificate alongside the degree to test the new field first.'] },
      { t: 'Meet a job or government-exam eligibility rule', p: ['BA', 'BCom', 'MA'], b: ['Read the recruiting body’s notification: does it accept online degrees, and which degree names or subjects does it require?', 'Confirm that the programme is on the UGC-DEB list for your admission session and keep the approval proof.', 'Ask the university for the wording of the degree certificate and check it against the notification.', 'Avoid programmes promising a very short duration, and check the minimum duration rules.', 'Keep your registration and DEB ID details after enrolment.'] },
      { t: 'Study while working full-time', p: ['MBA', 'MCom'], b: ['Find out the weekly time needed (often 8–10 hours) and whether live classes are on weekends or evenings.', 'Check that recordings are available and how flexible assignment deadlines are.', 'Ask whether exams are online proctored or at exam centres, where the centres are, and how rescheduling works.', 'Check attendance or participation rules, since some programmes require a minimum.', 'Ask about support hours and how quickly doubts are answered.'] },
      { t: 'Complete a degree I left midway or return after a break', p: ['BA', 'BCom', 'BBA'], b: ['Ask whether credits from your earlier study can be transferred or recognised, and get the answer in writing.', 'Check eligibility for gap years and any age limits.', 'Note the maximum time allowed to finish the programme.', 'Choose programmes with flexible start dates; many admit twice a year.', 'Ask about orientation and mentoring for learners returning to study.'] },
      { t: 'Save money compared with a campus degree', p: ['MBA', 'BBA'], b: ['Ask for the total programme fee, not just the semester fee, and add registration, exam, platform and certificate charges.', 'Early-bird discounts have deadlines and conditions. Read them before deciding.', '“No-cost EMI” can still carry charges. Compare it with paying by semester.', 'Compare at least three universities on total cost. In our data, MBA totals run from about ₹56,000 to nearly ₹3 lakh.', 'Cheaper is not always better: check approvals, accreditation and the refund policy first.'] },
      { t: 'Prepare for higher studies or study abroad', p: ['MSc', 'MA'], b: ['Read the entry rules of the university or country you want to join next, including how they treat online degrees.', 'Ask which credential evaluators have assessed the degree, and do not rely on a logo alone.', 'Check the depth of the syllabus (maths, research, project work) against what your next programme expects.', 'If you plan UGC-NET or a PhD, check the subject and eligibility rules.', 'Ask how transcripts and certificates are issued.'] },
      { t: 'Start or grow my own business', p: ['MBA', 'BBA'], b: ['Look at subjects such as entrepreneurship, finance, marketing and operations, and at practical projects and case studies.', 'Choose a flexible schedule with recordings, since business hours are unpredictable.', 'Ask whether mentoring, incubation or networking access is included, and whether it costs extra.', 'Keep fees modest and avoid paying for extras you will not use.', 'Ask for evidence of alumni outcomes instead of general claims.'] },
      { t: 'Build skills in AI, data and technology', p: ['MCA', 'MSc', 'BCA'], b: ['Check how deep the curriculum goes (tools such as Python and SQL, machine learning) and when the syllabus was last updated.', 'Ask whether a specialisation is a full track or only a few electives.', 'Check eligibility, especially mathematics requirements and bridge courses.', 'Look for virtual labs and hands-on projects.', 'Ask whether industry certifications are included in the fee.'] },
      { t: 'Study from my hometown without relocating', p: ['MBA', 'MA', 'BCom'], b: ['Check where exams are held and how far you would have to travel.', 'Confirm device and internet needs, and whether there is a mobile app or low-bandwidth option.', 'Check the language of teaching and support, including Hindi or regional-language help.', 'Ask whether campus visits or immersions are optional and what they cost.', 'Check support hours and how you reach the university when you need help.'] },
    ];
    const inp = $('rsi');
    const lst = $('rsl');
    const pan = $('rsp');
    const tg = $('rsx');
    let act = -1;
    let vis = [];
    const render = (f) => {
      const q = (f || '').toLowerCase().trim();
      vis = RS.map((r, i) => i).filter((i) => !q || RS[i].t.toLowerCase().indexOf(q) > -1);
      lst.innerHTML = vis.length ? vis.map((i, k) => `<li role="option" id="rso${k}" data-i="${i}">${RS[i].t}</li>`).join('') : '<li class="none">No match - try another word</li>';
      act = -1;
    };
    const open = () => {
      render(inp.value && RS.some((r) => r.t === inp.value) ? '' : inp.value);
      lst.hidden = false;
      inp.setAttribute('aria-expanded', 'true');
    };
    const close = () => {
      lst.hidden = true;
      inp.setAttribute('aria-expanded', 'false');
      act = -1;
    };
    const show = (i) => {
      const r = RS[i];
      inp.value = r.t;
      close();
      pan.innerHTML = `<div class="rsh"><div><h3>Things to keep in mind while choosing a university</h3><p class="rss">For: ${r.t.toLowerCase()}</p></div><button type="button" class="rsc" aria-label="Hide these tips">Hide &#10005;</button></div><ul>${r.b.map((b) => `<li>${b}</li>`).join('')}</ul><div class="rsa"><b>Programmes to look at:</b>${r.p.map((p) => `<button type="button" class="chip" data-p="${p}">${p}</button>`).join('')}<a class="btn" href="/guide" data-g="1">Full checklist</a><a class="btn" href="/contact" data-l="${r.p[0]}">Talk to a counsellor</a></div>`;
      pan.hidden = false;
      inp.blur();
      pan.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    elAdd(inp, 'focus', open);
    elAdd(inp, 'click', open);
    elAdd(inp, 'input', () => { render(inp.value); lst.hidden = false; inp.setAttribute('aria-expanded', 'true'); });
    tg.onclick = () => { if (lst.hidden) { inp.focus(); open(); } else close(); };
    elAdd(lst, 'mousedown', (e) => {
      const li = e.target.closest('li[data-i]');
      if (li) { e.preventDefault(); show(+li.dataset.i); }
    });
    elAdd(inp, 'keydown', (e) => {
      const items = lst.querySelectorAll('li[data-i]');
      if (e.key === 'ArrowDown') { e.preventDefault(); if (lst.hidden) open(); act = Math.min(act + 1, items.length - 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(act - 1, 0); }
      else if (e.key === 'Enter') { e.preventDefault(); if (act >= 0 && items[act]) show(+items[act].dataset.i); else if (items[0]) show(+items[0].dataset.i); return; }
      else if (e.key === 'Escape') { close(); return; }
      else return;
      items.forEach((li, k) => li.setAttribute('aria-selected', k === act ? 'true' : 'false'));
      if (items[act]) { items[act].scrollIntoView({ block: 'nearest' }); inp.setAttribute('aria-activedescendant', items[act].id); }
    });
    docAdd('click', (e) => { if (!e.target.closest('.rsb')) close(); });
    elAdd(pan, 'click', (e) => {
      const x = e.target.closest('.rsc');
      if (x) { pan.hidden = true; return; }
      const c = e.target.closest('[data-p]');
      if (c) { nav(`/universities?prog=${encodeURIComponent(c.dataset.p)}`); return; }
      const l = e.target.closest('[data-l]');
      if (l) { e.preventDefault(); nav(`/contact?g=${encodeURIComponent(l.dataset.l)}`); return; }
      const g = e.target.closest('[data-g]');
      if (g) { e.preventDefault(); nav('/guide'); }
    });
  }

  /* ===== Tools Section (only on /) ===== */
  if ($('tools')) {
    const cards = document.querySelectorAll('#tools .tlc');
    const act = (k) => {
      if (k === 'why') {
        const e = $('rsi');
        if (e) {
          e.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(() => e.focus(), 450);
        }
      } else if (k === 'cmp') nav('/compare');
      else if (k === 'car') nav('/careers#pl-roles');
      else if (k === 'bud') nav('/universities#bud');
      else if (k === 'bot') {
        if ($('cb') && $('cb').hidden && $('cbt')) $('cbt').click();
      }
    };
    [].forEach.call(cards, (c) => {
      c.onclick = function () { act(this.dataset.tl); };
    });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (en) => {
          en.forEach((x) => {
            if (x.isIntersecting) {
              [].forEach.call(cards, (c, i) => setTimeout(() => c.classList.add('pulse'), i * 150));
              io.disconnect();
            }
          });
        },
        { threshold: 0.35 }
      );
      io.observe($('tools'));
    }
  }

  /* ===== Chat Assistant (global widget) ===== */
  (() => {
    let S = { p: '', sp: '', q: '' };
    const box = $('cbm');
    const inp = $('cbi');
    let started = false;
    if (!box || !inp || !$('cb') || !$('cbt')) return;

    const PROGS = ['MBA', 'MCA', 'MSc', 'BBA', 'BCA', 'BCom', 'MCom', 'MA', 'BA', 'BSc'];
    const SECTION_ROUTES = {
      unis: '/universities',
      compare: '/compare',
      'pl-roles': '/careers#pl-roles',
      'pl-rank': '/careers#pl-rank',
      placements: '/careers',
      guide: '/guide',
      about: '/about',
      'about-earn': '/how-we-earn#about-earn',
      lead: '/contact',
    };

    const add = (t, w) => {
      const d = document.createElement('div');
      d.className = `m ${w}`;
      d.textContent = t;
      box.appendChild(d);
      box.scrollTop = box.scrollHeight;
    };
    const chips = (a) => {
      const d = document.createElement('div');
      d.className = 'qr';
      a.forEach((x) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = x[0];
        b.onclick = () => { d.remove(); add(x[0], 'u'); x[1](); };
        d.appendChild(b);
      });
      box.appendChild(d);
      box.scrollTop = box.scrollHeight;
    };
    const bot = (t, a) => { add(t, 'b'); if (a) chips(a); };
    const close = () => { $('cb').hidden = true; $('cbt').setAttribute('aria-expanded', 'false'); };
    const go = (id) => {
      close();
      const el = $(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
      else nav(SECTION_ROUTES[id] || '/');
    };
    const matches = () => U.filter((u) => has(u, S.p, S.sp));
    const line = (u, i) => {
      const f = u.fees && u.fees[S.p];
      return `${i + 1}. ${u.n} (${u.s})${u.nirf ? ` - NIRF ${u.nirf}` : ''}${f ? `\n   Fee: ${f}` : ''}`;
    };
    const browse = () => {
      close();
      if ($('chips')) {
        const b = document.querySelector(`#chips [data-c="${S.p}"]`);
        if (b) b.click();
        if (S.sp && $('sps')) { $('sps').value = S.sp; $('sps').onchange(); }
        $('unis').scrollIntoView({ behavior: 'smooth' });
      } else {
        nav(`/universities${qs({ prog: S.p, spec: S.sp })}`);
      }
    };
    const compare = () => {
      const L = matches();
      close();
      if ($('s0') && $('ct')) {
        $('s0').value = '';
        fillP();
        $('s2').value = S.p;
        fillS();
        $('s3').value = S.sp || '';
        fill();
        if (L[0]) $('s0').value = U.indexOf(L[0]);
        if (L[1]) {
          if ($('s1').style.display === 'none') $('add2').click();
          $('s1').value = U.indexOf(L[1]);
        }
        cmp();
        $('compare').scrollIntoView({ behavior: 'smooth' });
      } else {
        nav(`/compare${qs({ p: S.p, sp: S.sp, u: L[0] ? L[0].n : '', u2: L[1] ? L[1].n : '' })}`);
      }
    };
    const summary = () => {
      const L = matches().slice(0, 3).map((u) => u.n).join(', ');
      return `Hi, I chatted on DegreeChahiye. Interested in: ${S.p || 'not decided'}${S.sp ? ` (${S.sp})` : ''}${S.q ? `; qualification: ${S.q}` : ''}${L ? `; shortlisted: ${L}` : ''}. Please connect me with a counsellor.`;
    };
    const form = () => {
      const M = { '12th pass': '12th pass', Diploma: 'Diploma', Graduate: "Graduate (Bachelor's)", 'Post-graduate': "Post-graduate (Master's)" };
      close();
      if ($('g') && $('go')) {
        if (S.p) { $('g').value = S.p; $('g').onchange(); if (S.sp) $('sq').value = S.sp; }
        if (S.q && M[S.q]) $('ql').value = M[S.q];
        $('lead').scrollIntoView({ behavior: 'smooth' });
      } else {
        nav(`/contact${qs({ g: S.p, sq: S.sp })}`);
      }
    };
    const counsellor = () => {
      bot('A counsellor can share exact fees, eligibility, scholarships and admission dates. How would you like to connect?', [
        ['Chat on WhatsApp', () => { window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(summary())}`, '_blank'); bot('Opening WhatsApp with your details. You can also use the callback form.'); }],
        ['Request a callback', form],
        ['Start over', restart],
      ]);
    };
    const results = (n) => {
      const L = matches();
      const t = L.slice(0, 3);
      if (!t.length) {
        bot(`${n || ''}I couldn't find a university listing that exact specialisation. Try 'any' specialisation or talk to a counsellor.`, [
          ['Show any specialisation', () => spec('')],
          ['Talk to a counsellor', counsellor],
          ['Start over', restart],
        ]);
        return;
      }
      bot(`${n || ''}Top matches for ${S.p}${S.sp ? ` (${S.sp})` : ''}, ordered by NIRF 2025 rank where available:\n\n${t.map(line).join('\n')}${L.length > 3 ? `\n\n+${L.length - 3} more universities offer this.` : ''}\n\nFees shown are list prices where known; others need confirmation.`, [
        ['Compare universities', compare],
        ['Browse all matches', browse],
        ['Connect with a counsellor', counsellor],
        ['Start over', restart],
      ]);
    };
    const qual = (q) => {
      S.q = q;
      const pg = /^M/.test(S.p);
      let n = '';
      if (pg && (q === '12th pass' || q === 'Diploma')) n = `Note: ${S.p} is a postgraduate programme and usually needs a bachelor's degree first. A bachelor's programme may suit you better.\n\n`;
      else if (!pg && (q === 'Graduate' || q === 'Post-graduate')) n = "Note: you already hold a degree, so a master's programme may suit you better.\n\n";
      results(n);
    };
    const spec = (s) => {
      S.sp = s;
      bot('What is your highest qualification?', ['12th pass', 'Diploma', 'Graduate', 'Post-graduate'].map((q) => [q, () => qual(q)]));
    };
    const pick = (p) => {
      S.p = p;
      S.sp = '';
      const L = SPL(p).slice(0, 8);
      bot(`Great, ${p}. Which specialisation interests you? (These come from UGC-DEB programme names; universities may offer more.)`, L.map((x) => [x[0], () => spec(x[0])]).concat([['Not sure / any', () => spec('')]]));
    };
    const notsure = () => {
      bot('No problem. What is your goal?', [
        ['Management / business', () => pick('MBA')],
        ['IT / computers', () => pick('MCA')],
        ['Data / maths', () => pick('MSc')],
        ['Commerce / finance', () => pick('MCom')],
        ['Arts / humanities', () => pick('MA')],
      ]);
    };
    const start = () => {
      S = { p: '', sp: '', q: '' };
      bot("Hi! I'm the DegreeChahiye assistant. I can help you shortlist an online degree from UGC-DEB approved universities. What would you like to study? You can also type a question, for example “MBA under ₹2 lakh”, “NIRF rank of Amrita” or “Compare Amrita and VIT”.", PROGS.map((p) => [p, () => pick(p)]).concat([['Not sure', notsure]]));
    };
    const restart = () => { box.innerHTML = ''; start(); };

    /* ===== smart answers grounded in the site's own data ===== */
    const BL5 = ['fresher to 2 years', '2 to 5 years', '5 to 8 years', '8 to 12 years', '12+ years'];
    const QW = {};
    'fees fee cost price prices how much does what which who when where why are the can you tell show list about details info information please offer offers offered available online degree degrees course courses programme programmes program programs best top cheapest cheap lowest highest eligibility eligible nirf naac rank ranking grade compare versus difference between under below within lakh lakhs specialisation specialization specialisations specializations need want with without from this that have has for and'.split(' ').forEach((w) => { QW[w] = 1; });
    const STOPN = {};
    'university institute the and for technology science sciences higher education research academy deemed college management studies advanced'.split(' ').forEach((w) => { STOPN[w] = 1; });
    const tkn = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOPN[w]);
    const ALN = { vit: 'Vellore Institute of Technology', lpu: 'Lovely Professional University', mgu: 'Mahatma Gandhi University, Kottayam', mahe: 'Manipal Academy of Higher Education', muj: 'Manipal University Jaipur', smu: 'Sikkim Manipal University', nmims: 'Narsee Monjee Institute of Management Studies (NMIMS)', kiit: 'Kalinga Institute of Industrial Technology', srm: 'S.R.M. Institute of Science and Technology', gla: 'G.L.A. University', symbiosis: 'Symbiosis International', jain: 'Jain University' };
    const PRX = { MBA: /\bmba\b|master of business/, MCA: /\bmca\b|master of computer app/, MSc: /\bm\.?\s?sc\b|master of science/, BBA: /\bbba\b|bachelor of business/, BCA: /\bbca\b|bachelor of computer app/, BCom: /\bb\.?\s?com\b|bachelor of commerce/, MCom: /\bm\.?\s?com\b|master of commerce/, MA: /\bm\.?a\b|master of arts/, BA: /\bb\.?a\b|bachelor of arts/, BSc: /\bb\.?\s?sc\b|bachelor of science/ };
    const PORD = ['MBA', 'MCA', 'MSc', 'BBA', 'BCA', 'BCom', 'MCom', 'MA', 'BA', 'BSc'];
    const progOf = (l) => { for (let i = 0; i < PORD.length; i++) if (PRX[PORD[i]].test(l)) return PORD[i]; return null; };
    let ALLSP = null;
    let ALLST = null;
    const allSp = () => {
      if (ALLSP) return ALLSP;
      const o = {};
      U.forEach((u) => { for (const p in u.sp || {}) (u.sp[p] || []).forEach((s) => { o[s.toLowerCase()] = s; }); });
      ALLSP = Object.keys(o).sort((a, b) => b.length - a.length).map((k) => o[k]);
      return ALLSP;
    };
    const specOf = (l) => {
      const a = allSp();
      for (let i = 0; i < a.length; i++) {
        const s = a[i].toLowerCase();
        if (s === 'general' || s.length < 4) continue;
        if (new RegExp(`(^|[^a-z])${s.replace(/[.*+?^${}()|[\]\\/&]/g, '\\$&')}([^a-z]|$)`).test(l)) return a[i];
      }
      return null;
    };
    const stateOf = (l) => {
      if (!ALLST) { const o = {}; U.forEach((u) => { o[u.s] = 1; }); ALLST = Object.keys(o); }
      for (let i = 0; i < ALLST.length; i++) if (l.indexOf(ALLST[i].toLowerCase()) > -1) return ALLST[i];
      return null;
    };
    const budOf = (l) => {
      let m = l.match(/(?:under|below|less than|within|up to|upto|max(?:imum)?|budget(?: of)?|around|about)\s*(?:rs\.?|\u20b9|inr)?\s*([\d.,]+)\s*(lakhs?|lacs?|k|thousand)?/);
      if (!m) {
        const m2 = l.match(/([\d.,]+)\s*(lakhs?|lacs?)\b/);
        if (m2) m = [m2[0], m2[1], m2[2]];
      }
      if (!m) return null;
      const n = parseFloat((m[1] || '').replace(/,/g, ''));
      if (Number.isNaN(n)) return null;
      const u = m[2] || '';
      if (/lakh|lac/.test(u)) return n * 1e5;
      if (/^k$|thousand/.test(u)) return n * 1e3;
      return n >= 1000 ? n : null;
    };
    const bandOf = (l) => {
      if (/fresher|no experience|just graduated|0\s*(?:-|to)\s*2|up to 2 year|less than 2 year/.test(l)) return 0;
      const m = l.match(/(\d+)\s*\+?\s*(?:years?|yrs?)/);
      if (!m) return null;
      const n = +m[1];
      return n <= 2 ? 0 : n <= 5 ? 1 : n <= 8 ? 2 : n <= 12 ? 3 : 4;
    };
    const inr = (n) => `\u20b9${Math.round(n).toLocaleString('en-IN')}`;
    const feeOf = (u, p) => {
      if (!u.fn) return null;
      if (p) return u.fn[p] == null ? null : u.fn[p];
      let m = null;
      for (const k in u.fn) if (m == null || u.fn[k] < m) m = u.fn[k];
      return m;
    };
    const nn = (u) => { const m = u.nirf && u.nirf.match(/\d+/); return m ? +m[0] : 9999; };
    const unisOf = (l, prog, specVal, stateVal) => {
      const words = l.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/);
      const res = [];
      const alt = [];
      for (const a in ALN) {
        if (words.indexOf(a) > -1) {
          let u = null;
          for (let i = 0; i < U.length; i++) if (U[i].n === ALN[a]) u = U[i];
          if (u && res.indexOf(u) < 0) res.push(u);
        }
      }
      const ex = {};
      if (stateVal) tkn(stateVal).forEach((w) => { ex[w] = 1; });
      if (specVal) tkn(specVal).forEach((w) => { ex[w] = 1; });
      PORD.forEach((p) => { ex[p.toLowerCase()] = 1; });
      const cnt = {};
      U.forEach((u) => tkn(u.n).forEach((w) => { cnt[w] = (cnt[w] || 0) + 1; }));
      tkn(l).forEach((w) => {
        if (QW[w] || ex[w] || !cnt[w] || cnt[w] > 3) return;
        const c = U.filter((u) => tkn(u.n).indexOf(w) > -1)
          .map((u) => {
            const t = tkn(u.n);
            return { u, f: 1 / t.length, d: u.fees || u.elig || u.naac ? 1 : 0 };
          })
          .sort((a, b) => b.d - a.d || b.f - a.f);
        if (c.length) {
          if (res.indexOf(c[0].u) < 0) res.push(c[0].u);
          c.slice(1).forEach((x) => {
            if (alt.indexOf(x.u.n) < 0 && res.indexOf(x.u) < 0) alt.push(x.u.n);
          });
        }
      });
      return { list: res.slice(0, 3), alt: alt.slice(0, 3) };
    };
    const applyF = (prog, specVal, stateVal) => {
      close();
      if ($('chips') && $('tiles')) {
        if (window.dcUniReset) window.dcUniReset();
        const b = document.querySelector(`#chips [data-c="${prog || 'All'}"]`);
        if (b) b.click();
        if (stateVal) { st = stateVal; autoSt = false; $('st').value = stateVal; }
        if (specVal && $('sps')) { $('sps').value = specVal; if ($('sps').value === specVal) spv = specVal; }
        shown = 12;
        draw();
        $('unis').scrollIntoView({ behavior: 'smooth' });
      } else {
        nav(`/universities${qs({ prog: prog || '', spec: specVal || '', state: stateVal || '' })}`);
      }
    };
    const openExp = (p, s, b) => {
      close();
      if ($('pxd') && $('pxr')) {
        const d = $('pxd');
        if (p && d) { d.value = p; if (d.onchange) d.onchange(); }
        const sp = $('pxs');
        if (s && sp) { sp.value = s; if (sp.onchange) sp.onchange(); }
        const c = document.querySelector(`#pxb [data-x="${b || 0}"]`);
        if (c) c.click();
        $('pl-roles').scrollIntoView({ behavior: 'smooth' });
      } else {
        nav(`/careers${qs({ d: p || '', s: s || '', x: b != null ? String(b) : '' })}#pl-roles`);
      }
    };
    const noteAlt = (r) => (r.alt.length ? `\n\n(I also found ${r.alt.join(', ')}. Type the full name if you meant one of those.)` : '');
    const retrieve = (l) => {
      const kw = tkn(l).filter((w) => w.length > 3 && !QW[w]);
      if (!kw.length) return [];
      return SITE_CORPUS.map((c) => {
        const tl = c.t.toLowerCase();
        let s = 0;
        kw.forEach((w) => { if (tl.indexOf(w) > -1) s++; });
        return { c, s };
      })
        .filter((x) => x.s >= (kw.length <= 2 ? 1 : 2))
        .sort((a, b) => b.s - a.s)
        .slice(0, 2);
    };
    const listLine = (u, p) => {
      const f = feeOf(u, p);
      let x = u.n + (u.n.indexOf(`(${u.s})`) > -1 ? '' : ` (${u.s})`);
      if (f != null) x += ` - ${inr(f)} total`;
      if (nn(u) < 9999) x += ` - NIRF ${u.nirf}`;
      return `\u2022 ${x}`;
    };

    function smart(raw) {
      const l = raw.toLowerCase().trim();
      if (/^(thanks|thank you|ok|okay|great|bye|cool)\b/.test(l)) {
        bot("You're welcome! Ask me about universities, fees, eligibility or careers, or connect with a counsellor.", [['Talk to a counsellor', counsellor]]);
        return true;
      }
      const prog = progOf(l);
      if (prog && l.replace(/[^a-z]/g, '') === prog.toLowerCase()) return false;
      const stateVal = stateOf(l);
      const specVal = specOf(stateVal ? l.replace(stateVal.toLowerCase(), '') : l);
      const budVal = budOf(l);
      const band = bandOf(l);
      const ur = unisOf(l, prog, specVal, stateVal);
      const us = ur.list;
      const T = (r) => r.test(l);
      if (!us.length && T(/how.*(earn|make money|income|revenue)|commission|who pays|is (it|this|your service) free|free of cost|do you charge|any charge|hidden (fee|charge)|service fee/)) {
        bot("Our service is free for you. You never pay more than the university's own fee. If you enrol through us in a university we have a formal agreement with, that university pays us a small commission, like a house broker paid by the landlord. Where we have no agreement we still guide you and earn nothing. Our lists and comparisons are the same whether or not we earn from a university. We share part of the commission with you as a DegreeChahiye scholarship, only for those universities. Ask a counsellor for details.", [
          ['Read how we earn', () => go('about-earn')],
          ['Talk to a counsellor', counsellor],
        ]);
        return true;
      }
      if (!us.length && T(/scholarship|quiz/)) {
        bot('Take our 10-question quiz in the CAT pattern. Score 5 out of 10 (50%) to unlock a \u20b92,000 DegreeChahiye scholarship, or 8 out of 10 (80%) to unlock \u20b95,000, when you take admission through degreechahiye.com. The DegreeChahiye scholarship is available only on selected universities. You fill in a short enquiry form first, and each attempt uses one of 10 different question sets.', [
          ['Start the DegreeChahiye scholarship quiz', () => { close(); if (window.dcQuiz) window.dcQuiz(); }],
          ['Talk to a counsellor', counsellor],
        ]);
        return true;
      }
      const isCmp = T(/compare|versus|\bvs\b|difference between|which is better|better than/);
      const isFee = T(/\bfees?\b|cost|price|how much|expens|afford|cheap|tuition|budget|lakh|\u20b9|\brs\b|\binr\b/);
      const isEl = T(/eligib|qualif|criteria|who can|can i (apply|join|do|take)|marks|percentage|requirement|dropout|drop out/);
      const isRank = T(/nirf|rank|top|best|highest|leading/);
      const isNaac = T(/naac|accredit|\bgrade\b/);
      const isSpec = T(/speciali[sz]|branches|electives|tracks|streams/);
      const isProgs = T(/(what|which).*(programmes?|courses?|degrees?).*(offer|available|have|provide)|programmes? offered|courses? offered/);
      const isRole = T(/\bjobs?\b|roles?|career|profile|salary|package|placement|work as|after (doing|completing|my)/);
      const isList = T(/which universit|universities|list|show me|find|options|where can i|offer|offering|available/);
      const isWhat = T(/what is|what's|meaning|full form|stand for/);

      if (isWhat && T(/naac|nirf|deb|ugc|aicte/)) {
        const d = T(/naac/)
          ? 'NAAC (National Assessment and Accreditation Council) grades institutions, for example A++, A+ and A. Check a grade and its validity date at naac.gov.in.'
          : T(/nirf/)
            ? 'NIRF (National Institutional Ranking Framework) ranks institutions by category, such as University and Management. It ranks the whole institution, not its online programme. See nirfindia.org.'
            : T(/deb|ugc/)
              ? "UGC-DEB is the UGC's Distance Education Bureau. It approves universities and programmes for open, distance and online learning, per programme and per session. Check deb.ugc.ac.in before you pay."
              : 'AICTE is the council that approves technical and management programmes. For online MBA or MCA, ask whether the programme also has AICTE approval.';
        bot(d, [['Talk to a counsellor', counsellor]]);
        return true;
      }
      if (T(/(is|are).*(online|distance).*(degree|mba|mca).*(valid|recogni|accepted|genuine|worth)|valid for jobs|\bugc\b.*(valid|approv|equivalent)|equivalent/) && !us.length) {
        bot("Online degrees from universities on the UGC-DEB approved list are treated as equivalent to conventional degrees, as universities cite from a UGC public notice dated 2 September 2022. Approval is per programme and per session, so check deb.ugc.ac.in. For government jobs or exams, also read the recruiting body's rules.", [
          ['Open the choosing checklist', () => go('guide')],
          ['Talk to a counsellor', counsellor],
        ]);
        return true;
      }
      if (T(/(does|do|will).*(rank|ranking|nirf).*(matter|help|impact|affect|important)|rank.*matter|importance of rank/)) {
        bot('A little, in some situations. Ranking helps most when you change employers or industries, or want access to hiring partners and alumni. It matters less for internal promotions and skills-based tech hiring. NIRF ranks the whole university, not its online programme, and approvals, accreditation and your specialisation come first.', [
          ['Read more in Placements', () => go('pl-rank')],
          ['Talk to a counsellor', counsellor],
        ]);
        return true;
      }
      if (isCmp && us.length >= 2) {
        let p0 = prog;
        if (!p0) {
          for (let i = 0; i < PORD.length; i++) {
            if (us[0].p.indexOf(PORD[i]) > -1 && us[1].p.indexOf(PORD[i]) > -1) {
              p0 = PORD[i];
              break;
            }
          }
        }
        const txt = us
          .slice(0, 2)
          .map((u) => {
            const f = u.fees && p0 && u.fees[p0];
            const e = u.elig && p0 && u.elig[p0];
            return `${u.n}\n\u2022 NIRF: ${u.nirf || 'not listed'}\n\u2022 NAAC: ${u.naac || 'not verified yet'}\n\u2022 ${p0 || 'Fee'} fee: ${f || 'not verified yet'}\n\u2022 Eligibility: ${e || 'not verified yet'}\n\u2022 ${p0 ? `Specialisations: ${((u.sp && u.sp[p0]) || []).slice(0, 5).join(', ') || 'not listed'}` : `Programmes: ${u.p.join(', ')}`}`;
          })
          .join('\n\n');
        bot(`${txt}\n\nOpen the compare tool for the full side-by-side view.`, [
          ['Open compare tool', () => {
            close();
            if (quick && $('s0')) {
              quick(p0 || 'MBA', us[0].n, us[1].n);
              $('compare').scrollIntoView({ behavior: 'smooth' });
            } else {
              nav(`/compare${qs({ p: p0 || 'MBA', u: us[0].n, u2: us[1].n })}`);
            }
          }],
          ['Talk to a counsellor', counsellor],
        ]);
        return true;
      }
      if (isRole && (prog || specVal) && window.DCP) {
        const D = window.DCP;
        const t = D.C2[catOf(prog || 'MBA', specVal || '')] || 'gm';
        const b = band == null ? 0 : band;
        bot(`Typical roles for ${prog || ''}${specVal ? ` (${specVal})` : ''} at ${BL5[b]} (${D.TN[t]}):\n${D.TK[t][b].map((r) => `\u2022 ${r}`).join('\n')}\n\n${D.ST[b]}\n\nThese are typical roles, not promises. Pay varies a lot by employer and city, and we only show salary figures that come with a source.`, [
          ['Open the Career Explorer', () => openExp(prog, specVal, b)],
          ['Does ranking matter?', () => smart('does ranking matter')],
          ['Talk to a counsellor', counsellor],
        ]);
        return true;
      }
      if (isRole && T(/placement|salary|package/)) {
        bot('Placement support usually means a career cell, job portals, resume and interview help. It is not a guaranteed job. Pay varies a lot by employer and city, and average salary hikes in India were about 9% in 2024. We show only salary figures that come with a source.', [
          ['See placement reality', () => go('placements')],
          ['Try the Career Explorer', () => go('pl-roles')],
          ['Talk to a counsellor', counsellor],
        ]);
        return true;
      }
      if (us.length) {
        const u = us[0];
        const multi = us.slice(0, 3);
        if (isFee || (!isEl && !isNaac && !isRank && !isSpec && !isProgs && !isList && prog)) {
          bot(
            `${multi
              .map((x) => {
                const lines = [];
                if (prog) {
                  const f = x.fees && x.fees[prog];
                  lines.push(f ? `${prog}: ${f}` : `I don't have a verified ${prog} fee for this university yet.`);
                } else {
                  for (const p in x.fees || {}) lines.push(`${p}: ${x.fees[p]}`);
                }
                if (!lines.length) lines.push("I don't have verified fees for this university yet.");
                return `${x.n}\n${lines.slice(0, 6).map((z) => `\u2022 ${z}`).join('\n')}`;
              })
              .join('\n\n')}\n\nFees are list prices from the university's own pages. Confirm the latest figure and any extra charges with a counsellor.${noteAlt(ur)}`,
            [['Compare universities', () => go('compare')], ['Talk to a counsellor', counsellor]]
          );
          return true;
        }
        if (isEl) {
          bot(
            `${multi
              .map((x) => {
                const e = prog ? x.elig && x.elig[prog] : null;
                const lines = [];
                if (prog) lines.push(e ? `${prog}: ${e}` : `I don't have verified ${prog} eligibility for this university yet.`);
                else for (const p in x.elig || {}) lines.push(`${p}: ${x.elig[p]}`);
                if (!lines.length) lines.push("I don't have verified eligibility for this university yet.");
                return `${x.n}\n${lines.slice(0, 6).map((z) => `\u2022 ${z}`).join('\n')}`;
              })
              .join('\n\n')}\n\nTypically bachelor's programmes ask for 10+2 and master's programmes for a bachelor's degree, with minimum marks that vary. Please confirm with the university.${noteAlt(ur)}`,
            [['Talk to a counsellor', counsellor]]
          );
          return true;
        }
        if (isNaac || isRank) {
          bot(
            multi.map((x) => `${x.n}\n\u2022 NIRF 2025 (University): ${x.nirf || 'not in the top 200'}\n\u2022 NIRF 2025 (Overall): ${x.nirfo || 'not in the top 200'}\n\u2022 NAAC: ${x.naac || 'not verified yet (check naac.gov.in)'}`).join('\n\n') + noteAlt(ur),
            [['Does ranking matter?', () => smart('does ranking matter')], ['Talk to a counsellor', counsellor]]
          );
          return true;
        }
        if (isSpec || specVal) {
          bot(
            `${multi
              .map((x) => {
                const ps = prog ? [prog] : x.p;
                const lines = [];
                ps.forEach((p) => {
                  const s = (x.sp && x.sp[p]) || [];
                  if (s.length) lines.push(`${p}: ${s.join(', ')}`);
                });
                if (!lines.length) lines.push("I don't have specialisation details for this university yet.");
                return `${x.n}\n${lines.slice(0, 6).map((z) => `\u2022 ${z}`).join('\n')}`;
              })
              .join('\n\n')}\n\nSpecialisation lists come from approved programme names and university pages, and a university may offer more electives.${noteAlt(ur)}`,
            [['Talk to a counsellor', counsellor]]
          );
          return true;
        }
        bot(
          `${u.n} (${u.s}, ${u.t} university)\n\u2022 Approved online programmes on our lists: ${u.p.join(', ')}\n\u2022 NIRF 2025: ${u.nirf || 'not listed'}\n\u2022 NAAC: ${u.naac || 'not verified yet'}\n\nAsk me about its fees, eligibility or specialisations.${noteAlt(ur)}`,
          [
            ['Fees', () => smart(`fees of ${u.n}${prog ? ` ${prog}` : ''}`)],
            ['Eligibility', () => smart(`eligibility of ${u.n}${prog ? ` ${prog}` : ''}`)],
            ['Compare universities', () => go('compare')],
          ]
        );
        return true;
      }
      if (isEl && !us.length) {
        const ex = U.filter((x) => prog && x.elig && x.elig[prog]).slice(0, 3);
        const gen = prog
          ? /^B/.test(prog)
            ? `Bachelor's programmes such as ${prog} typically ask for 10+2 (any stream or a specific stream) with minimum marks.`
            : `Master's programmes such as ${prog} typically ask for a bachelor's degree with minimum marks, and some need a particular subject, for example mathematics for MCA and MSc.`
          : "Bachelor's programmes typically ask for 10+2, and master's programmes for a bachelor's degree, with minimum marks that vary. Some need specific subjects, work experience or a bridge course.";
        bot(`${gen}${ex.length ? `\n\nExamples from our data:\n${ex.map((x) => `\u2022 ${x.n}: ${x.elig[prog]}`).join('\n')}` : ''}\n\nAsk me about a particular university for its exact rule, and confirm with the university before you apply.`, [['Talk to a counsellor', counsellor]]);
        return true;
      }
      if (isSpec && prog && !us.length) {
        const sl = SPL(prog).filter((x) => x[0] !== 'General').slice(0, 12);
        bot(`Common ${prog} specialisations on our lists, with the number of universities listing each:\n${sl.map((x) => `\u2022 ${x[0]} (${x[1]})`).join('\n')}\n\nPick a specialisation in the university list to see who offers it.`, [
          [`Browse ${prog} universities`, () => applyF(prog, null, null)],
          ['Talk to a counsellor', counsellor],
        ]);
        return true;
      }
      if (prog || specVal || stateVal || budVal != null) {
        const P_ = prog;
        const base = U.filter(
          (x) =>
            (!P_ || x.p.indexOf(P_) > -1) &&
            (!stateVal || x.s === stateVal) &&
            (!specVal || (P_ ? x.sp && x.sp[P_] && x.sp[P_].indexOf(specVal) > -1 : Object.keys(x.sp || {}).some((p) => x.sp[p].indexOf(specVal) > -1)))
        ).sort((a, b) => nn(a) - nn(b) || a.n.localeCompare(b.n));
        if (!base.length) {
          bot("I couldn't find a university on our lists that matches that. Try another programme, specialisation or state.", [['Browse all universities', () => go('unis')]]);
          return true;
        }
        const known = base.filter((x) => feeOf(x, P_) != null);
        const unk = base.length - known.length;
        if (isFee || budVal != null) {
          const pool = (budVal != null ? known.filter((x) => feeOf(x, P_) <= budVal) : known).slice().sort((a, b) => feeOf(a, P_) - feeOf(b, P_));
          if (!pool.length) {
            bot(`None of the universities with a verified fee${P_ ? ` for ${P_}` : ''}${budVal != null ? ` is within ${inr(budVal)}` : ''} yet. ${unk} more offer it but have no verified fee, so a counsellor can check them for you.`, [
              ['Talk to a counsellor', counsellor],
              ['Browse all universities', () => applyF(P_, specVal, stateVal)],
            ]);
            return true;
          }
          const title = `${P_ || 'Online degrees'}${specVal ? ` (${specVal})` : ''}${stateVal ? ` in ${stateVal}` : ''}${budVal != null ? ` up to ${inr(budVal)}` : ''}${T(/cheap|lowest|affordable/) ? ', cheapest first' : ', lowest fee first'}`;
          bot(`${title}:\n${pool.slice(0, 6).map((x) => listLine(x, P_)).join('\n')}${pool.length > 6 ? `\n+${pool.length - 6} more with verified fees.` : ''}${unk ? `\n\n${unk} more offer this but have no verified fee yet.` : ''}\n\nFees are list prices; confirm the latest figure with the university.`, [
            ['Show these in the list', () => applyF(P_, specVal, stateVal)],
            ['Compare universities', () => go('compare')],
            ['Talk to a counsellor', counsellor],
          ]);
          return true;
        }
        const lst = base.slice(0, 6);
        const title = `${P_ || 'Online degrees'}${specVal ? ` (${specVal})` : ''}${stateVal ? ` in ${stateVal}` : ''}`;
        bot(`${base.length}${base.length === 1 ? ' university' : ' universities'} on our lists match ${title}. The top ones by NIRF rank:\n${lst.map((x) => listLine(x, P_)).join('\n')}${base.length > 6 ? `\n+${base.length - 6} more.` : ''}`, [
          ['Show these in the list', () => applyF(P_, specVal, stateVal)],
          ['Compare universities', () => go('compare')],
          ['Talk to a counsellor', counsellor],
        ]);
        return true;
      }
      const r = retrieve(l);
      if (r.length) {
        bot(`Here is what our site says:\n${r.map((x) => `\u2022 ${x.c.t.replace(/\s+/g, ' ').trim()}`).join('\n')}`, [
          ['Read more', () => {
            const c = r[0].c;
            if (c.g != null && $('guide')) {
              const ds = document.querySelectorAll('#guide details.gc');
              const d = ds[c.g];
              if (d) { d.open = true; close(); d.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
            } else {
              close();
              nav(c.route || '/about');
            }
          }],
          ['Talk to a counsellor', counsellor],
        ]);
        return true;
      }
      return false;
    }

    function route(t) {
      const l = t.toLowerCase();
      if (/start over|restart|reset/.test(l)) return restart();
      if (/counsel|call me|talk|human|agent|contact|whatsapp|phone/.test(l)) return counsellor();
      if (smart(t)) return;
      const m = PROGS.filter((p) => new RegExp(`\\b${p}\\b`, 'i').test(t))[0];
      if (m) return pick(m);
      if (/fee|cost|price|how much|afford/.test(l)) {
        if (S.p) return results('');
        return bot('Fees depend on the university, programme and specialisation. Which programme are you considering?', PROGS.map((p) => [p, () => pick(p)]));
      }
      if (/nirf|rank/.test(l)) return bot('Universities on this site are ordered by NIRF 2025 rank (University category) where we have it. NIRF ranks the whole university, not its online programmes.');
      if (/naac|accredit/.test(l)) return bot('NAAC grades are shown in the compare tool where we have verified them. A counsellor can confirm the latest grade for any university.', [['Compare universities', compare], ['Talk to a counsellor', counsellor]]);
      if (/ugc|approved|valid|recogni|deb/.test(l)) return bot('All universities here are on the UGC-DEB 2026-27 online lists. Approval is per programme and per session, so always verify at deb.ugc.ac.in before enrolling.');
      if (/emi|loan|scholar|discount/.test(l)) return bot('Many universities offer EMI and scholarships, but terms differ by programme. A counsellor can confirm what applies to you.', [['Talk to a counsellor', counsellor]]);
      if (/^(hi|hello|hey|namaste)\b/.test(l)) return start();
      bot('I can help with programmes, specialisations, universities and rankings. For detailed information, connect with a counsellor.', [['Pick a programme', restart], ['Talk to a counsellor', counsellor]]);
    }
    const send = () => { const t = inp.value.trim(); if (!t) return; inp.value = ''; add(t, 'u'); route(t); };
    const open = () => { $('cb').hidden = false; $('cbt').setAttribute('aria-expanded', 'true'); if (!started) { started = true; start(); } inp.focus(); };
    $('cbt').onclick = () => ($('cb').hidden ? open() : close());
    $('cbx').onclick = close;
    $('cbc').onclick = () => { if (!started) started = true; counsellor(); };
    $('cbs').onclick = send;
    inp.onkeydown = (e) => { if (e.key === 'Enter') send(); };
    docAdd('keydown', (e) => { if (e.key === 'Escape' && !$('cb').hidden) close(); });
  })();

  /* ===== Chat Nudge ===== */
  (() => {
    const n = $('cbn');
    if (!n || !$('cb') || !$('pq')) return;
    let done = false;
    const gs = () => { try { return sessionStorage.getItem('dc_nudge'); } catch { return null; } };
    const ss = () => { try { sessionStorage.setItem('dc_nudge', '1'); } catch {} };
    const hide = () => { n.hidden = true; done = true; ss(); };
    setTimeout(() => { if (done || gs() || !$('cb').hidden || !$('pq').hidden) return; n.hidden = false; }, 10000);
    if ($('cbnx')) $('cbnx').onclick = hide;
    if ($('cbt')) elAdd($('cbt'), 'click', hide);
    if ($('cbnb')) {
      $('cbnb').onclick = () => {
        hide();
        if ($('cb').hidden) $('cbt').click();
        setTimeout(() => { $('cbi').value = 'MBA under 2 lakh'; $('cbs').click(); }, 350);
      };
    }
  })();

  /* ===== Enquiry Popup (#pq) ===== */
  (() => {
    const m = $('pq');
    if (!m) return;
    let done = false;
    let off = false;
    let timer = null;
    let last = null;
    let ctx = null;
    const T0 = 'Not sure which degree or university to pick?';
    const S0 = 'Tell us a little about you. A counsellor will share fees, eligibility and an honest shortlist, with no pressure.';
    const g = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
    const sv = (k, val) => { try { localStorage.setItem(k, val); } catch {} };
    const fresh = (k) => { const v = g(k); if (!v) return false; const t = +v; if (Number.isNaN(t)) return true; return Date.now() - t < 604800000; };
    done = fresh('dc_pq_done');
    off = fresh('dc_pq_off');

    const leadVisible = () => ['lead', 'tools'].some((id) => { const e = $(id); if (!e) return false; const r = e.getBoundingClientRect(); return r.top < window.innerHeight * 0.9 && r.bottom > window.innerHeight * 0.1; });
    const busy = () => { const a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA)$/.test(a.tagName) || a.readOnly || m.contains(a)) return false; const r = a.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; };
    const schedule = () => { clearTimeout(timer); if (done || off) return; timer = setTimeout(tryShow, 60000); };
    const tryShow = () => { if (done || off) return; if (document.hidden || !m.hidden || !$('cb').hidden || !$('qz').hidden || busy() || leadVisible()) { schedule(); return; } openP(); };

    const fillPqSp = () => {
      const gEl = $('pqg');
      let sp = $('pqsp');
      if (!sp) {
        const lbl = document.createElement('label');
        lbl.setAttribute('for', 'pqsp');
        lbl.textContent = 'Specialisations';
        sp = document.createElement('select');
        sp.id = 'pqsp';
        gEl.parentNode.insertBefore(lbl, gEl.nextSibling);
        gEl.parentNode.insertBefore(sp, lbl.nextSibling);
      }
      const pr = gEl.value;
      const u = ctx && ctx.uni ? U.filter((x) => x.n === ctx.uni)[0] : null;
      if (!pr) {
        const def = document.createElement('option');
        def.value = '';
        def.textContent = 'Select programme first';
        sp.replaceChildren(def);
        return;
      }
      const list = (u ? (u.sp && u.sp[pr]) || [] : SPL(pr).map((x) => x[0])).slice().sort((a, b) => a.localeCompare(b));
      const mk = (val, text) => {
        const o = document.createElement('option');
        o.value = val;
        o.textContent = text;
        return o;
      };
      sp.replaceChildren(
        mk('', 'Select specialisation'),
        ...(list.length ? list.map((s) => mk(s, s)) : [mk('General', 'General')])
      );
    };
    elAdd($('pqg'), 'change', fillPqSp);

    function openP(c, mt) {
      ctx = c || null;
      last = document.activeElement;
      $('pqgo').textContent = ctx && ctx.src ? 'Go to university website' : 'Request a call';
      if (!ctx && mt) { $('pqt').textContent = mt.t; $('pqsub').textContent = mt.s; }
      else if (ctx && ctx.src) {
        $('pqt').textContent = `See the source page: ${ctx.uni}`;
        $('pqsub').textContent = `${govByName(ctx.uni) ? `${GOVMSG} ` : ''}Share your details and we will take you to this university's own website. Our expert counsellor can also confirm the fee, the eligibility and the latest intake dates, so you are not relying on a web page alone.`;
        if (ctx.prog) $('pqg').value = ctx.prog;
      } else if (ctx) {
        $('pqt').textContent = (govByName(ctx.uni) ? 'Enquire about: ' : 'Get fees & details: ') + ctx.uni;
        $('pqsub').textContent = govByName(ctx.uni) ? `${GOVMSG} Right after this, we will open the comparison for this university so you can see what is on the website.` : 'Share your details and our expert counsellor will send you the fees and details. Right after this, we will open the comparison for this university so you can see everything available.';
        if (ctx.prog) $('pqg').value = ctx.prog;
      } else {
        $('pqt').textContent = T0;
        $('pqsub').textContent = S0;
      }
      fillPqSp();
      $('pqf').hidden = false;
      $('pqd').hidden = true;
      m.hidden = false;
      document.body.style.overflow = 'hidden';
      if (popupCaptcha) popupCaptcha.remove();
      popupCaptcha = mountTurnstile($('cf-ts-popup'));
      setTimeout(() => $('pqn').focus(), 30);
    }
    const closeP = () => {
      m.hidden = true;
      document.body.style.overflow = '';
      if (popupCaptcha) { popupCaptcha.remove(); popupCaptcha = null; }
      ctx = null;
      try { if (last && last.focus) last.focus(); } catch {}
      schedule();
    };
    const submit = async () => {
      const n = $('pqn').value.trim();
      const p = $('pqp').value.trim();
      const e = $('pqe').value.trim();
      const q = $('pqq').value;
      const pr = $('pqg').value;
      const msg = $('pqm');
      if (!n) { msg.textContent = 'Please enter your name.'; return; }
      if (p.replace(/\D/g, '').length < 10) { msg.textContent = 'Enter a 10-digit phone number.'; return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { msg.textContent = 'Enter a valid email ID.'; return; }
      if (!q) { msg.textContent = 'Select your highest educational qualification.'; return; }
      if (!pr) { msg.textContent = 'Select a programme.'; return; }
      if (!$('pqc2').checked) { msg.textContent = 'Please tick the box to agree to be contacted.'; return; }
      const capStatus = popupCaptcha ? popupCaptcha.getStatus() : { token: '', expired: false, errored: false, ready: false };
      if (isSupabaseConfigured && !capStatus.ready) {
        msg.textContent = capStatus.expired
          ? 'Verification expired. Please complete the check again.'
          : capStatus.errored
            ? 'Verification failed. Please retry the check.'
            : popupCaptcha?.configured
              ? 'Please complete the bot verification check.'
              : 'Bot verification is not configured on this environment.';
        return;
      }
      const psp = $('pqsp') ? $('pqsp').value : '';
      const hpVal = $('cf-hp-popup') ? $('cf-hp-popup').value : '';
      const goBtn = $('pqgo');
      goBtn.disabled = true;
      msg.textContent = 'Submitting...';
      try {
        if (window.dcSend) {
          await window.dcSend({ source: ctx && ctx.src ? 'source-link' : 'popup', name: n, phone: p, email: e, qualification: q, programme: pr, specialisation: psp, university: (ctx && ctx.uni) || '', consent: true, consent_text: $('pqc2').parentElement.textContent.trim(), captchaToken: capStatus.token, website: hpVal });
        }
        popupCaptcha?.reset();
      } catch (err) {
        popupCaptcha?.reset();
        msg.textContent = err?.message || 'Unable to submit right now. Please try again.';
        goBtn.disabled = false;
        return;
      } finally {
        goBtn.disabled = false;
      }
      msg.textContent = '';
      done = true;
      sv('dc_pq_done', String(Date.now()));
      clearTimeout(timer);
      const wa = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hi, I'm ${n} (${p}, ${e}). Highest qualification: ${q}. I want counselling for ${pr}${psp ? ` (${psp})` : ''}${ctx && ctx.src ? ` online. I opened the source page for ${ctx.uni}.` : ' online.'}`)}`;
      if (ctx && ctx.src) window.open(ctx.src, '_blank');
      window.open(wa, '_blank');
      $('pqf').hidden = true;
      $('pqd').hidden = false;
      const sa = $('pqsrc');
      const wb = $('pqwa');
      const dp = $('pqdp');
      if (ctx && ctx.src) {
        sa.href = ctx.src;
        sa.hidden = false;
        wb.href = wa;
        wb.hidden = false;
        dp.textContent = "Thank you. The university's page and WhatsApp should now be opening in new tabs. If a tab was blocked by your browser, use the buttons below.";
      } else {
        sa.hidden = true;
        wb.hidden = true;
        dp.textContent = 'We are opening WhatsApp with your details. A counsellor will get back to you soon.';
      }
      if (ctx && !ctx.src) setTimeout(closeP, 1500);
    };

    $('pqgo').onclick = submit;
    $('pqx').onclick = closeP;
    $('pqno').onclick = closeP;
    $('pqok').onclick = closeP;
    $('pqoff').onclick = () => { off = true; sv('dc_pq_off', String(Date.now())); clearTimeout(timer); closeP(); };
    elAdd(m, 'mousedown', (e) => { if (e.target === m) closeP(); });
    docAdd('keydown', (e) => {
      if (m.hidden) return;
      if (e.key === 'Escape') { closeP(); return; }
      if (e.key === 'Tab') {
        const f = [].filter.call($('pqc').querySelectorAll('button,input,select'), (x) => x.offsetParent !== null && !x.disabled);
        if (!f.length) return;
        const a = f[0];
        const z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    });
    schedule();

    const DEP = [
      { k: 'dc_d1', el: () => document.querySelector('.tlq') || $('tools'), t: 'Curious about the DegreeChahiye scholarship?', s: 'Tell us a little about you and a counsellor will explain how the scholarship works and which universities it applies to.' },
      { k: 'dc_d2', el: () => $('placements'), t: 'Want help choosing the right career path?', s: 'Tell us about you and a counsellor will help you pick a degree and university that fit the career you want.' },
    ];
    const ssg = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } };
    const sss = (k) => { try { sessionStorage.setItem(k, '1'); } catch {} };
    const leadOnly = () => { const e = $('lead'); if (!e) return false; const r = e.getBoundingClientRect(); return r.top < window.innerHeight * 0.9 && r.bottom > window.innerHeight * 0.1; };
    const crossed = (d) => { const e = d.el(); return !!e && e.offsetParent !== null && e.getBoundingClientRect().bottom < 80; };
    let dt = null;
    const depthCheck = () => {
      if (done || off) return;
      let hit = null;
      DEP.forEach((d) => { if (!ssg(d.k) && crossed(d)) hit = d; });
      if (!hit) return;
      if (document.hidden || !m.hidden || !$('cb').hidden || !$('qz').hidden || busy() || leadOnly()) return;
      DEP.forEach((d) => { if (crossed(d)) sss(d.k); });
      clearTimeout(timer);
      openP(null, { t: hit.t, s: hit.s });
    };
    winAdd('scroll', () => { clearTimeout(dt); dt = setTimeout(depthCheck, 1200); }, { passive: true });
    window.dcLeadDone = () => done;
    window.dcEnquire = (c) => { if (!m.hidden) return; clearTimeout(timer); openP(c); };
  })();

  /* ===== Scholarship Quiz (#qz) ===== */
  (() => {
    const NQ = 10;
    const P50 = 5;
    const P80 = 8;
    const SECS = 900;
    const SECN = { VARC: 'Verbal Ability & Reading', DILR: 'Data Interpretation & Logical Reasoning', QA: 'Quantitative Aptitude' };
    const m = $('qz');
    const body = $('qzb');
    const tmEl = $('qztm');
    const meta = $('qzm');
    if (!m || !body) return;

    let stObj = null;
    let last = null;
    let timer = null;
    let leadOK = false;
    let lead = null;
    const g = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
    const sv = (k, val) => { try { localStorage.setItem(k, JSON.stringify(val)); } catch {} };
    const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36).toUpperCase(); };
    const stopT = () => { if (timer) { clearInterval(timer); timer = null; } };
    const amt = (s) => (s >= P80 ? 5000 : s >= P50 ? 2000 : 0);

    const enquiry = () => {
      meta.textContent = '';
      tmEl.textContent = '';
      body.innerHTML = '<h3>Enter your details to start the quiz</h3><p>Fill in this short enquiry form to start the DegreeChahiye scholarship quiz.</p><div class="qzst"><span>10 questions</span><span>15 minutes</span><span>50% = \u20b92,000</span><span>80% = \u20b95,000</span></div><p class="qzfine" style="margin:0 0 8px"><b>DegreeChahiye scholarship terms:</b> available only on selected universities, only if admission is taken through degreechahiye.com, one per student. Our counsellor will confirm which universities qualify.</p><div class="qzf"><label for="qzn2">Name *</label><input id="qzn2" autocomplete="name"><label for="qzp2">Phone *</label><input id="qzp2" type="tel" inputmode="numeric" autocomplete="tel"><label for="qze2">Email ID *</label><input id="qze2" type="email" autocomplete="email" placeholder="you@example.com"><label for="qzq2">Highest educational qualification *</label><select id="qzq2"><option value="">Select qualification</option><option>10th pass</option><option>12th pass</option><option>Diploma</option><option>Graduate (Bachelor&#39;s)</option><option>Post-graduate (Master&#39;s)</option><option>Doctorate</option></select><label for="qzg2">Programme you are interested in *</label><select id="qzg2"><option value="">Select programme</option><option>MBA</option><option>MCA</option><option>MSc</option><option>BBA</option><option>BCA</option><option>BCom</option><option>MCom</option><option>MA</option><option>BA</option><option>BSc</option></select><div style="position:absolute;left:-9999px" aria-hidden="true"><label for="cf-hp-quiz">Website</label><input id="cf-hp-quiz" name="website" type="text" tabindex="-1" autocomplete="off"></div><div id="cf-ts-quiz"></div><label class="pqk" style="margin-top:12px"><input type="checkbox" id="qzc2"> I agree to be contacted by a counsellor about my admission and the DegreeChahiye scholarship, and I accept its terms.</label><p class="pqm" id="qzem" role="alert" style="color:#e03e3e;font-weight:700;min-height:20px;margin:8px 0 0"></p></div><div class="qzn"><button type="button" class="btn o" id="qzcl">Not now</button><button type="button" class="btn big" id="qzlg">Submit and start the quiz</button></div>';
      if (quizCaptcha) quizCaptcha.remove();
      quizCaptcha = mountTurnstile($('cf-ts-quiz'));
    };
    const intro = () => {
      meta.textContent = '';
      tmEl.textContent = '';
      body.innerHTML = '<h3>Win a DegreeChahiye scholarship of up to \u20b95,000</h3><p>Score <b>50% or more</b> (5 of 10 correct) to unlock a <b>\u20b92,000 DegreeChahiye scholarship</b>, or <b>80% or more</b> (8 of 10) to unlock a <b>\u20b95,000 DegreeChahiye scholarship</b>, when you take admission through degreechahiye.com on a selected university.</p><div class="qzst"><span>10 questions</span><span>15 minutes</span><span>10 different sets</span><span>No negative marking</span></div><ul><li>Each attempt gives you one of 10 sets: 3 Verbal Ability, 3 Data Interpretation &amp; Logical Reasoning and 4 Quantitative Aptitude questions.</li><li>You can move between questions and change answers before you submit. You can submit or close the quiz at any time.</li><li>You see your score, the correct answers and short explanations at the end.</li></ul><div class="qzterms"><b>Terms &amp; conditions</b><ul><li>The DegreeChahiye scholarship is available <b>only on selected universities</b>. The universities and programmes currently eligible are shown with your quiz result. Our counsellor will confirm them before you pay any fee.</li><li>It applies only if admission is taken through degreechahiye.com.</li><li>\u20b92,000 for a score of 50% or more, \u20b95,000 for 80% or more. One scholarship per student.</li><li>Our counsellor confirms your eligibility and how the amount is applied.</li></ul></div><p class="qzfine">The questions are original practice questions in the style of the CAT sections; they are not taken from any actual CAT paper.</p><div class="qzn"><button type="button" class="btn o" id="qzcl">Not now</button><button type="button" class="btn big" id="qzs">Start the quiz</button></div>';
    };
    const openQ = () => {
      last = document.activeElement;
      m.hidden = false;
      document.body.style.overflow = 'hidden';
      if (leadOK) intro();
      else enquiry();
    };
    const closeQ = () => {
      stopT();
      stObj = null;
      m.hidden = true;
      document.body.style.overflow = '';
      meta.textContent = '';
      tmEl.textContent = '';
      try { if (last && last.focus) last.focus(); } catch {}
    };
    const answered = () => {
      let c = 0;
      for (let i = 0; i < NQ; i++) if (stObj.ans[i] >= 0) c++;
      return c;
    };
    const qview = () => {
      const n = stObj.cur;
      const q = stObj.qs[n];
      let pal = '';
      for (let i = 0; i < NQ; i++) pal += `<button type="button" class="qzpc${stObj.ans[i] >= 0 ? ' done' : ''}${i === n ? ' cur' : ''}" data-p="${i}" aria-label="Question ${i + 1}">${i + 1}</button>`;
      const tb = q.tb ? `<div class="qztb"><table><thead><tr>${q.tb.h.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${q.tb.r.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
      const opts = q.o.map((o, k) => `<button type="button" class="qzop${stObj.ans[n] === k ? ' on' : ''}" data-o="${k}" aria-pressed="${stObj.ans[n] === k}"><span class="qzl">${'ABCD'.charAt(k)}</span><span>${esc(o)}</span></button>`).join('');
      body.innerHTML = `<div class="qzpl">${pal}</div><div class="qzs">${SECN[q.s]} \u00b7 Question ${n + 1} of ${NQ} \u00b7 Answered ${answered()}</div><p class="qzqt">${esc(q.q)}</p>${tb}<div class="qzo">${opts}</div><div class="qzn"><button type="button" class="btn o" id="qzpv"${n === 0 ? ' disabled' : ''}>&larr; Previous</button>${n < NQ - 1 ? '<button type="button" class="btn" id="qznx">Next &rarr;</button>' : '<button type="button" class="btn big" id="qzsb">Submit quiz</button>'}</div><p class="qzfine" style="margin-top:12px"><button type="button" id="qzsb2" style="background:none;border:0;color:var(--teal);font-weight:800;cursor:pointer;padding:0">Submit now</button></p>`;
    };
    const result = (sec, auto) => {
      const score = stObj.score;
      const pct = Math.round((score / NQ) * 100);
      const a = amt(score);
      const ok = a > 0;
      const rupee = `\u20b9${a === 5000 ? '5,000' : '2,000'}`;
      tmEl.textContent = '';
      const rows = ['VARC', 'DILR', 'QA'].map((k) => `<tr><td>${SECN[k]}</td><td>${sec[k][0]} / ${sec[k][1]}</td></tr>`).join('');
      const rev = stObj.qs
        .map((q, i) => {
          const ua = stObj.ans[i];
          const good = ua === q.a;
          return `<details class="qzrv"><summary>Q${i + 1} \u00b7 ${q.s} \u00b7 ${good ? '\u2713 Correct' : ua < 0 ? '\u2013 Not answered' : '\u2717 Incorrect'}</summary><p>${esc(q.q)}</p><p>Your answer: <span class="${good ? 'good' : 'bad'}">${ua < 0 ? 'none' : esc(q.o[ua])}</span></p><p>Correct answer: <span class="good">${esc(q.o[q.a])}</span></p><p>${esc(q.e)}</p></details>`;
        })
        .join('');
      const top = ok
        ? `<div class="qzr ok"><div class="qzbig">${score} / ${NQ} (${pct}%)</div><b>Congratulations! You have unlocked the ${rupee} DegreeChahiye scholarship.</b><p>It applies when you take admission through degreechahiye.com at an eligible university.</p>${window.scholList()}<p>Tap the button below and our counsellor will confirm your DegreeChahiye scholarship, the programme and the amount before you pay any fee.</p>${a === 2000 ? '<p>Score 80% or more (8 of 10) in another set to unlock \u20b95,000.</p>' : ''}<button type="button" class="btn big" id="qzcg" style="width:100%;margin-top:6px">Claim my ${rupee} DegreeChahiye scholarship</button><p class="pqm" id="qzm1" role="alert" style="color:var(--teal);font-weight:700;min-height:20px;margin:8px 0 0"></p></div>`
        : `<div class="qzr"><div class="qzbig">${score} / ${NQ} (${pct}%)</div><b>${auto ? 'Time is up. ' : ''}You need ${P50} correct answers (50%) for a \u20b92,000 DegreeChahiye scholarship and ${P80} (80%) for \u20b95,000.</b><p>Try again with a different set, or talk to a counsellor about your options.</p></div>`;
      body.innerHTML = `${top}<table class="qzt2"><tr><th>Section</th><th>Score</th></tr>${rows}</table><div class="qzn"><button type="button" class="btn o" id="qzcl">Close</button><button type="button" class="btn" id="qzcc">Complimentary counselling</button>${a < 5000 ? '<button type="button" class="btn big" id="qzag">Try another set</button>' : ''}</div><h3 style="font-size:18px;margin-top:16px">Review your answers</h3>${rev}`;
    };
    const submit = (auto) => {
      if (!stObj || !stObj.run) return;
      stObj.run = false;
      stopT();
      let score = 0;
      const sec = { VARC: [0, 0], DILR: [0, 0], QA: [0, 0] };
      for (let i = 0; i < NQ; i++) {
        const q = stObj.qs[i];
        sec[q.s][1]++;
        if (stObj.ans[i] === q.a) { score++; sec[q.s][0]++; }
      }
      stObj.score = score;
      result(sec, auto);
    };
    const tick = (first) => {
      if (!stObj || !stObj.run) return;
      if (!first) stObj.left--;
      const mm = Math.floor(stObj.left / 60);
      const ss = stObj.left % 60;
      tmEl.textContent = `\u23f1 ${mm}:${ss < 10 ? '0' : ''}${ss}`;
      if (stObj.left <= 0) submit(true);
    };
    const start = () => {
      if (!leadOK) { enquiry(); return; }
      let used = g('dc_qz_used') || [];
      let rem = [];
      for (let i = 0; i < QZ.length; i++) if (used.indexOf(i) < 0) rem.push(i);
      if (!rem.length) { used = []; for (let i = 0; i < QZ.length; i++) rem.push(i); }
      const si = rem[Math.floor(Math.random() * rem.length)];
      used.push(si);
      sv('dc_qz_used', used);
      stObj = { set: si, qs: QZ[si], ans: Array(NQ).fill(-1), cur: 0, left: SECS, run: true };
      meta.textContent = `Set ${si + 1} of ${QZ.length}`;
      stopT();
      timer = setInterval(tick, 1000);
      tick(true);
      qview();
    };
    const leadSubmit = async () => {
      const n = $('qzn2').value.trim();
      const p = $('qzp2').value.trim();
      const e = $('qze2').value.trim();
      const q = $('qzq2').value;
      const pr = $('qzg2').value;
      const msg = $('qzem');
      if (!n) { msg.textContent = 'Please enter your name.'; return; }
      if (p.replace(/\D/g, '').length < 10) { msg.textContent = 'Enter a 10-digit phone number.'; return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { msg.textContent = 'Enter a valid email ID.'; return; }
      if (!q) { msg.textContent = 'Select your highest educational qualification.'; return; }
      if (!pr) { msg.textContent = 'Select a programme.'; return; }
      if (!$('qzc2').checked) { msg.textContent = 'Please tick the box to continue.'; return; }
      const capStatus = quizCaptcha ? quizCaptcha.getStatus() : { token: '', expired: false, errored: false, ready: false };
      if (isSupabaseConfigured && !capStatus.ready) {
        msg.textContent = capStatus.expired
          ? 'Verification expired. Please complete the check again.'
          : capStatus.errored
            ? 'Verification failed. Please retry the check.'
            : quizCaptcha?.configured
              ? 'Please complete the bot verification check.'
              : 'Bot verification is not configured on this environment.';
        return;
      }
      const hpVal = $('cf-hp-quiz') ? $('cf-hp-quiz').value : '';
      const qBtn = $('qzlg');
      if (qBtn) qBtn.disabled = true;
      msg.textContent = 'Submitting...';
      try {
        if (window.dcSend) {
          await window.dcSend({ source: 'quiz', name: n, phone: p, email: e, qualification: q, programme: pr, consent: true, consent_text: $('qzc2').parentElement.textContent.trim(), captchaToken: capStatus.token, website: hpVal });
        }
        quizCaptcha?.remove();
        quizCaptcha = null;
      } catch (err) {
        quizCaptcha?.reset();
        msg.textContent = err?.message || 'Unable to submit right now. Please try again.';
        if (qBtn) qBtn.disabled = false;
        return;
      }
      lead = { n, p, e, q, g: pr };
      leadOK = true;
      start();
    };
    const claim = () => {
      const d = new Date();
      const ds = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      const a = amt(stObj.score);
      const code = `DC${stObj.set + 1}-${stObj.score}-${hash(`${lead.n}|${lead.p}|${stObj.set}|${stObj.score}|${ds}`)}`;
      sv('dc_qz_claim', { code, t: ds, a });
      $('qzm1').textContent = `Your DegreeChahiye scholarship code is ${code} (${a === 5000 ? '\u20b95,000' : '\u20b92,000'}). Please keep it safe and quote it to our counsellor when you enquire about admission through degreechahiye.com. The DegreeChahiye scholarship is available only on selected universities.`;
    };

    elAdd(body, 'click', (e) => {
      const t = e.target;
      let b;
      if (t.closest('#qzlg')) { leadSubmit(); return; }
      if (t.closest('#qzs') || t.closest('#qzag')) { if (!leadOK) { enquiry(); return; } start(); return; }
      if (t.closest('#qzcc')) { closeQ(); if ($('lead')) $('lead').scrollIntoView({ behavior: 'smooth' }); else nav('/contact'); return; }
      if (t.closest('#qzcl')) { closeQ(); return; }
      if (t.closest('#qzcg')) { if (stObj && !stObj.run && amt(stObj.score) > 0) claim(); return; }
      if (!stObj || !stObj.run) return;
      if ((b = t.closest('.qzop'))) { stObj.ans[stObj.cur] = +b.dataset.o; qview(); return; }
      if ((b = t.closest('.qzpc'))) { stObj.cur = +b.dataset.p; qview(); return; }
      if (t.closest('#qzpv')) { if (stObj.cur > 0) { stObj.cur--; qview(); } return; }
      if (t.closest('#qznx')) { if (stObj.cur < NQ - 1) { stObj.cur++; qview(); } return; }
      if (t.closest('#qzsb') || t.closest('#qzsb2')) submit(false);
    });
    if ($('qzx')) $('qzx').onclick = () => closeQ();
    elAdd(m, 'mousedown', (e) => { if (e.target === m) closeQ(); });
    docAdd('keydown', (e) => { if (!m.hidden && e.key === 'Escape') closeQ(); });
    ['gsb', 'gsb2'].forEach((id) => { const b = $(id); if (b) b.onclick = openQ; });
    window.dcQuiz = openQ;
  })();

  if ($('erq')) {
    $('erq').onclick = () => {
      if ($('lead')) $('lead').scrollIntoView({ behavior: 'smooth' });
      else nav('/contact');
    };
  }

  docAdd('click', (e) => {
    const b = e.target.closest && e.target.closest('.gfd');
    if (b) {
      const n = decodeURIComponent(b.dataset.n);
      const u = U.find((item) => item.n === n);
      if (!u) return;
      let p = sel !== 'All' && u.p.indexOf(sel) > -1 ? sel : null;
      if (!p && u.fn) {
        for (const k in u.fn) { p = k; break; }
      }
      if (!p) p = u.p[0];
      if (window.dcEnquire) window.dcEnquire({ uni: u.n, prog: p });
      else nav(`/compare${qs({ u: u.n, p })}`);
      return;
    }
    const a = e.target.closest && e.target.closest('.srcg');
    if (a) {
      e.preventDefault();
      const s = decodeURIComponent(a.dataset.s);
      if (window.dcLeadDone && window.dcLeadDone()) { window.open(s, '_blank', 'noopener'); return; }
      const n = decodeURIComponent(a.dataset.n);
      if (window.dcEnquire) window.dcEnquire({ uni: n, prog: a.dataset.p, src: s });
    }
  });

  /* ===== Restore Query Params & Shared Links ===== */
  (() => {
    const PG = document.body.getAttribute('data-page') || 'home';
    const params = new URLSearchParams(window.location.search);
    const fire = (e, t) => { if (e) e.dispatchEvent(new Event(t, { bubbles: true })); };
    const setv = (id, v, ev) => {
      const e = $(id);
      if (!e || v == null || v === '') return false;
      e.value = v;
      if (e.value !== v) return false;
      fire(e, ev || 'change');
      return true;
    };
    const uidx = (n) => { for (let i = 0; i < U.length; i++) if (U[i].n === n) return i; return -1; };

    if (params.toString()) {
      if (PG === 'universities') {
        const pr = params.get('prog');
        if (pr) { const cb = document.querySelector(`#chips [data-c="${pr}"]`); if (cb) cb.click(); }
        if (params.get('spec')) { const sp = $('sps'); if (sp) { sp.value = params.get('spec'); if (sp.value === params.get('spec')) sp.onchange(); } }
        if (params.get('state')) setv('st', params.get('state'));
        if (params.get('bud')) { const bb = document.querySelector(`#bud [data-b="${params.get('bud')}"]`); if (bb) bb.click(); }
        if (params.get('binc') && $('binc')) { $('binc').checked = true; fire($('binc'), 'change'); }
        if (params.get('q') && $('q')) { $('q').value = params.get('q'); if ($('q').oninput) $('q').oninput(); }
      }
      if (PG === 'compare') {
        const k = uidx(params.get('u') || '');
        if (k > -1) { $('s0').value = String(k); fire($('s0'), 'change'); }
        if (params.get('p')) setv('s2', params.get('p'));
        if (params.get('sp')) setv('s3', params.get('sp'));
        const k2 = uidx(params.get('u2') || '');
        if (k2 > -1) { if ($('s1').style.display === 'none') $('add2').click(); $('s1').value = String(k2); fire($('s1'), 'change'); }
      }
      if (PG === 'contact') {
        if (setv('g', params.get('g'))) setv('sq', params.get('sq'));
      }
      if (PG === 'careers') {
        if (params.get('d')) { setv('pxd', params.get('d')); if (params.get('s')) setv('pxs', params.get('s')); }
        if (params.get('x')) { const xb = document.querySelector(`#pxb [data-x="${params.get('x')}"]`); if (xb) xb.click(); }
      }
      if (PG === 'guide' && params.get('open') !== null) {
        const d = document.querySelectorAll('#guide .gc')[+params.get('open')];
        if (d) { d.open = true; setTimeout(() => d.scrollIntoView({ block: 'center' }), 60); }
      }
    }

    try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch {}
    let moved = false;
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((t) => winAdd(t, () => { moved = true; }, { once: true, passive: true }));
    const top0 = () => { if (!moved) window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); };
    if (window.location.hash && window.location.hash.length > 1) {
      const hel = document.getElementById(window.location.hash.slice(1));
      if (hel) setTimeout(() => hel.scrollIntoView({ behavior: 'smooth' }), 60);
    } else {
      top0();
      setTimeout(top0, 0);
    }

    const wa = $('wafl');
    if (wa) wa.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Hi, I'd like to talk to a counsellor about an online degree.")}`;
    docAdd('click', (e) => {
      const q = e.target.closest && e.target.closest('[data-quiz]');
      if (q) { e.preventDefault(); if (window.dcQuiz) window.dcQuiz(); return; }
      const c = e.target.closest && e.target.closest('[data-chat]');
      if (c) { e.preventDefault(); if ($('cb') && $('cb').hidden && $('cbt')) $('cbt').click(); return; }
      const w = e.target.closest && e.target.closest('[data-wa]');
      if (w) { e.preventDefault(); window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Hi, I'd like to talk to a counsellor about an online degree.")}`, '_blank', 'noopener'); }
    });
    [].forEach.call(document.querySelectorAll('[data-n-uni]'), (e) => { e.textContent = U.length; });
    winAdd('dc:catalog-updated', () => {
      const next = getPublicCatalog();
      U = next.universities;
      UNI_LOGOS = next.logos;
      [].forEach.call(document.querySelectorAll('[data-n-uni]'), (e) => { e.textContent = U.length; });
      if ($('tiles')) draw();
    });
    syncPublicCatalogFromDb().catch(() => {});
  })();

  /* ===== Frontend Lead Storage ===== */
  const LEADS_STORAGE_KEY = 'dc_public_leads_v1';

  window.dcSend = async (d) => {
    const payload = {
      ...d,
      page: window.location.pathname,
      referrer: document.referrer || '',
      createdAt: new Date().toISOString(),
    };
    try {
      const existing = JSON.parse(localStorage.getItem(LEADS_STORAGE_KEY) || '[]');
      const list = Array.isArray(existing) ? existing : [];
      list.unshift(payload);
      localStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify(list.slice(0, 200)));
    } catch {}

    if (d && (d.name || d.phone || d.email)) {
      const enqRecord = {
        id: Date.now(),
        student: d.name || 'Website Visitor',
        phone: d.phone || '',
        email: d.email || '',
        timestamp: 'Just now',
        course: d.programme || d.course || d.goal || 'Online Degree',
        university: d.university || 'Shortlist Pending',
        triggerField: d.source || d.kind || 'Counselling Request',
        pageUrl: payload.page,
        status: 'Unread',
        source: /ask/i.test(String(d.source || '')) ? 'Ask counsellor' : 'Website Form',
        counsellor: 'Unassigned',
        question: d.message || d.notes || d.question || `Enquiry from ${payload.page}`,
        captchaToken: d.captchaToken || '',
        website: d.website || '',
      };
      try {
        const enqKey = 'dc_admin_enquiries_v1';
        const prevEnq = JSON.parse(localStorage.getItem(enqKey) || '[]');
        if (Array.isArray(prevEnq)) {
          prevEnq.unshift(enqRecord);
          localStorage.setItem(enqKey, JSON.stringify(prevEnq.slice(0, 200)));
        }
      } catch {}
      if (isSupabaseConfigured) {
        await insertEnquiryDb(enqRecord);
      }
    }
  };

  /* ===== Reviews Page ===== */
  (() => {
    if (document.body.getAttribute('data-page') !== 'reviews' || !$('rvf')) return;
    let idDoc = '';
    reviewCaptcha = mountTurnstile($('cf-ts-review'));
    const stars = (n) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);

    function renderReviewsList(reviews) {
      const L = $('rvlist');
      if (!reviews.length) {
        $('rvavg').hidden = true;
        L.innerHTML = '<p class="rvempty">No reviews have been published yet. Be the first to share your experience.</p>';
      } else {
        const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
        const average = (sum / reviews.length).toFixed(1);
        $('rvavg').hidden = false;
        $('rvavg').innerHTML = `<b>${average}</b> / 5 <span>from ${reviews.length} published review${reviews.length > 1 ? 's' : ''}</span>`;
        L.innerHTML = reviews
          .map((r) => {
            const badgeHtml = r.verified
              ? '<span class="rv-badge rv-badge-v" title="University ID card checked">✔ Verified student</span>'
              : '<span class="rv-badge rv-badge-nv" title="Enrolment not confirmed with a university ID card">Not verified</span>';
            const replyHtml = r.adminReply
              ? `<div class="rvrep"><div class="rvrep-h"><b>DegreeChahiye Team Reply</b></div><p>${esc(r.adminReply).replace(/\n/g, '<br>')}</p></div>`
              : '';
            return `<article class="rvc1"><div class="rvc1-head"><div class="rva" aria-hidden="true">${esc((r.name || '?').trim().charAt(0).toUpperCase())}</div><div class="rvc1-meta"><div class="rv-name-row"><h3>${esc(r.name)}</h3>${badgeHtml}</div><div class="rvs1" aria-label="${r.rating} out of 5">${stars(r.rating)}</div><p class="rvm">${esc(r.university)}${r.programme ? ` · ${esc(r.programme)}` : ''}${r.relation ? ` · ${esc(r.relation)}` : ''}</p></div></div><p class="rvx">${esc(r.body).replace(/\n/g, '<br>')}</p>${replyHtml}</article>`;
          })
          .join('');
      }
      const dl = $('rvul');
      if (dl && !dl.children.length) {
        U.forEach((u) => {
          const o = document.createElement('option');
          o.value = u.n || u.name || '';
          if (o.value) dl.appendChild(o);
        });
      }
    }

    function load() {
      const localApproved = readStoredReviews().filter((r) => !r.status || r.status === 'Approved');
      renderReviewsList(localApproved);
      if (isSupabaseConfigured) {
        fetchPublicApprovedReviewsDb()
          .then((remoteReviews) => {
            if (Array.isArray(remoteReviews) && remoteReviews.length > 0) {
              renderReviewsList(remoteReviews);
            }
          })
          .catch(() => {});
      }
    }

    elAdd($('rvid'), 'change', function () {
      const f = this.files && this.files[0];
      const m = $('rvmsg');
      idDoc = '';
      $('rvfn').hidden = true;
      if (!f) return;
      const ok = (d, n) => { idDoc = d; $('rvfn').textContent = n; $('rvfn').hidden = false; m.textContent = ''; };
      if (f.type === 'application/pdf') {
        if (f.size > 1.4 * 1024 * 1024) { m.textContent = 'That PDF is too large (maximum about 1.4 MB). Please send a screenshot or a smaller PDF.'; this.value = ''; return; }
        const fr = new FileReader();
        fr.onload = () => ok(fr.result, f.name);
        fr.readAsDataURL(f);
        return;
      }
      if (!/^image\//.test(f.type)) { m.textContent = 'Please choose a photo, screenshot or PDF.'; this.value = ''; return; }
      const img = new Image();
      const u = URL.createObjectURL(f);
      img.onload = () => {
        const M = 1400;
        const k = Math.min(1, M / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        const x = c.getContext('2d');
        x.fillStyle = '#fff';
        x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, 0, 0, c.width, c.height);
        let d = c.toDataURL('image/jpeg', 0.8);
        URL.revokeObjectURL(u);
        if (d.length > 2.3 * 1024 * 1024) d = c.toDataURL('image/jpeg', 0.55);
        ok(d, f.name);
      };
      img.onerror = () => { m.textContent = 'We could not read that file. Please try a JPEG or PNG image, or a PDF.'; };
      img.src = u;
    });

    elAdd($('rvb'), 'input', function () { $('rvcnt').textContent = `${this.value.length} / 1000`; });
    elAdd($('rvf'), 'submit', async (ev) => {
      ev.preventDefault();
      const m = $('rvmsg');
      m.className = 'rvmsg';
      const pVal = $('rvg').value.trim();
      const spVal = $('rvsp') ? $('rvsp').value.trim() : '';
      const progFull = pVal && spVal ? `${pVal} · ${spVal}` : pVal || spVal;
      const d = {
        name: $('rvn').value,
        phone: $('rvp').value,
        email: $('rve').value,
        university: $('rvu').value,
        programme: progFull,
        relation: $('rvs').value,
        rating: Number($('rvr').value),
        body: $('rvb').value,
        id_doc: idDoc,
        adult: $('rva').checked,
        consent_publish: $('rvc').checked,
        consent_text: $('rvc').parentElement.textContent.trim(),
      };
      if (!d.name.trim() || !d.university.trim() || !d.body.trim()) {
        m.className = 'rvmsg err';
        m.textContent = 'Please fill in your name, university, and review.';
        return;
      }
      if (!d.adult || !d.consent_publish) {
        m.className = 'rvmsg err';
        m.textContent = 'Please confirm both declarations before publishing.';
        return;
      }
      const capStatus = reviewCaptcha ? reviewCaptcha.getStatus() : { token: '', expired: false, errored: false, ready: false };
      if (isSupabaseConfigured && !capStatus.ready) {
        m.className = 'rvmsg err';
        m.textContent = capStatus.expired
          ? 'Verification expired. Please complete the check again.'
          : capStatus.errored
            ? 'Verification failed. Please retry the check.'
            : reviewCaptcha?.configured
              ? 'Please complete the bot verification check.'
              : 'Bot verification is not configured on this environment.';
        return;
      }
      const hpVal = $('cf-hp-review') ? $('cf-hp-review').value : '';
      const subBtn = $('rvsub');
      if (subBtn) subBtn.disabled = true;
      try {
        const list = readStoredReviews();
        const bodyText = d.body.trim();
        const ratingNum = d.rating || 5;
        const looksSuspicious =
          !d.id_doc &&
          (ratingNum <= 2 || /(scam|fraud|http:\/\/|https:\/\/|fake degree)/i.test(bodyText));

        const newReview = {
          id: Date.now(),
          name: d.name.trim(),
          phone: d.phone.trim(),
          email: d.email.trim(),
          university: d.university.trim(),
          programme: d.programme,
          relation: d.relation,
          rating: ratingNum,
          body: bodyText,
          idDoc: d.id_doc || '',
          verified: false,
          status: looksSuspicious ? 'Flagged' : 'Pending',
          flaggedReason: looksSuspicious
            ? 'Auto-flagged for admin verification (low rating or suspicious keywords without ID card)'
            : '',
          adminReply: '',
          adminReplyBy: '',
          adminReplyAt: '',
          createdAt: new Date().toISOString(),
          captchaToken: capStatus.token,
          website: hpVal,
        };
        if (isSupabaseConfigured) {
          await submitPublicReviewDb(newReview);
        }
        reviewCaptcha?.reset();
        list.unshift(newReview);
        saveStoredReviews(list);
        $('rvf').innerHTML =
          '<p class="rvok"><b>Thank you!</b> Your review has been received and sent to our team for moderation. It will appear on this page once approved.</p>';
        load();
      } catch (err) {
        reviewCaptcha?.reset();
        m.className = 'rvmsg err';
        m.textContent = err?.message || 'Could not submit your review right now. Please try again.';
      } finally {
        if (subBtn) subBtn.disabled = false;
      }
    });

    docAdd('click', (e) => {
      const a = e.target.closest && e.target.closest('[data-rvgo]');
      if (a) { e.preventDefault(); $('rvform').scrollIntoView({ behavior: 'smooth' }); }
    });

    const fillRvSp = () => {
      const sp = $('rvsp');
      if (!sp) return;
      const uName = ($('rvu').value || '').trim().toLowerCase();
      const pRaw = ($('rvg').value || '').trim().toLowerCase();
      const u = U.filter((x) => x.n.toLowerCase() === uName)[0];
      let prog = '';
      if (pRaw) P.forEach((x) => { if (x[0].toLowerCase() === pRaw) prog = x[0]; });
      let list = [];
      if (u && prog && u.sp && u.sp[prog]) list = u.sp[prog].slice();
      else if (u && u.sp) Object.keys(u.sp).forEach((k) => (u.sp[k] || []).forEach((s) => { if (list.indexOf(s) < 0) list.push(s); }));
      else if (prog) list = SPL(prog).map((x) => x[0]);
      else {
        const m = {};
        U.forEach((x) => Object.keys(x.sp || {}).forEach((k) => (x.sp[k] || []).forEach((s) => { m[s] = 1; })));
        list = Object.keys(m);
      }
      list.sort((a, b) => a.localeCompare(b));
      const cur = sp.value;
      const def = document.createElement('option');
      def.value = '';
      def.textContent = 'Select specialisation';
      sp.replaceChildren(
        def,
        ...list.map((s) => {
          const o = document.createElement('option');
          o.value = s;
          o.textContent = s;
          return o;
        })
      );
      if (cur && list.indexOf(cur) > -1) sp.value = cur;
    };

    (() => {
      const form = $('rvf');
      const gEl = $('rvg');
      if (!form || !gEl || $('rvsp')) return;
      const pLbl = gEl.closest('label');
      const sLbl = $('rvs') && $('rvs').closest('label');
      const rLbl = $('rvr') && $('rvr').closest('label');
      const pRow = pLbl && pLbl.parentNode;
      const rRow = rLbl && rLbl.parentNode;
      if (!pLbl || !pRow || !sLbl || !rLbl || !rRow) return;
      const spLbl = document.createElement('label');
      spLbl.innerHTML = 'Specialisation <select id="rvsp"><option value="">Select specialisation</option></select>';
      pRow.replaceChild(spLbl, sLbl);
      const statusRow = document.createElement('div');
      statusRow.className = 'rvr';
      statusRow.appendChild(sLbl);
      statusRow.appendChild(rLbl);
      form.insertBefore(statusRow, rRow);
      elAdd($('rvu'), 'input', fillRvSp);
      elAdd($('rvu'), 'change', fillRvSp);
      elAdd($('rvg'), 'input', fillRvSp);
      elAdd($('rvg'), 'change', fillRvSp);
      fillRvSp();
    })();
    load();
  })();

  /* ===== Consent Checkbox on Contact & Enquiry Forms ===== */
  (() => {
    const T = 'I agree that Degedu Solutions Private Limited (DegreeChahiye) may contact me by phone, WhatsApp, SMS and email about my enquiry, and may share my details with the university or universities I showed interest in. I have read the <a href="/legal#privacy">Privacy Policy</a>.';
    const plain = T.replace(/<[^>]+>/g, '');
    const go = document.getElementById('go');
    if (go && !document.getElementById('cc2')) {
      const l = document.createElement('label');
      l.className = 'pqk';
      l.innerHTML = `<input type="checkbox" id="cc2"> ${T}`;
      go.parentNode.insertBefore(l, go);
      elAdd(
        go,
        'click',
        (e) => {
          if (!document.getElementById('cc2').checked) {
            e.stopImmediatePropagation();
            e.preventDefault();
            const m = document.getElementById('msg');
            if (m) m.textContent = 'Please tick the box to agree before sending.';
          }
        },
        true
      );
    }
    const od = window.dcSend;
    window.dcSend = (d) => {
      if (d && d.source === 'contact-form') {
        const c = document.getElementById('cc2');
        d.consent = !!(c && c.checked);
        d.consent_text = plain;
      }
      return od && od(d);
    };
    const p = document.getElementById('pqc2');
    if (p && p.parentElement) p.parentElement.innerHTML = `<input type="checkbox" id="pqc2"> ${T}`;
  })();

  return function cleanup() {
    ac.abort();
    contactCaptcha?.remove();
    popupCaptcha?.remove();
    quizCaptcha?.remove();
    reviewCaptcha?.remove();
    timeouts.forEach((id) => clearTimeout(id));
    intervals.forEach((id) => clearInterval(id));
    document.body.style.overflow = '';
    document.querySelectorAll('.st-dd').forEach((w) => {
      const selEl = w.querySelector('select');
      if (selEl && w.parentNode) {
        selEl.style.display = '';
        w.parentNode.insertBefore(selEl, w);
        w.remove();
      }
    });
  };
}
