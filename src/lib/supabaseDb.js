import { supabase, isSupabaseConfigured } from './supabaseClient';
import { getInitialsCode, toSlug } from '../admin/data/catalogAdapter';

const CODE_BADGE_STYLES = [
  'bg-[#1C246B] text-white',
  'bg-[#FEF3C7] text-[#B45309]',
  'bg-indigo-50 text-[#1C246B]',
  'bg-slate-100 text-slate-700',
];

function mapUniversityFromDb(row, idx = 0) {
  return {
    id: row.id,
    code: row.code || getInitialsCode(row.name),
    codeBg: CODE_BADGE_STYLES[idx % CODE_BADGE_STYLES.length],
    logoUrl: row.logo_url || '',
    name: row.name,
    officialName: row.official_name || row.name,
    slug: row.slug || toSlug(row.name),
    type: row.university_type || 'Private',
    state: row.state || 'India',
    ugcStatus: row.ugc_status || 'Verified Entitled',
    nirf: row.nirf_rank || '—',
    naacGrade: row.naac_grade || 'N/A',
    naacBadge: row.naac_badge || 'As Stated',
    portalUrl: row.portal_url || 'https://deb.ugc.ac.in',
    entitlementStatus: row.entitlement_status || 'Pending Verification',
    isPublished: Boolean(row.is_published),
    sourceNote: row.source_note || '',
    programmes: Array.isArray(row.programmes) ? row.programmes : [],
    activeCourses: Array.isArray(row.programmes) ? row.programmes.length : 0,
  };
}

function mapUniversityToDb(uni) {
  return {
    code: uni.code || getInitialsCode(uni.name),
    name: uni.name,
    official_name: uni.officialName || uni.name,
    slug: uni.slug || toSlug(uni.name),
    university_type: uni.type || 'Private',
    state: uni.state || 'India',
    logo_url: uni.logoUrl || '',
    portal_url: uni.portalUrl || '',
    entitlement_status: uni.entitlementStatus || 'Pending Verification',
    ugc_status: uni.ugcStatus || 'Needs Verification',
    is_published: Boolean(uni.isPublished),
    nirf_rank: uni.nirf || '—',
    naac_grade: uni.naacGrade || 'N/A',
    naac_badge: uni.naacBadge || 'As Stated',
    source_note: uni.sourceNote || '',
    programmes: Array.isArray(uni.programmes) ? uni.programmes : [],
    updated_at: new Date().toISOString(),
  };
}

function mapCourseFromDb(row) {
  return {
    id: row.id,
    universityId: row.university_id,
    name: row.name,
    university: row.universities?.name || '',
    session: row.session_year || '2026-27',
    type: row.programme_type || 'MBA',
    duration: String(row.duration_months || 24),
    isPublished: Boolean(row.is_published),
    feeConfirmed: Boolean(row.fee_confirmed),
    feeAmount: row.fee_amount || '',
    eligibilityConfirmed: Boolean(row.eligibility_confirmed),
    eligibilityText: row.eligibility_text || '',
    emiNote: row.emi_note || '',
    sourceUrl: row.source_url || '',
    studyOverview: row.study_overview || '',
    specialisations: Array.isArray(row.course_specialisations)
      ? row.course_specialisations.map((s) => ({
          name: s.name,
          feeOverride: s.fee_override || '',
          confirmed: Boolean(s.confirmed),
        }))
      : [],
  };
}

function mapReviewFromDb(row, isPublic = false) {
  return {
    id: row.id,
    name: row.student_name,
    phone: isPublic ? '' : row.phone || '',
    email: isPublic ? '' : row.email || '',
    university: row.university_name,
    programme: row.programme_name || '',
    relation: row.relation || '',
    rating: Number(row.rating) || 5,
    body: row.review_body || '',
    idDoc: isPublic ? '' : row.id_doc_url || '',
    verified: Boolean(row.verified_student),
    status: row.status || 'Approved',
    flaggedReason: isPublic ? '' : row.flagged_reason || '',
    adminReply: row.admin_reply || '',
    adminReplyBy: '',
    adminReplyAt: row.admin_reply_at || '',
    createdAt: row.created_at || new Date().toISOString(),
  };
}

export async function fetchUniversitiesDb() {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.from('universities').select('*').order('id');
  if (error) throw error;
  return (data || []).map((row, idx) => mapUniversityFromDb(row, idx));
}

export async function upsertUniversityDb(uni) {
  if (!isSupabaseConfigured) return null;
  const payload = mapUniversityToDb(uni);
  const { data, error } = await supabase
    .from('universities')
    .upsert(payload, { onConflict: 'slug' })
    .select()
    .single();
  if (error) throw error;
  return mapUniversityFromDb(data);
}

export async function fetchCoursesDb() {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('courses')
    .select('*, universities(name), course_specialisations(*)')
    .order('id')
    .range(0, 1999);
  if (error) throw error;
  return (data || []).map(mapCourseFromDb);
}

export async function upsertCourseDb(course, universityId) {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
  const resolvedUniId = universityId || course.universityId;
  if (!resolvedUniId) {
    throw new Error('University ID is missing.');
  }

  const { data, error } = await supabase.rpc('save_course_with_specialisations', {
    p_course_id: course.id && Number(course.id) < 1000000000000 ? Number(course.id) : null,
    p_university_id: Number(resolvedUniId),
    p_name: course.name,
    p_programme_type: course.type || 'MBA',
    p_session_year: course.session || '2026-27',
    p_duration_months: Number(course.duration) || 24,
    p_fee_confirmed: Boolean(course.feeConfirmed),
    p_fee_amount: course.feeAmount || '',
    p_eligibility_confirmed: Boolean(course.eligibilityConfirmed),
    p_eligibility_text: course.eligibilityText || '',
    p_emi_note: course.emiNote || '',
    p_source_url: course.sourceUrl || '',
    p_study_overview: course.studyOverview || '',
    p_specialisations: Array.isArray(course.specialisations) ? course.specialisations : [],
  });
  if (error) throw error;
  return data;
}

export async function setCoursePublishedDb(courseId, isPublished) {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
  if (!courseId) {
    throw new Error('Course ID is missing.');
  }
  const { data, error } = await supabase
    .from('courses')
    .update({ is_published: Boolean(isPublished), updated_at: new Date().toISOString() })
    .eq('id', courseId)
    .select('id, is_published')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCourseDb(courseId) {
  if (!isSupabaseConfigured || !courseId) return;
  if (Number(courseId) >= 1000000000000) return;
  const { error } = await supabase.from('courses').delete().eq('id', courseId);
  if (error) throw error;
}

export async function fetchTeamMembersDb() {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.from('team_members').select('*').order('id');
  if (error) throw error;
  return (data || []).map((m) => ({
    id: m.member_code || `USR-${m.id}`,
    dbId: m.id,
    name: m.name,
    email: m.email,
    role: m.role,
    active: Boolean(m.active),
    lastLogin: m.last_login ? new Date(m.last_login).toLocaleString('en-IN') : 'Today',
  }));
}

export async function upsertTeamMemberDb(member) {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('team_members')
    .upsert(
      {
        member_code: member.id,
        name: member.name,
        email: member.email,
        password_hash: 'managed_by_supabase_auth',
        role: member.role,
        active: Boolean(member.active),
      },
      { onConflict: 'email' }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function fetchCounsellorsDb() {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('counsellors')
    .select('*, counsellor_activity_logs(*)')
    .order('id');
  if (error) throw error;
  return (data || []).map((c) => ({
    id: c.counsellor_code || `CNS-${c.id}`,
    dbId: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone || '',
    status: c.status || 'Active',
    specialization: c.specialization || 'Online Degrees',
    shiftHours: c.shift_hours || '10:00 AM – 7:00 PM',
    dailyLeadCap: c.daily_lead_cap ?? 20,
    monthlyTarget: c.monthly_target ?? 15,
    baselineHandled: 0,
    baselineConverted: 0,
    baselineLost: 0,
    avgResponseMins: c.avg_response_mins ?? 10,
    callsAttemptedToday: c.calls_attempted_today ?? 0,
    callsConnectedToday: c.calls_connected_today ?? 0,
    talkTimeMinsToday: c.talk_time_mins_today ?? 0,
    proposalsSentToday: 0,
    baselineSlaPct: Number(c.baseline_sla_pct) || 100,
    qaRating: Number(c.qa_rating) || 4.5,
    activityLog: Array.isArray(c.counsellor_activity_logs)
      ? [...c.counsellor_activity_logs]
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .map((ev) => ({
            id: ev.id,
            time: new Date(ev.created_at).toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            type: ev.activity_type,
            text: ev.description,
            outcome: ev.outcome || '',
          }))
      : [],
  }));
}

export async function upsertCounsellorDb(c) {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('counsellors')
    .upsert(
      {
        counsellor_code: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone || '',
        status: c.status || 'Active',
        specialization: c.specialization || 'Online Degrees',
        shift_hours: c.shiftHours || '10:00 AM – 7:00 PM',
        daily_lead_cap: Number(c.dailyLeadCap) || 20,
        monthly_target: Number(c.monthlyTarget) || 15,
        avg_response_mins: Number(c.avgResponseMins) || 10,
        calls_attempted_today: Number(c.callsAttemptedToday) || 0,
        calls_connected_today: Number(c.callsConnectedToday) || 0,
        talk_time_mins_today: Number(c.talkTimeMinsToday) || 0,
        baseline_sla_pct: Number(c.baselineSlaPct) || 100,
        qa_rating: Number(c.qaRating) || 4.5,
      },
      { onConflict: 'email' }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function insertCounsellorActivityDb(counsellorName, entry) {
  if (!isSupabaseConfigured || !counsellorName) return;
  const { data: row } = await supabase
    .from('counsellors')
    .select('id')
    .eq('name', counsellorName)
    .maybeSingle();
  if (!row?.id) return;
  await supabase.from('counsellor_activity_logs').insert({
    counsellor_id: row.id,
    activity_type: entry.type || 'stage',
    description: entry.text,
    outcome: entry.outcome || '',
  });
}

export async function fetchEnquiriesDb() {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('student_enquiries')
    .select('*, counsellors(name)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((e) => ({
    id: e.id,
    student: e.student_name,
    phone: e.phone,
    email: e.email || '',
    timestamp: new Date(e.created_at).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }),
    course: e.course_name,
    university: e.university_name,
    triggerField: e.trigger_field,
    pageUrl: e.page_url || '/',
    status: e.status || 'Unread',
    source: e.source || 'Website Form',
    counsellor: e.counsellors?.name || 'Unassigned',
    question: e.question || '',
  }));
}

export async function insertEnquiryDb(enq) {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.functions.invoke('submit-public-form', {
    body: {
      formType: 'enquiry',
      student_name: enq.student || enq.name || 'Website Visitor',
      phone: enq.phone || '',
      email: enq.email || '',
      university_name: enq.university || 'Shortlist Pending',
      course_name: enq.course || enq.programme || 'Online Degree',
      trigger_field: enq.triggerField || enq.source || 'Counselling Request',
      page_url: enq.pageUrl || enq.page || '/',
      source: enq.source || 'Website Form',
      question: enq.question || enq.message || '',
      captchaToken: enq.captchaToken || '',
      website: enq.website || '',
    },
  });
  if (error || data?.error) {
    throw new Error(data?.error || error?.message || 'Unable to submit enquiry right now.');
  }
  return true;
}

export async function updateEnquiryDb(id, patch) {
  if (!isSupabaseConfigured || !id) return;
  let assignedId;
  if (patch.counsellor && patch.counsellor !== 'Unassigned') {
    const { data: cRow } = await supabase
      .from('counsellors')
      .select('id')
      .eq('name', patch.counsellor)
      .maybeSingle();
    assignedId = cRow?.id;
  }
  const dbPatch = {};
  if (patch.status) dbPatch.status = patch.status;
  if (assignedId) dbPatch.assigned_counsellor_id = assignedId;
  if (Object.keys(dbPatch).length > 0) {
    await supabase.from('student_enquiries').update(dbPatch).eq('id', id);
  }
}

export async function fetchLeadsDb() {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('crm_leads')
    .select('*, counsellors(name), lead_timeline_events(*)')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((l) => ({
    id: l.lead_code || `LD-${l.id}`,
    dbId: l.id,
    name: l.name,
    phone: l.phone,
    email: l.email || '',
    currentStatus: l.current_status || 'Student',
    targetDegree: l.target_degree || '',
    university: l.university_name || '',
    stage: l.stage || 'New Lead',
    lostReason: l.lost_reason || '',
    counsellor: l.counsellors?.name || 'Priya Sharma',
    source: l.source || 'Website Form',
    attribution: l.attribution || {},
    followUpAt: l.follow_up_at ? String(l.follow_up_at).slice(0, 16) : '',
    followUpWindow: l.follow_up_window || 'Today',
    optionsShared: Array.isArray(l.options_shared) ? l.options_shared : [],
    notes: l.notes || '',
    timeline: Array.isArray(l.lead_timeline_events)
      ? [...l.lead_timeline_events]
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .map((t) => ({
            id: t.id,
            type: t.event_type,
            text: t.description,
            time: new Date(t.created_at).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            }),
            by: t.actor_name,
          }))
      : [],
  }));
}

export async function upsertLeadDb(lead) {
  if (!isSupabaseConfigured || !lead?.id) return null;
  let counsellorId = null;
  if (lead.counsellor) {
    const { data: cRow } = await supabase
      .from('counsellors')
      .select('id')
      .eq('name', lead.counsellor)
      .maybeSingle();
    counsellorId = cRow?.id || null;
  }

  const { data, error } = await supabase
    .from('crm_leads')
    .upsert(
      {
        lead_code: lead.id,
        counsellor_id: counsellorId,
        name: lead.name,
        phone: lead.phone,
        email: lead.email || '',
        current_status: lead.currentStatus || 'Student',
        target_degree: lead.targetDegree || '',
        university_name: lead.university || '',
        stage: lead.stage || 'New Lead',
        lost_reason: lead.lostReason || '',
        source: lead.source || 'Website Form',
        attribution: lead.attribution || {},
        follow_up_at: lead.followUpAt ? new Date(lead.followUpAt).toISOString() : null,
        follow_up_window: lead.followUpWindow || 'Today',
        options_shared: lead.optionsShared || [],
        notes: lead.notes || '',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'lead_code' }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function insertLeadTimelineEventDb(leadCode, event) {
  if (!isSupabaseConfigured || !leadCode || !event) return;
  const { data: leadRow } = await supabase
    .from('crm_leads')
    .select('id')
    .eq('lead_code', leadCode)
    .maybeSingle();
  if (!leadRow?.id) return;
  await supabase.from('lead_timeline_events').insert({
    lead_id: leadRow.id,
    event_type: event.type || 'note',
    description: event.text,
    actor_name: event.by || 'Admin',
  });
}

export async function fetchPublicApprovedReviewsDb() {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('student_reviews')
    .select(
      'id, student_name, university_name, programme_name, relation, rating, review_body, verified_student, status, admin_reply, admin_reply_at, created_at'
    )
    .eq('status', 'Approved')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((r) => mapReviewFromDb(r, true));
}

export async function fetchAllReviewsAdminDb() {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('student_reviews')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((r) => mapReviewFromDb(r, false));
}

export async function submitPublicReviewDb(review) {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.functions.invoke('submit-public-form', {
    body: {
      formType: 'review',
      student_name: review.name,
      phone: review.phone || '',
      email: review.email || '',
      university_name: review.university,
      programme_name: review.programme || '',
      relation: review.relation || '',
      rating: Number(review.rating) || 5,
      review_body: review.body,
      id_doc_url: review.idDoc || '',
      captchaToken: review.captchaToken || '',
      website: review.website || '',
    },
  });
  if (error || data?.error) {
    throw new Error(data?.error || error?.message || 'Unable to submit review right now.');
  }
  return true;
}

export async function updateReviewModerationDb(id, patch) {
  if (!isSupabaseConfigured || !id) return;
  const dbPatch = {};
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.flaggedReason !== undefined) dbPatch.flagged_reason = patch.flaggedReason;
  if (patch.verified !== undefined) dbPatch.verified_student = Boolean(patch.verified);
  if (patch.idDoc !== undefined) dbPatch.id_doc_url = patch.idDoc;
  if (patch.body !== undefined) dbPatch.review_body = patch.body;
  if (patch.adminReply !== undefined) {
    dbPatch.admin_reply = patch.adminReply;
    dbPatch.admin_reply_at = patch.adminReply ? new Date().toISOString() : null;
  }
  await supabase.from('student_reviews').update(dbPatch).eq('id', id);
}

export async function deleteReviewDb(id) {
  if (!isSupabaseConfigured || !id) return;
  await supabase.from('student_reviews').delete().eq('id', id);
}

export async function fetchCmsContentDb() {
  if (!isSupabaseConfigured) return null;
  const [{ data: settings }, { data: faqs }] = await Promise.all([
    supabase.from('cms_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('cms_faqs').select('*').order('sort_order'),
  ]);
  if (!settings && (!faqs || faqs.length === 0)) return null;
  return {
    heroTitle: settings?.hero_title,
    heroSubtitle: settings?.hero_subtitle,
    showCounters: settings?.show_counters,
    counters: settings?.counters,
    globalNotice: settings?.global_notice,
    faqs: (faqs || []).map((f) => ({
      id: f.id,
      q: f.question,
      a: f.answer,
      published: Boolean(f.published),
    })),
  };
}

export async function saveCmsContentDb(content, { canEditSettings = true } = {}) {
  if (!isSupabaseConfigured) return;
  if (canEditSettings) {
    const { error: settingsErr } = await supabase.from('cms_settings').upsert({
      id: 1,
      hero_title: content.heroTitle,
      hero_subtitle: content.heroSubtitle,
      show_counters: Boolean(content.showCounters),
      counters: content.counters || {},
      global_notice: content.globalNotice,
      updated_at: new Date().toISOString(),
    });
    if (settingsErr) throw settingsErr;
  }
  if (Array.isArray(content.faqs)) {
    const { error: delErr } = await supabase.from('cms_faqs').delete().neq('id', 0);
    if (delErr) throw delErr;
    if (content.faqs.length > 0) {
      const { error: insErr } = await supabase.from('cms_faqs').insert(
        content.faqs.map((f, idx) => ({
          question: f.question ?? f.q,
          answer: f.answer ?? f.a,
          sort_order: idx + 1,
          published: Boolean(f.published),
        }))
      );
      if (insErr) throw insErr;
    }
  }
}

export async function seedSupabaseIfEmpty({
  universities,
  courses,
  teamMembers,
  counsellors,
  enquiries,
  leads,
  reviews,
}) {
  if (!isSupabaseConfigured) return false;
  const { count, error } = await supabase
    .from('universities')
    .select('id', { count: 'exact', head: true });
  if (error || (count ?? 0) > 0) return false;

  const { data: insertedUnis, error: uniErr } = await supabase
    .from('universities')
    .insert(universities.map(mapUniversityToDb))
    .select('id, name');
  if (uniErr) throw uniErr;

  const uniIdByName = new Map((insertedUnis || []).map((u) => [u.name, u.id]));

  const courseRows = courses
    .filter((c) => uniIdByName.has(c.university))
    .map((c) => ({
      university_id: uniIdByName.get(c.university),
      name: c.name,
      programme_type: c.type,
      session_year: c.session || '2026-27',
      duration_months: Number(c.duration) || 24,
      fee_confirmed: Boolean(c.feeConfirmed),
      fee_amount: c.feeAmount || '',
      eligibility_confirmed: Boolean(c.eligibilityConfirmed),
      eligibility_text: c.eligibilityText || '',
      emi_note: c.emiNote || '',
      source_url: c.sourceUrl || '',
      study_overview: c.studyOverview || '',
    }));
  if (courseRows.length > 0) {
    await supabase.from('courses').insert(courseRows);
  }

  for (const m of teamMembers) {
    await upsertTeamMemberDb(m);
  }
  for (const c of counsellors) {
    await upsertCounsellorDb(c);
  }
  for (const e of enquiries) {
    await insertEnquiryDb(e);
  }
  for (const l of leads) {
    await upsertLeadDb(l);
  }
  for (const r of reviews) {
    await supabase.from('student_reviews').insert({
      student_name: r.name,
      phone: r.phone || '',
      email: r.email || '',
      university_name: r.university,
      programme_name: r.programme || '',
      relation: r.relation || '',
      rating: Number(r.rating) || 5,
      review_body: r.body,
      id_doc_url: r.idDoc || '',
      verified_student: Boolean(r.verified),
      status: r.status || 'Approved',
      flagged_reason: r.flaggedReason || '',
      admin_reply: r.adminReply || '',
      admin_reply_at: r.adminReplyAt || null,
    });
  }
  return true;
}
