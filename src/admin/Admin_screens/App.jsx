import React, { useEffect, useMemo, useRef, useState } from 'react';
import '../admin_styles/index.css';
import Layout from '../components/Layout';
import Dashboard from './Dashboard';
import Universities from './Universities';
import Courses from './Courses';
import ContentManagement from './ContentManagement';
import StudentEnquiries from './StudentEnquiries';
import StudentReviews from './StudentReviews';
import CrmPipeline from './CrmPipeline';
import ReportsExports from './ReportsExports';
import RolesTeam from './RolesTeam';
import CounsellorManagement from './CounsellorManagement';
import AdminLogin from './AdminLogin';
import { activateAdminStyles } from '../../lib/routeStyles';
import { readStoredReviews, saveStoredReviews } from '../../data/reviewsData';
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient';
import {
  clearTabSessionActive,
  ensureTabId,
  invalidateRestoredTabSession,
  isSessionInvalidatedForTab,
  resolveTabSession,
} from '../../lib/sessionGuard';
import {
  deleteCourseDb,
  deleteReviewDb,
  fetchAllReviewsAdminDb,
  fetchCounsellorsDb,
  fetchCoursesDb,
  fetchEnquiriesDb,
  fetchLeadsDb,
  fetchTeamMembersDb,
  fetchUniversitiesDb,
  insertCounsellorActivityDb,
  insertLeadTimelineEventDb,
  seedSupabaseIfEmpty,
  updateEnquiryDb,
  updateReviewModerationDb,
  upsertCounsellorDb,
  upsertCourseDb,
  upsertLeadDb,
  upsertTeamMemberDb,
  upsertUniversityDb,
} from '../../lib/supabaseDb';
import {
  COUNSELLORS_STORAGE_KEY,
  getAdminSessionUser,
  isAdminOrSuperAdmin,
  loadStoredCounsellors,
} from '../data/counsellorsData';
import {
  STORAGE_KEYS,
  loadStoredCourses,
  loadStoredEnquiries,
  loadStoredLeads,
  loadStoredTeamMembers,
  loadStoredUniversities,
  saveStored,
} from '../data/adminStore';

function buildCounsellorSeedFromMember(member, count) {
  return {
    id: `CNS-0${count + 1}`,
    name: member.name,
    email: member.email,
    phone: '+91 98000 00000',
    status: member.active ? 'Active' : 'Paused',
    specialization: 'Online Degrees',
    shiftHours: '10:00 AM – 7:00 PM',
    dailyLeadCap: 20,
    monthlyTarget: 15,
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
        text: 'Synced from Roles & Team management.',
        outcome: member.active ? 'Active' : 'Paused',
      },
    ],
  };
}

export default function App() {
  const [authed, setAuthed] = useState(() =>
    !isSupabaseConfigured && !import.meta.env.PROD
      ? sessionStorage.getItem('dc_admin_auth') === '1'
      : false
  );
  const [sessionUser, setSessionUser] = useState(getAdminSessionUser);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let active = true;

    const ALLOWED_ROLES = [
      'Super Admin',
      'Admin',
      'Counsellor',
      'Digital / Content Editor',
      'SUPER_ADMIN',
      'ADMIN',
      'COUNSELLOR',
      'EDITOR',
    ];

    const applySession = async (session) => {
      if (!active || document.prerendering || isSessionInvalidatedForTab()) return;
      const role = session?.user?.app_metadata?.role ?? null;
      if (session?.user && role && ALLOWED_ROLES.includes(role)) {
        // Task 7: Enforce AAL2 MFA for ALL 4 team roles
        const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aalData?.currentLevel !== 'aal2') {
          setAuthed(false);
          clearTabSessionActive();
          return;
        }
        const u = session.user;
        const name =
          u.user_metadata?.display_name ||
          u.user_metadata?.full_name ||
          (u.email ? u.email.split('@')[0] : 'Admin');
        const nextUser = { name, email: u.email || '', role };
        ensureTabId();
        sessionStorage.setItem('dc_admin_auth', '1');
        sessionStorage.setItem('dc_admin_user', JSON.stringify(nextUser));
        setSessionUser(nextUser);
        setAuthed(true);
      } else {
        setAuthed(false);
        clearTabSessionActive();
      }
    };

    resolveTabSession().then(async ({ keep, hadSession }) => {
      if (!active) return;
      if (!keep && hadSession) {
        await invalidateRestoredTabSession(supabase);
        if (active && window.location.pathname === '/') setAuthed(false);
        return;
      }
      const { data } = await supabase.auth.getSession();
      applySession(data?.session ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session);
    });
    return () => {
      active = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);
  const [activePage, setActivePage] = useState(() => sessionStorage.getItem('dc_admin_active_page') || 'dashboard');
  React.useEffect(() => {
    sessionStorage.setItem('dc_admin_active_page', activePage);
  }, [activePage]);
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedLeadId, setFocusedLeadId] = useState(null);
  const [dbStatus, setDbStatus] = useState(() => (isSupabaseConfigured ? 'syncing' : 'local'));
  const [dbError, setDbError] = useState('');

  const [universities, setUniversities] = useState(loadStoredUniversities);
  const [courses, setCourses] = useState(loadStoredCourses);
  const [enquiries, setEnquiries] = useState(loadStoredEnquiries);
  const [leads, setLeads] = useState(loadStoredLeads);
  const [reviews, setReviews] = useState(readStoredReviews);
  const [counsellors, setCounsellors] = useState(loadStoredCounsellors);
  const [teamMembers, setTeamMembers] = useState(loadStoredTeamMembers);

  const prevCoursesRef = useRef(courses);
  const prevEnquiriesRef = useRef(enquiries);
  const prevLeadsRef = useRef(leads);
  const prevReviewsRef = useRef(reviews);
  const prevCounsellorsRef = useRef(counsellors);
  const promotedCourseIdsRef = useRef(new Set());
  const syncedTimelineEventsRef = useRef(new WeakSet());
  const syncedActivityLogsRef = useRef(new WeakSet());

  const seedRef = useRef({
    universities,
    courses,
    teamMembers,
    counsellors,
    enquiries,
    leads,
    reviews,
  });

  useEffect(() => {
    activateAdminStyles();
  }, []);

  useEffect(() => saveStored(STORAGE_KEYS.universities, universities), [universities]);
  useEffect(() => saveStored(STORAGE_KEYS.courses, courses), [courses]);
  useEffect(() => saveStored(STORAGE_KEYS.enquiries, enquiries), [enquiries]);
  useEffect(() => saveStored(STORAGE_KEYS.leads, leads), [leads]);
  useEffect(() => saveStoredReviews(reviews), [reviews]);
  useEffect(() => saveStored(COUNSELLORS_STORAGE_KEY, counsellors), [counsellors]);
  useEffect(() => saveStored(STORAGE_KEYS.team, teamMembers), [teamMembers]);

  // Hydrate Admin Portal from Supabase when configured
  useEffect(() => {
    if (!authed || !isSupabaseConfigured || !sessionUser?.role) return;
    let cancelled = false;

    async function hydrate() {
      setDbStatus('syncing');
      setDbError('');
      try {
        const activeRole = sessionUser.role;
        const isPrivilegedAdmin = ['Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'].includes(activeRole);
        const isCounsellor = ['Counsellor', 'COUNSELLOR'].includes(activeRole);
        if (isPrivilegedAdmin) {
          await seedSupabaseIfEmpty(seedRef.current);
        }
        const [dbUnis, dbCourses, dbTeam, dbCounsellors, dbEnqs, dbLeads, dbReviews] =
          await Promise.all([
            fetchUniversitiesDb(),
            fetchCoursesDb(),
            isPrivilegedAdmin ? fetchTeamMembersDb() : Promise.resolve([]),
            isPrivilegedAdmin ? fetchCounsellorsDb() : Promise.resolve([]),
            isPrivilegedAdmin ? fetchEnquiriesDb() : Promise.resolve([]),
            (isPrivilegedAdmin || isCounsellor) ? fetchLeadsDb() : Promise.resolve([]),
            isPrivilegedAdmin ? fetchAllReviewsAdminDb() : Promise.resolve([]),
          ]);
        if (cancelled) return;
        if (Array.isArray(dbUnis) && dbUnis.length > 0) setUniversities(dbUnis);
        if (Array.isArray(dbCourses) && dbCourses.length > 0) {
          prevCoursesRef.current = dbCourses;
          setCourses(dbCourses);
        }
        if (Array.isArray(dbTeam) && dbTeam.length > 0) setTeamMembers(dbTeam);
        if (Array.isArray(dbCounsellors) && dbCounsellors.length > 0) {
          prevCounsellorsRef.current = dbCounsellors;
          setCounsellors(dbCounsellors);
        }
        if (Array.isArray(dbEnqs) && dbEnqs.length > 0) {
          prevEnquiriesRef.current = dbEnqs;
          setEnquiries(dbEnqs);
        }
        if (Array.isArray(dbLeads) && dbLeads.length > 0) {
          prevLeadsRef.current = dbLeads;
          setLeads(dbLeads);
        }
        if (Array.isArray(dbReviews) && dbReviews.length > 0) {
          prevReviewsRef.current = dbReviews;
          setReviews(dbReviews);
        }
        setDbStatus('connected');
      } catch (err) {
        console.error('[DCDM DB Error]', err);
        if (!cancelled) {
          setDbStatus('error');
          setDbError(String(err?.message || err || 'Supabase sync error'));
        }
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, [authed, sessionUser?.role]);

  // Post-commit Supabase sync effects (keeps state updaters 100% pure for React StrictMode)
  useEffect(() => {
    const prev = prevCoursesRef.current;
    prevCoursesRef.current = courses;
    if (!isSupabaseConfigured || !authed || prev === courses) return;

    const prevById = new Map(prev.map((c) => [c.id, c]));
    const nextIds = new Set(courses.map((c) => c.id));
    for (const oldItem of prev) {
      if (!nextIds.has(oldItem.id) && !promotedCourseIdsRef.current.has(oldItem.id)) {
        deleteCourseDb(oldItem.id).catch(() => {});
      }
    }
    for (const item of courses) {
      if (promotedCourseIdsRef.current.has(item.id)) {
        promotedCourseIdsRef.current.delete(item.id);
        continue;
      }
      const old = prevById.get(item.id);
      if (!old || old !== item) {
        const matchedUni = universities.find(
          (u) => u.name.toLowerCase() === String(item.university || '').toLowerCase()
        );
        if (matchedUni?.id) {
          const tempId = item.id;
          upsertCourseDb(item, matchedUni.id)
            .then((savedRow) => {
              if (savedRow?.id && Number(tempId) >= 1000000000000 && savedRow.id !== tempId) {
                promotedCourseIdsRef.current.add(tempId);
                promotedCourseIdsRef.current.add(savedRow.id);
                setCourses((curr) =>
                  curr.map((c) => (c.id === tempId ? { ...c, id: savedRow.id } : c))
                );
              }
            })
            .catch((err) => {
          setDbError(err?.message || 'Failed to save university to database.');
        });
        }
      }
    }
  }, [courses, authed, universities]);

  useEffect(() => {
    const prev = prevEnquiriesRef.current;
    prevEnquiriesRef.current = enquiries;
    if (!isSupabaseConfigured || !authed || prev === enquiries) return;

    const prevById = new Map(prev.map((e) => [e.id, e]));
    for (const item of enquiries) {
      const old = prevById.get(item.id);
      if (old && old !== item) {
        updateEnquiryDb(item.id, {
          status: item.status,
          counsellor: item.counsellor,
        }).catch(() => {});
      }
    }
  }, [enquiries, authed]);

  useEffect(() => {
    const prev = prevLeadsRef.current;
    prevLeadsRef.current = leads;
    if (!isSupabaseConfigured || !authed || prev === leads) return;

    const prevById = new Map(prev.map((l) => [l.id, l]));
    for (const item of leads) {
      const old = prevById.get(item.id);
      if (!old || old !== item) {
        const prevLen = old?.timeline?.length || 0;
        const currLen = item.timeline?.length || 0;
        const addedCount = !old ? currLen : Math.max(0, currLen - prevLen);
        const newEvents =
          addedCount > 0
            ? (item.timeline || [])
                .slice(0, addedCount)
                .filter((evt) => {
                  if (!evt || syncedTimelineEventsRef.current.has(evt)) return false;
                  syncedTimelineEventsRef.current.add(evt);
                  return true;
                })
                .reverse()
            : [];

        upsertLeadDb(item)
          .then(async () => {
            for (const evt of newEvents) {
              await insertLeadTimelineEventDb(item.id, evt);
            }
          })
          .catch((err) => {
          setDbError(err?.message || 'Failed to save university to database.');
        });
      }
    }
  }, [leads, authed]);

  useEffect(() => {
    const prev = prevReviewsRef.current;
    prevReviewsRef.current = reviews;
    if (!isSupabaseConfigured || !authed || prev === reviews) return;

    const prevById = new Map(prev.map((r) => [r.id, r]));
    const nextIds = new Set(reviews.map((r) => r.id));
    for (const oldItem of prev) {
      if (!nextIds.has(oldItem.id)) {
        deleteReviewDb(oldItem.id).catch(() => {});
      }
    }
    for (const item of reviews) {
      const old = prevById.get(item.id);
      if (old && old !== item) {
        updateReviewModerationDb(item.id, item).catch(() => {});
      }
    }
  }, [reviews, authed]);

  useEffect(() => {
    const prev = prevCounsellorsRef.current;
    prevCounsellorsRef.current = counsellors;
    if (!isSupabaseConfigured || !authed || prev === counsellors) return;

    const prevById = new Map(prev.map((c) => [c.id, c]));
    for (const item of counsellors) {
      const old = prevById.get(item.id);
      if (!old || old !== item) {
        const prevLen = old?.activityLog?.length || 0;
        const currLen = item.activityLog?.length || 0;
        const addedCount = !old ? currLen : Math.max(0, currLen - prevLen);
        const newLogs =
          addedCount > 0
            ? (item.activityLog || [])
                .slice(0, addedCount)
                .filter((evt) => {
                  if (!evt || syncedActivityLogsRef.current.has(evt)) return false;
                  syncedActivityLogsRef.current.add(evt);
                  return true;
                })
                .reverse()
            : [];

        upsertCounsellorDb(item)
          .then(async () => {
            for (const evt of newLogs) {
              await insertCounsellorActivityDb(item.name, evt);
            }
          })
          .catch((err) => {
          setDbError(err?.message || 'Failed to save university to database.');
        });
      }
    }
  }, [counsellors, authed]);

  const counsellorNames = useMemo(() => {
    const active = counsellors.filter((c) => c.status === 'Active').map((c) => c.name);
    return active.length > 0 ? active : counsellors.map((c) => c.name);
  }, [counsellors]);

  const appendCounsellorLog = (counsellorName, entry, extraStats) => {
    if (!counsellorName) return;
    setCounsellors((prev) =>
      prev.map((c) =>
        c.name === counsellorName
          ? {
              ...c,
              ...(extraStats ? extraStats(c) : {}),
              activityLog: [entry, ...(c.activityLog || [])].slice(0, 50),
            }
          : c
      )
    );
  };

  // Handshake: University save/rename -> sync Courses university name & Supabase
  const handleSaveUniversity = (saved, previousName) => {
    setUniversities((prev) => {
      const exists = prev.some((u) => u.id === saved.id);
      return exists ? prev.map((u) => (u.id === saved.id ? saved : u)) : [saved, ...prev];
    });
    if (isSupabaseConfigured) {
      upsertUniversityDb(saved)
        .then((dbUni) => {
          if (dbUni?.id && dbUni.id !== saved.id) {
            setUniversities((prev) => prev.map((u) => (u.slug === dbUni.slug ? dbUni : u)));
          }
        })
        .catch((err) => {
          setDbError(err?.message || 'Failed to save university to database.');
        });
    }
    if (previousName && previousName !== saved.name) {
      setCourses((prev) =>
        prev.map((c) => (c.university === previousName ? { ...c, university: saved.name } : c))
      );
    }
  };

  // Handshake: Enquiry Flag Data Issue -> flag matching Course & University
  const handleFlagDataIssue = (enq) => {
    const isFee = /fee/i.test(enq.triggerField || '');
    const isElig = /elig/i.test(enq.triggerField || '');
    setCourses((prev) =>
      prev.map((c) => {
        const sameUni = c.university.toLowerCase() === (enq.university || '').toLowerCase();
        const sameCourse =
          c.name.toLowerCase().includes((enq.course || '').split('–')[0].trim().toLowerCase());
        if (sameUni && sameCourse) {
          return {
            ...c,
            feeConfirmed: isFee ? false : c.feeConfirmed,
            eligibilityConfirmed: isElig ? false : c.eligibilityConfirmed,
          };
        }
        return c;
      })
    );
    const flaggedUniversities = universities
      .filter((u) => u.name.toLowerCase() === (enq.university || '').toLowerCase())
      .map((u) => ({ ...u, ugcStatus: 'Needs Verification' }));
    if (flaggedUniversities.length > 0) {
      const byId = new Map(flaggedUniversities.map((u) => [u.id, u]));
      setUniversities((prev) => prev.map((u) => byId.get(u.id) || u));
      if (isSupabaseConfigured) {
        flaggedUniversities.forEach((u) => upsertUniversityDb(u).catch(() => {}));
      }
    }
  };

  // Handshake: Enquiry Assign -> CRM Lead + Counsellor Activity Log
  const handleAssignEnquiryToCounsellor = (enq, counsellor) => {
    setLeads((prev) => {
      const cleanPhone = (enq.phone || '').replace(/\s+/g, '');
      const existingIdx = cleanPhone
        ? prev.findIndex((l) => l.phone.replace(/\s+/g, '') === cleanPhone)
        : -1;
      if (existingIdx !== -1) {
        return prev.map((l, idx) =>
          idx === existingIdx
            ? {
                ...l,
                counsellor,
                timeline: [
                  {
                    id: Date.now(),
                    type: 'assign',
                    text: `Reassigned to ${counsellor} from Student Enquiries`,
                    time: 'Just now',
                    by: 'Admin',
                  },
                  ...l.timeline,
                ],
              }
            : l
        );
      }
      const newLead = {
        id: `LD-${1040 + prev.length + 1}`,
        name: enq.student,
        phone: enq.phone,
        email: enq.email,
        currentStatus: 'Student',
        targetDegree: enq.course,
        university: enq.university,
        stage: 'New Lead',
        lostReason: '',
        counsellor,
        source: enq.source === 'Ask counsellor' ? 'Ask Counsellor' : 'Website Form',
        attribution: {
          campaign: 'Student_Enquiry_Inbox',
          adSet: enq.triggerField || 'Direct',
          keyword: enq.course,
          utm: 'utm_source=enquiry_inbox',
          landingPage: enq.pageUrl || '/',
        },
        followUpAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 16),
        followUpWindow: 'Today',
        optionsShared: [`${enq.university} — ${enq.course}`],
        notes: enq.question || 'Assigned from Student Enquiries.',
        timeline: [
          {
            id: Date.now(),
            type: 'assign',
            text: `Assigned to ${counsellor} from Student Enquiries`,
            time: 'Just now',
            by: 'Admin',
          },
        ],
      };
      return [newLead, ...prev];
    });

    appendCounsellorLog(counsellor, {
      id: Date.now(),
      time: 'Just now',
      type: 'stage',
      text: `Assigned enquiry from ${enq.student} (${enq.course} · ${enq.university}).`,
      outcome: 'Enquiry Assigned',
    });
  };

  // Handshake: CRM Lead Stage/Assign/Call -> Counsellor Management + Student Enquiries
  const handleCrmLeadSync = ({ type, lead, nextStage, counsellor }) => {
    const cleanPhone = (lead?.phone || '').replace(/\s+/g, '');
    if (type === 'stage') {
      appendCounsellorLog(lead.counsellor, {
        id: Date.now(),
        time: 'Just now',
        type: 'stage',
        text: `Moved ${lead.name} (${lead.targetDegree}) to ${nextStage}.`,
        outcome: nextStage,
      });
      if (cleanPhone && (nextStage === 'Converted' || nextStage === 'Lost')) {
        setEnquiries((prev) =>
          prev.map((e) =>
            e.phone.replace(/\s+/g, '') === cleanPhone
              ? { ...e, status: nextStage === 'Converted' ? 'Converted' : 'Reviewed' }
              : e
          )
        );
      }
    } else if (type === 'assign') {
      appendCounsellorLog(counsellor, {
        id: Date.now(),
        time: 'Just now',
        type: 'stage',
        text: `Received CRM lead ${lead.name} (${lead.targetDegree}).`,
        outcome: 'Assigned',
      });
      if (cleanPhone) {
        setEnquiries((prev) =>
          prev.map((e) =>
            e.phone.replace(/\s+/g, '') === cleanPhone ? { ...e, counsellor } : e
          )
        );
      }
    } else if (type === 'call') {
      appendCounsellorLog(
        lead.counsellor,
        {
          id: Date.now(),
          time: 'Just now',
          type: 'call',
          text: `Logged outbound call with ${lead.name} (${lead.targetDegree}).`,
          outcome: 'Call Logged',
        },
        (c) => ({
          callsAttemptedToday: (c.callsAttemptedToday || 0) + 1,
          callsConnectedToday: (c.callsConnectedToday || 0) + 1,
        })
      );
    } else if (type === 'create') {
      appendCounsellorLog(counsellor, {
        id: Date.now(),
        time: 'Just now',
        type: 'stage',
        text: `New CRM lead created: ${lead.name} (${lead.targetDegree}).`,
        outcome: 'New Lead',
      });
    }
  };

  // Handshake: Counsellor Monitor Reassign -> CRM + Enquiries + both Counsellors' logs
  const handleReassignLeadFromMonitor = (leadId, fromCounsellor, toCounsellor) => {
    const targetLead = leads.find((l) => l.id === leadId);
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              counsellor: toCounsellor,
              timeline: [
                {
                  id: Date.now(),
                  type: 'assign',
                  text: `Reassigned from ${fromCounsellor} to ${toCounsellor} via Counsellor Monitor`,
                  time: 'Just now',
                  by: 'Admin',
                },
                ...(l.timeline || []),
              ],
            }
          : l
      )
    );
    if (targetLead) {
      const cleanPhone = (targetLead.phone || '').replace(/\s+/g, '');
      if (cleanPhone) {
        setEnquiries((prev) =>
          prev.map((e) =>
            e.phone.replace(/\s+/g, '') === cleanPhone ? { ...e, counsellor: toCounsellor } : e
          )
        );
      }
      appendCounsellorLog(toCounsellor, {
        id: Date.now(),
        time: 'Just now',
        type: 'stage',
        text: `Lead ${targetLead.name} reassigned from ${fromCounsellor}.`,
        outcome: 'Reassigned In',
      });
    }
  };

  // Handshake: Counsellor Status/Add <-> Roles & Team
  const handleToggleCounsellorStatus = (id) => {
    const target = counsellors.find((c) => c.id === id);
    if (!target) return;
    const nextStatus = target.status === 'Active' ? 'Paused' : 'Active';
    setCounsellors((prev) => prev.map((c) => (c.id === id ? { ...c, status: nextStatus } : c)));
    const matchingMembers = teamMembers
      .filter(
        (m) =>
          m.name.toLowerCase() === target.name.toLowerCase() ||
          m.email.toLowerCase() === target.email.toLowerCase()
      )
      .map((m) => ({ ...m, active: nextStatus === 'Active' }));
    if (matchingMembers.length > 0) {
      const updatedById = new Map(matchingMembers.map((m) => [m.id, m]));
      setTeamMembers((prev) => prev.map((m) => updatedById.get(m.id) || m));
      if (isSupabaseConfigured) {
        matchingMembers.forEach((m) => upsertTeamMemberDb(m).catch(() => {}));
      }
    }
  };

  const handleAddCounsellorSync = (created) => {
    const exists = teamMembers.some(
      (m) =>
        m.email.toLowerCase() === created.email.toLowerCase() ||
        m.name.toLowerCase() === created.name.toLowerCase()
    );
    if (exists) return;
    const newMember = {
      id: `USR-0${teamMembers.length + 1}`,
      name: created.name,
      email: created.email,
      role: 'Counsellor',
      active: true,
      lastLogin: 'Never (Invited)',
    };
    setTeamMembers((prev) => [...prev, newMember]);
    if (isSupabaseConfigured) upsertTeamMemberDb(newMember).catch(() => {});
  };

  const handleToggleTeamMemberActive = async (id, emailHint) => {
    const target =
      teamMembers.find((m) => m.id === id) ||
      (emailHint ? teamMembers.find((m) => m.email?.toLowerCase() === emailHint.toLowerCase()) : null);
    const targetEmail = target?.email || emailHint || '';
    if (!targetEmail) return { error: 'Unable to resolve target team member.' };
    const nextActive = target ? !target.active : false;
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.functions.invoke('manage-team-member', {
        body: {
          targetAuthUserId: /^[0-9a-f-]{36}$/i.test(String(id)) ? id : undefined,
          targetEmail,
          action: 'set_active',
          active: nextActive,
        },
      });
      if (error || data?.error) {
        let msg = data?.error || error?.message || 'Failed to update account status.';
        if (error?.context && typeof error.context.json === 'function') {
          try {
            const errBody = await error.context.json();
            if (errBody?.error) msg = errBody.error;
          } catch { /* ignore */ }
        }
        return { error: msg };
      }
    }
    if (target) {
      const updatedMember = { ...target, active: nextActive };
      setTeamMembers((prev) => prev.map((m) => (m.id === target.id ? updatedMember : m)));
      setCounsellors((prev) =>
        prev.map((c) =>
          c.name.toLowerCase() === target.name.toLowerCase() ||
          c.email.toLowerCase() === target.email.toLowerCase()
            ? { ...c, status: nextActive ? 'Active' : 'Paused' }
            : c
        )
      );
    }
    return { ok: true, active: nextActive };
  };

  const handleChangeTeamMemberRole = async (id, role, emailHint) => {
    const target =
      teamMembers.find((m) => m.id === id) ||
      (emailHint ? teamMembers.find((m) => m.email?.toLowerCase() === emailHint.toLowerCase()) : null);
    const targetEmail = target?.email || emailHint || '';
    if (!targetEmail) return { error: 'Unable to resolve target team member.' };
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.functions.invoke('manage-team-member', {
        body: {
          targetAuthUserId: /^[0-9a-f-]{36}$/i.test(String(id)) ? id : undefined,
          targetEmail,
          action: 'set_role',
          role,
        },
      });
      if (error || data?.error) {
        let msg = data?.error || error?.message || 'Failed to update role.';
        if (error?.context && typeof error.context.json === 'function') {
          try {
            const errBody = await error.context.json();
            if (errBody?.error) msg = errBody.error;
          } catch { /* ignore */ }
        }
        return { error: msg };
      }
    }
    if (target) {
      const updatedMember = { ...target, role };
      setTeamMembers((prev) => prev.map((m) => (m.id === target.id ? updatedMember : m)));
      if (role === 'Counsellor') {
        setCounsellors((prev) => {
          const exists = prev.some(
            (c) =>
              c.name.toLowerCase() === target.name.toLowerCase() ||
              c.email.toLowerCase() === target.email.toLowerCase()
          );
          return exists ? prev : [buildCounsellorSeedFromMember(target, prev.length), ...prev];
        });
      }
    }
    return { ok: true, role };
  };

  const handleAddTeamMember = (member) => {
    // create-admin-user Edge Function already inserts into public.team_members atomically
    setTeamMembers((prev) => [...prev, member]);
    if (member.role === 'Counsellor') {
      setCounsellors((prev) => {
        const exists = prev.some(
          (c) =>
            c.name.toLowerCase() === member.name.toLowerCase() ||
            c.email.toLowerCase() === member.email.toLowerCase()
        );
        return exists ? prev : [buildCounsellorSeedFromMember(member, prev.length), ...prev];
      });
    }
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return (
          <Dashboard
            onNavigate={setActivePage}
            universities={universities}
            courses={courses}
            enquiries={enquiries}
            leads={leads}
            reviews={reviews}
            counsellors={counsellors}
          />
        );
      case 'universities':
        return (
          <Universities
            searchQuery={searchQuery}
            universities={universities}
            courses={courses}
            onSaveUniversity={handleSaveUniversity}
            userRole={sessionUser?.role}
          />
        );
      case 'courses':
        return (
          <Courses
            searchQuery={searchQuery}
            courses={courses}
            setCourses={setCourses}
            universityList={universities}
            userRole={sessionUser?.role}
          />
        );
      case 'content':
        return <ContentManagement userRole={sessionUser?.role} />;
      case 'enquiries':
        return (
          <StudentEnquiries
            searchQuery={searchQuery}
            enquiries={enquiries}
            setEnquiries={setEnquiries}
            counsellorNames={counsellorNames}
            onNavigate={setActivePage}
            onAssignToCounsellor={handleAssignEnquiryToCounsellor}
            onFlagDataIssue={handleFlagDataIssue}
          />
        );
      case 'crm':
        return (
          <CrmPipeline
            leads={leads}
            setLeads={setLeads}
            searchQuery={searchQuery}
            counsellorNames={counsellorNames}
            onLeadSync={handleCrmLeadSync}
            initialLeadId={focusedLeadId}
            onClearInitialLead={() => setFocusedLeadId(null)}
          />
        );
      case 'reviews':
        return (
          <StudentReviews
            searchQuery={searchQuery}
            reviews={reviews}
            setReviews={setReviews}
          />
        );
      case 'counsellors':
        return (
          <CounsellorManagement
            counsellors={counsellors}
            setCounsellors={setCounsellors}
            leads={leads}
            setLeads={setLeads}
            searchQuery={searchQuery}
            currentUserRole={sessionUser.role}
            onNavigate={setActivePage}
            onToggleCounsellorStatus={handleToggleCounsellorStatus}
            onAddCounsellorSync={handleAddCounsellorSync}
            onReassignLeadSync={handleReassignLeadFromMonitor}
          />
        );
      case 'reports':
        return (
          <ReportsExports
            leads={leads}
            universities={universities}
            courses={courses}
            reviews={reviews}
            counsellorNames={counsellorNames}
            onNavigate={setActivePage}
          />
        );
      case 'roles':
        return (
          <RolesTeam
            members={teamMembers}
            universities={universities}
            userRole={sessionUser?.role}
            currentUserEmail={sessionUser?.email}
            onToggleMemberActive={handleToggleTeamMemberActive}
            onChangeMemberRole={handleChangeTeamMemberRole}
            onAddMember={handleAddTeamMember}
          />
        );
      default:
        return (
          <Dashboard
            onNavigate={setActivePage}
            universities={universities}
            courses={courses}
            enquiries={enquiries}
            leads={leads}
            reviews={reviews}
            counsellors={counsellors}
          />
        );
    }
  };

  if (!authed) {
    return (
      <AdminLogin
        onLogin={(user) => {
          ensureTabId();
          setSessionUser(user || getAdminSessionUser());
          setAuthed(true);
        }}
      />
    );
  }

  const effectivePage =
    activePage === 'counsellors' && !isAdminOrSuperAdmin(sessionUser.role)
      ? 'counsellors'
      : activePage;

  return (
    <Layout
      activePage={effectivePage}
      onNavigate={(page, notif) => {
        setActivePage(page);
        if (notif?.leadId) setFocusedLeadId(notif.leadId);
      }}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      leads={leads}
      universities={universities}
      courses={courses}
      enquiries={enquiries}
      reviews={reviews}
      counsellors={counsellors}
      currentUser={sessionUser}
      currentUserRole={sessionUser.role}
      dbStatus={dbStatus}
      dbError={dbError}
    >
      {renderPage()}
    </Layout>
  );
}
