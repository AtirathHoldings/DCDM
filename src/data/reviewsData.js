export const REVIEWS_STORAGE_KEY = 'dc_public_reviews_v1';

export const INITIAL_REVIEWS = [
  {
    id: 1001,
    name: 'Ritika Deshpande',
    phone: '+91 98234 11902',
    email: 'ritika.d@gmail.com',
    university: 'Manipal University Jaipur',
    programme: 'MBA · Finance',
    relation: 'Currently studying',
    rating: 5,
    body: 'Counsellor explained the UGC-DEB verification and total fee clearly before I paid anything. Weekend live classes and recorded LMS sessions fit well with my full-time banking job.',
    idDoc: '',
    verified: true,
    status: 'Approved',
    flaggedReason: '',
    adminReply:
      'Thank you for sharing your experience, Ritika! Always glad to help working professionals verify university entitlements transparently before enrolling.',
    adminReplyBy: 'Aarav Deshmukh',
    adminReplyAt: '2026-12-08T14:20:00.000Z',
    createdAt: '2026-12-08T10:15:00.000Z',
  },
  {
    id: 1002,
    name: 'Saurabh Tiwari',
    phone: '+91 97118 44210',
    email: 'saurabh.tiwari@outlook.com',
    university: 'Amity University',
    programme: 'MCA · AI & Data Science',
    relation: 'Enrolled recently (first semester)',
    rating: 4,
    body: 'Admission process was smooth and exam slot booking works online. LMS orientation took an extra couple of days, but counsellor followed up until my ID card was issued.',
    idDoc: '',
    verified: true,
    status: 'Approved',
    flaggedReason: '',
    adminReply: '',
    adminReplyBy: '',
    adminReplyAt: '',
    createdAt: '2026-12-09T09:30:00.000Z',
  },
  {
    id: 1003,
    name: 'Karan Malhotra',
    phone: '+91 99100 77821',
    email: 'karan.m99@yahoo.com',
    university: 'Jain University',
    programme: 'BBA',
    relation: 'Currently studying',
    rating: 4,
    body: 'Submitted my university ID for verification. Good curriculum coverage and transparent semester fee breakup with no hidden charges.',
    idDoc: '',
    verified: false,
    status: 'Pending',
    flaggedReason: '',
    adminReply: '',
    adminReplyBy: '',
    adminReplyAt: '',
    createdAt: '2026-12-10T06:45:00.000Z',
  },
  {
    id: 1004,
    name: 'Test User 99',
    phone: '+91 90000 00001',
    email: 'promo.blast@mailinator.com',
    university: 'Lovely Professional University',
    programme: 'MBA',
    relation: 'Currently studying',
    rating: 1,
    body: 'Total scam website fake degrees do not join!!! Visit our competitor portal instead for guaranteed placements.',
    idDoc: '',
    verified: false,
    status: 'Flagged',
    flaggedReason: 'Unverified 1-star promotional spam / suspected negative campaign',
    adminReply: '',
    adminReplyBy: '',
    adminReplyAt: '',
    createdAt: '2026-12-10T07:10:00.000Z',
  },
];

export function readStoredReviews() {
  try {
    const raw = localStorage.getItem(REVIEWS_STORAGE_KEY);
    if (raw === null) {
      localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(INITIAL_REVIEWS));
      return INITIAL_REVIEWS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_REVIEWS;
  } catch {
    return INITIAL_REVIEWS;
  }
}

export function saveStoredReviews(reviews) {
  try {
    localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(reviews.slice(0, 200)));
  } catch {
    // Ignore storage quota errors
  }
}
