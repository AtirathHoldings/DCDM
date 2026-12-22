import { buildAdminUniversities, buildAdminCourses } from './catalogAdapter';
import { INITIAL_LEADS } from './initialLeads';

export const STORAGE_KEYS = {
  universities: 'dc_admin_universities_v1',
  courses: 'dc_admin_courses_v1',
  enquiries: 'dc_admin_enquiries_v1',
  leads: 'dc_admin_leads_v1',
  team: 'dc_admin_team_v1',
};

export const ROLES = ['Super Admin', 'Admin', 'Counsellor', 'Digital / Content Editor'];

export const INITIAL_ENQUIRIES = [
  {
    id: 1,
    student: 'Ananya Verma',
    phone: '+91 98765 43210',
    email: 'ananya.verma@gmail.com',
    timestamp: '10 mins ago',
    course: 'MBA – International Business',
    university: 'Amity University',
    triggerField: 'Eligibility Summary ("Ask counsellor")',
    pageUrl: '/courses/mba-international-business',
    status: 'Unread',
    source: 'Ask counsellor',
    counsellor: 'Unassigned',
    question:
      'I have 48% in B.Com with 2 years of work experience. Am I eligible for the 2026-27 MBA International Business batch?',
  },
  {
    id: 2,
    student: 'Rohan Kulkarni',
    phone: '+91 98112 33445',
    email: 'rohan.k@yahoo.com',
    timestamp: '42 mins ago',
    course: 'BBA – Digital Marketing',
    university: 'NMIMS CDOE',
    triggerField: 'Total Fee ("Ask counsellor")',
    pageUrl: '/courses/bba-digital-marketing',
    status: 'Unread',
    source: 'Ask counsellor',
    counsellor: 'Priya Sharma',
    question:
      'Please share the semester-wise fee breakdown and whether exam fees are included.',
  },
  {
    id: 3,
    student: 'Sneha Patel',
    phone: '+91 97234 55678',
    email: 'sneha.patel@outlook.com',
    timestamp: '2 hours ago',
    course: 'MCA – Cloud & AI Systems',
    university: 'Manipal University Jaipur',
    triggerField: 'General Enquiry Form',
    pageUrl: '/universities/manipal-university-jaipur',
    status: 'Reviewed',
    source: 'Website Form',
    counsellor: 'Rahul Verma',
    question:
      'Is this MCA degree valid for government IT jobs and PSU exams?',
  },
  {
    id: 4,
    student: 'Vikram Singh',
    phone: '+91 99100 77889',
    email: 'vikram.s@gmail.com',
    timestamp: 'Yesterday',
    course: 'B.Com – Honours in Accounting',
    university: 'Jain University',
    triggerField: 'Total Fee ("Ask counsellor")',
    pageUrl: '/courses/bcom-honours-accounting',
    status: 'Converted',
    source: 'Ask counsellor',
    counsellor: 'Ananya Nair',
    question: 'Looking for EMI options for the 3-year B.Com Honours programme.',
  },
];

export const INITIAL_TEAM_MEMBERS = [
  {
    id: 'USR-01',
    name: 'Aarav Deshmukh',
    email: 'aarav@degreechahiye.com',
    role: 'Admin / Super Admin',
    active: true,
    lastLogin: 'Today, 10:14 AM',
  },
  {
    id: 'USR-02',
    name: 'Priya Sharma',
    email: 'priya@degreechahiye.com',
    role: 'Counsellor',
    active: true,
    lastLogin: 'Today, 09:45 AM',
  },
  {
    id: 'USR-03',
    name: 'Ananya Nair',
    email: 'ananya@degreechahiye.com',
    role: 'Counsellor',
    active: true,
    lastLogin: 'Today, 11:10 AM',
  },
  {
    id: 'USR-04',
    name: 'Rahul Verma',
    email: 'rahul@degreechahiye.com',
    role: 'Counsellor',
    active: true,
    lastLogin: 'Yesterday, 6:30 PM',
  },
  {
    id: 'USR-05',
    name: 'Neha Kulkarni',
    email: 'neha@degreechahiye.com',
    role: 'Digital / Content Editor',
    active: true,
    lastLogin: '2 days ago',
  },
  {
    id: 'USR-06',
    name: 'Vikram Patel',
    email: 'vikram@degreechahiye.com',
    role: 'Counsellor',
    active: false,
    lastLogin: '12 days ago',
  },
];

function readArray(key, fallbackFactory) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to seed data
  }
  return typeof fallbackFactory === 'function' ? fallbackFactory() : fallbackFactory;
}

export function loadStoredUniversities() {
  return readArray(STORAGE_KEYS.universities, buildAdminUniversities);
}

export function loadStoredCourses() {
  return readArray(STORAGE_KEYS.courses, buildAdminCourses);
}

export function loadStoredEnquiries() {
  return readArray(STORAGE_KEYS.enquiries, INITIAL_ENQUIRIES);
}

export function loadStoredLeads() {
  return readArray(STORAGE_KEYS.leads, INITIAL_LEADS);
}

export function loadStoredTeamMembers() {
  return readArray(STORAGE_KEYS.team, INITIAL_TEAM_MEMBERS);
}

export function saveStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}
