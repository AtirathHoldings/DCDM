export const COUNSELLORS_STORAGE_KEY = 'dc_admin_counsellors_v1';

export const CRM_STAGES = [
  'New Lead',
  'Contacted',
  'Interested',
  'Counselling Scheduled',
  'Follow Up',
  'Admission in Progress',
  'Converted',
  'Lost',
];

export function isAdminOrSuperAdmin(role) {
  if (!role) return false;
  return /\b(super\s*)?admin\b/i.test(String(role));
}

export function getAdminSessionUser() {
  try {
    const raw = sessionStorage.getItem('dc_admin_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.name) {
        return {
          name: parsed.name,
          email: parsed.email || 'aarav@degreechahiye.com',
          role: parsed.role || 'Admin / Super Admin',
        };
      }
    }
  } catch {
    // Fallback to default admin session profile
  }
  return {
    name: 'Aarav Deshmukh',
    email: 'aarav@degreechahiye.com',
    role: 'Admin / Super Admin',
  };
}

export const INITIAL_COUNSELLORS = [
  {
    id: 'CNS-01',
    name: 'Priya Sharma',
    email: 'priya@degreechahiye.com',
    phone: '+91 98201 11223',
    status: 'Active',
    specialization: 'Online MBA & M.Com',
    shiftHours: '9:30 AM – 6:30 PM',
    dailyLeadCap: 25,
    monthlyTarget: 20,
    baselineHandled: 40,
    baselineConverted: 16,
    baselineLost: 12,
    avgResponseMins: 7,
    callsAttemptedToday: 38,
    callsConnectedToday: 29,
    talkTimeMinsToday: 142,
    proposalsSentToday: 9,
    baselineSlaPct: 95,
    qaRating: 4.8,
    activityLog: [
      {
        id: 101,
        time: '11:42 AM',
        type: 'call',
        text: 'Connected 14m call with Aarav Mehta — shared Manipal vs Amity EMI & UGC-DEB 2026-27 notice.',
        outcome: 'Counselling Scheduled',
      },
      {
        id: 102,
        time: '10:55 AM',
        type: 'whatsapp',
        text: 'Sent IGNOU Online M.Com fee receipt confirmation & onboarding checklist to Kavya Iyer.',
        outcome: 'Converted',
      },
      {
        id: 103,
        time: '09:48 AM',
        type: 'qa',
        text: 'Manager QA audit: Strong objection handling on NAAC verification query.',
        outcome: 'Score 9/10',
      },
    ],
  },
  {
    id: 'CNS-02',
    name: 'Ananya Nair',
    email: 'ananya@degreechahiye.com',
    phone: '+91 98450 33445',
    status: 'Active',
    specialization: 'BBA, BCA & Tech Degrees',
    shiftHours: '10:00 AM – 7:00 PM',
    dailyLeadCap: 22,
    monthlyTarget: 18,
    baselineHandled: 35,
    baselineConverted: 12,
    baselineLost: 11,
    avgResponseMins: 11,
    callsAttemptedToday: 32,
    callsConnectedToday: 23,
    talkTimeMinsToday: 118,
    proposalsSentToday: 7,
    baselineSlaPct: 91,
    qaRating: 4.5,
    activityLog: [
      {
        id: 201,
        time: '12:05 PM',
        type: 'stage',
        text: 'Moved Rohan Kulkarni (NMIMS Online BBA) to Admission in Progress; waiting ABC ID.',
        outcome: 'Docs Verified',
      },
      {
        id: 202,
        time: '10:30 AM',
        type: 'call',
        text: 'Outbound call attempt (9m connected) with BBA Digital Marketing prospect.',
        outcome: 'Follow Up Set',
      },
    ],
  },
  {
    id: 'CNS-03',
    name: 'Rahul Verma',
    email: 'rahul@degreechahiye.com',
    phone: '+91 97112 55667',
    status: 'Active',
    specialization: 'MCA, M.Sc & Data Science',
    shiftHours: '10:00 AM – 7:00 PM',
    dailyLeadCap: 20,
    monthlyTarget: 15,
    baselineHandled: 32,
    baselineConverted: 7,
    baselineLost: 14,
    avgResponseMins: 24,
    callsAttemptedToday: 21,
    callsConnectedToday: 12,
    talkTimeMinsToday: 64,
    proposalsSentToday: 4,
    baselineSlaPct: 76,
    qaRating: 3.9,
    activityLog: [
      {
        id: 301,
        time: '11:15 AM',
        type: 'sla',
        text: 'SLA alert: First-response delay (>2h) on Sneha Reddy (Jain Online MCA Ask Counsellor).',
        outcome: 'Overdue',
      },
      {
        id: 302,
        time: '09:50 AM',
        type: 'call',
        text: 'Completed morning callback queue — 5 unanswered attempts logged.',
        outcome: 'Retry Scheduled',
      },
    ],
  },
  {
    id: 'CNS-04',
    name: 'Vikram Patel',
    email: 'vikram@degreechahiye.com',
    phone: '+91 96508 77889',
    status: 'Paused',
    specialization: 'UG Arts & Commerce (BA/BCom)',
    shiftHours: '10:30 AM – 7:30 PM',
    dailyLeadCap: 15,
    monthlyTarget: 12,
    baselineHandled: 28,
    baselineConverted: 3,
    baselineLost: 17,
    avgResponseMins: 39,
    callsAttemptedToday: 14,
    callsConnectedToday: 6,
    talkTimeMinsToday: 31,
    proposalsSentToday: 2,
    baselineSlaPct: 62,
    qaRating: 3.4,
    activityLog: [
      {
        id: 401,
        time: 'Yesterday',
        type: 'stage',
        text: 'Marked Mohit Chawla (LPU Online BCA) as Lost — Budget constraints.',
        outcome: 'Closed Lost',
      },
      {
        id: 402,
        time: '2 days ago',
        type: 'qa',
        text: 'QA audit flagged missed EMI explanation before fee objection.',
        outcome: 'Coaching Assigned',
      },
    ],
  },
];

export function loadStoredCounsellors() {
  try {
    const raw = localStorage.getItem(COUNSELLORS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to seed counsellors
  }
  return INITIAL_COUNSELLORS;
}

export function computeCounsellorMetrics(counsellor, leads = []) {
  const liveLeads = leads.filter((l) => l.counsellor === counsellor.name);
  const stageBreakdown = {};
  for (const st of CRM_STAGES) stageBreakdown[st] = 0;
  for (const lead of liveLeads) {
    if (stageBreakdown[lead.stage] !== undefined) {
      stageBreakdown[lead.stage] += 1;
    }
  }

  const liveConverted = stageBreakdown.Converted || 0;
  const liveLost = stageBreakdown.Lost || 0;
  const liveActive = liveLeads.length - liveConverted - liveLost;
  const liveOverdue = liveLeads.filter(
    (l) => l.followUpWindow === 'Overdue' && l.stage !== 'Converted' && l.stage !== 'Lost'
  ).length;

  const totalHandled = (counsellor.baselineHandled || 0) + liveLeads.length;
  const totalConverted = (counsellor.baselineConverted || 0) + liveConverted;
  const totalLost = (counsellor.baselineLost || 0) + liveLost;

  const closeRatio =
    totalHandled > 0 ? Math.round((totalConverted / totalHandled) * 1000) / 10 : 0;

  // 40% close ratio benchmarks at 100 pts on close-ratio subscore (60% weight)
  const closeRatioSubscore = Math.min(100, Math.round((closeRatio / 40) * 100));
  const slaPct = Math.max(
    0,
    Math.min(100, (counsellor.baselineSlaPct ?? 80) - liveOverdue * 8)
  );
  const connectRate =
    counsellor.callsAttemptedToday > 0
      ? Math.round((counsellor.callsConnectedToday / counsellor.callsAttemptedToday) * 100)
      : 70;
  const responseSpeedScore =
    counsellor.avgResponseMins <= 10
      ? 100
      : counsellor.avgResponseMins <= 20
      ? 85
      : counsellor.avgResponseMins <= 30
      ? 68
      : 48;
  const activitySubscore = Math.round(responseSpeedScore * 0.55 + connectRate * 0.45);

  const performanceScore = Math.round(
    closeRatioSubscore * 0.6 + slaPct * 0.2 + activitySubscore * 0.2
  );

  let grade = 'At Risk';
  let gradeStyle = 'bg-rose-50 text-rose-700 border-rose-200';
  if (performanceScore >= 88) {
    grade = 'A+ · Top Closer';
    gradeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (performanceScore >= 75) {
    grade = 'A · Strong';
    gradeStyle = 'bg-indigo-50 text-[#1C246B] border-indigo-200';
  } else if (performanceScore >= 58) {
    grade = 'B · Average';
    gradeStyle = 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
  } else if (performanceScore >= 42) {
    grade = 'C · Needs Coaching';
    gradeStyle = 'bg-orange-50 text-orange-700 border-orange-200';
  }

  return {
    liveLeads,
    stageBreakdown,
    liveConverted,
    liveLost,
    liveActive,
    liveOverdue,
    totalHandled,
    totalConverted,
    totalLost,
    closeRatio,
    closeRatioSubscore,
    slaPct,
    connectRate,
    activitySubscore,
    performanceScore,
    grade,
    gradeStyle,
  };
}
