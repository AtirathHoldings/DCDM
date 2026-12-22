import { U as BASE_UNIVERSITIES } from '../data/universities';
import { UNI_LOGOS as BASE_LOGOS } from './uniLogos';
import { isSupabaseConfigured } from './supabaseClient';
import { fetchCoursesDb, fetchUniversitiesDb } from './supabaseDb';

const ADMIN_UNIVERSITIES_KEY = 'dc_admin_universities_v1';
const ADMIN_COURSES_KEY = 'dc_admin_courses_v1';

export async function syncPublicCatalogFromDb() {
  if (!isSupabaseConfigured) return false;
  try {
    const [unis, crs] = await Promise.all([fetchUniversitiesDb(), fetchCoursesDb()]);
    let updated = false;
    if (Array.isArray(unis) && unis.length > 0) {
      localStorage.setItem(ADMIN_UNIVERSITIES_KEY, JSON.stringify(unis));
      updated = true;
    }
    if (Array.isArray(crs) && crs.length > 0) {
      localStorage.setItem(ADMIN_COURSES_KEY, JSON.stringify(crs));
      updated = true;
    }
    if (updated) {
      window.dispatchEvent(new CustomEvent('dc:catalog-updated'));
    }
    return updated;
  } catch {
    return false;
  }
}

const COURSE_TYPE_TO_CODE = {
  'M.Com': 'MCom',
  'B.Com': 'BCom',
  'M.Sc': 'MSc',
  'B.Sc': 'BSc',
};

function readAdminArray(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function buildPublicEntry(adminUni, courseProgs) {
  const progs =
    Array.isArray(adminUni.programmes) && adminUni.programmes.length > 0
      ? adminUni.programmes
      : courseProgs.length > 0
      ? courseProgs
      : ['MBA', 'BBA'];

  const firstProg = progs[0] || 'MBA';
  const nirfVal =
    adminUni.nirf && adminUni.nirf !== '—' ? adminUni.nirf.replace(/\s*Overall$/i, '') : undefined;
  const naacVal =
    adminUni.naacGrade && adminUni.naacGrade !== 'N/A'
      ? `${adminUni.naacGrade}${adminUni.naacBadge === 'As Stated' ? ' (per university site)' : ''}`
      : undefined;

  return {
    n: adminUni.name,
    s: adminUni.state || 'India',
    t: adminUni.type || 'Private',
    c: Number(adminUni.activeCourses) || progs.length,
    p: progs,
    nirf: nirfVal,
    naac: naacVal,
    src: adminUni.portalUrl ? { [firstProg]: adminUni.portalUrl } : undefined,
  };
}

export function getPublicCatalog() {
  const logos = { ...BASE_LOGOS };
  const adminUnis = readAdminArray(ADMIN_UNIVERSITIES_KEY);
  if (!adminUnis || adminUnis.length === 0) {
    return { universities: BASE_UNIVERSITIES, logos };
  }

  const adminCourses = readAdminArray(ADMIN_COURSES_KEY) || [];
  const progsByUni = {};
  for (const c of adminCourses) {
    if (!c?.university || !c?.type) continue;
    const code = COURSE_TYPE_TO_CODE[c.type] || c.type;
    if (!progsByUni[c.university]) progsByUni[c.university] = new Set();
    progsByUni[c.university].add(code);
  }

  const baseByName = new Map(BASE_UNIVERSITIES.map((u) => [u.n, u]));
  const mergedBase = BASE_UNIVERSITIES.map((u) => ({ ...u }));
  const mergedIndexByName = new Map(mergedBase.map((u, idx) => [u.n, idx]));
  const customEntries = [];

  for (const adminUni of adminUnis) {
    if (!adminUni?.name) continue;
    const courseProgs = progsByUni[adminUni.name] ? [...progsByUni[adminUni.name]] : [];

    if (adminUni.logoUrl) {
      logos[adminUni.name] = adminUni.logoUrl;
    } else if (baseByName.has(adminUni.name) && adminUni.logoRemoved) {
      delete logos[adminUni.name];
    }

    const idx = mergedIndexByName.get(adminUni.name);
    if (idx !== undefined) {
      const existing = mergedBase[idx];
      const nextProgs =
        Array.isArray(adminUni.programmes) && adminUni.programmes.length > 0
          ? adminUni.programmes
          : courseProgs.length > 0
          ? [...new Set([...(existing.p || []), ...courseProgs])]
          : existing.p;

      mergedBase[idx] = {
        ...existing,
        s: adminUni.state || existing.s,
        t: adminUni.type || existing.t,
        c: courseProgs.length > 0 ? courseProgs.length : adminUni.activeCourses ?? existing.c,
        p: nextProgs,
        nirf: adminUni.nirf && adminUni.nirf !== '—' ? adminUni.nirf.replace(/\s*Overall$/i, '') : existing.nirf,
        naac:
          adminUni.naacGrade && adminUni.naacGrade !== 'N/A'
            ? `${adminUni.naacGrade}${adminUni.naacBadge === 'As Stated' ? ' (per university site)' : ''}`
            : existing.naac,
      };
    } else {
      customEntries.push(buildPublicEntry(adminUni, courseProgs));
    }
  }

  return {
    universities: [...customEntries, ...mergedBase],
    logos,
  };
}
