import type {
  CompanyKind,
  JobStatus,
  JobType,
  PayBasis,
  Role,
  ServiceNeed,
  RequestStatus,
  SenderType,
  MessageStatus,
  WorkingDays,
} from '../generated/prisma/enums.js';

/** Everything here is sample data: 555 phone numbers, example.com emails, "Sample …" companies. */

export const STAFF: { key: string; name: string; email: string; role: Role; phone: string }[] = [
  {
    key: 'owner',
    name: 'Dilini Owner',
    email: 'owner@demo.pluggus.lk',
    role: 'OWNER',
    phone: '+94775550001',
  },
  {
    key: 'manager',
    name: 'Ruwan Manager',
    email: 'manager@demo.pluggus.lk',
    role: 'MANAGER',
    phone: '+94775550002',
  },
  {
    key: 'recruiter',
    name: 'Fathima Recruiter',
    email: 'recruiter@demo.pluggus.lk',
    role: 'RECRUITER',
    phone: '+94775550003',
  },
  {
    key: 'coordinator',
    name: 'Kasun Coordinator',
    email: 'coordinator@demo.pluggus.lk',
    role: 'COORDINATOR',
    phone: '+94775550004',
  },
];

export const COMPANIES: {
  key: string;
  name: string;
  kind: CompanyKind;
  industry: string;
  district: string;
  contacts: { name: string; role: string; phone: string; email: string }[];
}[] = [
  {
    key: 'beverages',
    name: 'Sample Beverages (Pvt) Ltd',
    kind: 'CLIENT',
    industry: 'Food and beverage',
    district: 'Colombo',
    contacts: [
      {
        name: 'Ishara Brand',
        role: 'Brand manager',
        phone: '+94115550101',
        email: 'brand@beverages.example.com',
      },
    ],
  },
  {
    key: 'telecom',
    name: 'Sample Telecom Retail (Pvt) Ltd',
    kind: 'EMPLOYER',
    industry: 'Telecommunications',
    district: 'Colombo',
    contacts: [
      {
        name: 'Nuwan HR',
        role: 'HR executive',
        phone: '+94115550102',
        email: 'hr@telecom.example.com',
      },
    ],
  },
  {
    key: 'events',
    name: 'Sample Conferences (Pvt) Ltd',
    kind: 'CLIENT',
    industry: 'Events and conferences',
    district: 'Colombo',
    contacts: [
      {
        name: 'Shalini Events',
        role: 'Event lead',
        phone: '+94115550103',
        email: 'events@conferences.example.com',
      },
    ],
  },
  {
    key: 'fashion',
    name: 'Sample Fashion Stores (Pvt) Ltd',
    kind: 'BOTH',
    industry: 'Retail',
    district: 'Kandy',
    contacts: [
      {
        name: 'Amali Stores',
        role: 'Area manager',
        phone: '+94815550104',
        email: 'stores@fashion.example.com',
      },
      {
        name: 'Roshan Accounts',
        role: 'Accounts',
        phone: '+94815550105',
        email: 'accounts@fashion.example.com',
      },
    ],
  },
  {
    key: 'wallet',
    name: 'Sample Digital Wallet (Pvt) Ltd',
    kind: 'CLIENT',
    industry: 'Fintech',
    district: 'Colombo',
    contacts: [
      {
        name: 'Tharindu Growth',
        role: 'Growth manager',
        phone: '+94115550106',
        email: 'growth@wallet.example.com',
      },
    ],
  },
  {
    key: 'agency',
    name: 'Sample Creative Agency (Pvt) Ltd',
    kind: 'EMPLOYER',
    industry: 'Advertising',
    district: 'Gampaha',
    contacts: [
      {
        name: 'Menaka Studio',
        role: 'Studio head',
        phone: '+94335550107',
        email: 'studio@agency.example.com',
      },
    ],
  },
  {
    key: 'logistics',
    name: 'Sample Logistics (Pvt) Ltd',
    kind: 'BOTH',
    industry: 'Logistics',
    district: 'Gampaha',
    contacts: [
      {
        name: 'Priyantha Ops',
        role: 'Operations',
        phone: '+94315550108',
        email: 'ops@logistics.example.com',
      },
    ],
  },
  {
    key: 'electronics',
    name: 'Sample Electronics (Pvt) Ltd',
    kind: 'CLIENT',
    industry: 'Consumer electronics',
    district: 'Galle',
    contacts: [
      {
        name: 'Dinesh Marketing',
        role: 'Marketing',
        phone: '+94915550109',
        email: 'marketing@electronics.example.com',
      },
    ],
  },
];

export interface SeedJob {
  slug: string;
  title: string;
  company: string;
  type: JobType;
  district: string;
  siteAddress?: string;
  /** Days from today; null = no date. */
  start: number | null;
  end: number | null;
  workingDays: WorkingDays;
  customDays?: number[];
  shift?: [string, string];
  peoplePerDay?: number;
  payBasis: PayBasis;
  payRate: number;
  clientRate?: number;
  closing?: number;
  status: JobStatus;
  featured?: boolean;
  owner: string;
  /** How many people to assign (confirmed) and keep on standby; defaults to peoplePerDay and 1. */
  confirmed?: number;
  standby?: number;
  description: string;
  requirements?: string;
}

export const JOBS: SeedJob[] = [
  {
    slug: 'brand-promoter-supermarket-sampling-s01',
    title: 'Brand promoter, supermarket sampling',
    company: 'beverages',
    type: 'PROMOTION',
    district: 'Colombo',
    siteAddress: 'Sample Supermarket, Union Place, Colombo 02',
    start: -2,
    end: 1,
    workingDays: 'EVERY_DAY',
    shift: ['10:00', '18:00'],
    peoplePerDay: 4,
    payBasis: 'PER_DAY',
    payRate: 3500,
    clientRate: 5500,
    closing: 0,
    status: 'OPEN',
    featured: true,
    owner: 'coordinator',
    confirmed: 3,
    standby: 2,
    description:
      'Offer tastings of a new fruit drink to shoppers, explain the launch offer and keep the stand tidy. Full briefing and branded T-shirt provided.',
    requirements:
      'Friendly and confident with customers. Sinhala and English. Standing for most of the shift.',
  },
  {
    slug: 'customer-service-executive-s02',
    title: 'Customer service executive',
    company: 'telecom',
    type: 'PERMANENT',
    district: 'Colombo',
    start: null,
    end: null,
    workingDays: 'WEEKDAYS',
    payBasis: 'PER_MONTH',
    payRate: 65000,
    closing: 21,
    status: 'OPEN',
    featured: true,
    owner: 'recruiter',
    description:
      'Help walk-in customers with connections, devices and bill payments at a busy Colombo showroom. Monday to Friday with one Saturday a month.',
    requirements:
      'A/L qualified. At least 1 year of customer-facing experience. Good spoken English.',
  },
  {
    slug: 'event-usher-and-registration-staff-s03',
    title: 'Event usher and registration staff',
    company: 'events',
    type: 'EVENT',
    district: 'Colombo',
    siteAddress: 'Sample Convention Centre, Colombo 07',
    start: 0,
    end: 0,
    workingDays: 'EVERY_DAY',
    shift: ['07:00', '16:00'],
    peoplePerDay: 6,
    payBasis: 'PER_DAY',
    payRate: 4000,
    clientRate: 6500,
    status: 'FILLED',
    featured: true,
    owner: 'coordinator',
    description:
      'Welcome delegates at a corporate conference, run the registration desk and guide guests to the halls.',
    requirements: 'Smart formal dress (black and white). Good English. Punctual.',
  },
  {
    slug: 'weekend-cashier-fashion-store-s04',
    title: 'Weekend cashier, fashion store',
    company: 'fashion',
    type: 'PART_TIME',
    district: 'Kandy',
    siteAddress: 'Sample Fashion, Dalada Veediya, Kandy',
    start: -14,
    end: 15,
    workingDays: 'WEEKENDS',
    shift: ['09:00', '17:00'],
    peoplePerDay: 2,
    payBasis: 'PER_HOUR',
    payRate: 450,
    clientRate: 700,
    closing: 3,
    status: 'OPEN',
    owner: 'coordinator',
    description:
      'Run the till and help customers on Saturdays and Sundays during the festive season.',
    requirements: 'Comfortable with cash and card machines. Training given on day one.',
  },
  {
    slug: 'roadshow-promoter-mobile-wallet-s05',
    title: 'Roadshow promoter, mobile wallet app',
    company: 'wallet',
    type: 'PROMOTION',
    district: 'Island-wide',
    start: 5,
    end: 11,
    workingDays: 'EVERY_DAY',
    shift: ['09:00', '17:00'],
    peoplePerDay: 5,
    payBasis: 'PER_DAY',
    payRate: 4500,
    clientRate: 7000,
    closing: 3,
    status: 'OPEN',
    featured: true,
    owner: 'coordinator',
    confirmed: 3,
    standby: 1,
    description:
      'Travel with our roadshow team and help people sign up for a mobile wallet app. Travel and meals covered.',
    requirements: 'Own smartphone. Happy to travel for a week. Sinhala or Tamil plus some English.',
  },
  {
    slug: 'junior-graphic-designer-s06',
    title: 'Junior graphic designer',
    company: 'agency',
    type: 'PERMANENT',
    district: 'Gampaha',
    start: null,
    end: null,
    workingDays: 'WEEKDAYS',
    payBasis: 'PER_MONTH',
    payRate: 80000,
    closing: 28,
    status: 'OPEN',
    owner: 'recruiter',
    description: 'Design social media posts, print ads and presentations for agency clients.',
    requirements:
      'Portfolio required. Adobe Illustrator and Photoshop. Diploma or degree in design preferred.',
  },
  {
    slug: 'warehouse-packing-assistant-s07',
    title: 'Warehouse packing assistant',
    company: 'logistics',
    type: 'PART_TIME',
    district: 'Gampaha',
    siteAddress: 'Sample Logistics, Negombo Road, Wattala',
    start: -12,
    end: -6,
    workingDays: 'EVERY_DAY',
    shift: ['08:00', '16:00'],
    peoplePerDay: 5,
    payBasis: 'PER_DAY',
    payRate: 3000,
    clientRate: 4500,
    status: 'COMPLETED',
    owner: 'coordinator',
    description: 'Pick, pack and label online orders during a seasonal sale week.',
    requirements: 'Able to lift light boxes. Safety shoes preferred.',
  },
  {
    slug: 'product-launch-hosts-s08',
    title: 'Product launch hosts',
    company: 'electronics',
    type: 'EVENT',
    district: 'Galle',
    siteAddress: 'Sample Hotel ballroom, Galle',
    start: 12,
    end: 12,
    workingDays: 'EVERY_DAY',
    shift: ['15:00', '22:00'],
    peoplePerDay: 4,
    payBasis: 'PER_DAY',
    payRate: 5000,
    clientRate: 8000,
    closing: 8,
    status: 'OPEN',
    owner: 'coordinator',
    confirmed: 1,
    standby: 0,
    description:
      'Host guests at an evening launch of a new phone range: welcome, demo stations and gift bags.',
    requirements: 'Confident speaker. Good English. Smart evening wear.',
  },
  {
    slug: 'in-store-tea-sampling-s09',
    title: 'In-store tea sampling',
    company: 'beverages',
    type: 'PROMOTION',
    district: 'Kandy',
    siteAddress: 'Sample Supermarket, Peradeniya Road, Kandy',
    start: -20,
    end: 9,
    workingDays: 'EVERY_DAY',
    shift: ['10:00', '18:00'],
    peoplePerDay: 3,
    payBasis: 'PER_DAY',
    payRate: 3200,
    clientRate: 5000,
    status: 'OPEN',
    owner: 'coordinator',
    description: 'Serve tea samples and promote a premium tea range for a month-long campaign.',
    requirements: 'Neat appearance. Sinhala required; English helpful.',
  },
  {
    slug: 'campus-festival-crew-s10',
    title: 'Campus festival crew',
    company: 'events',
    type: 'EVENT',
    district: 'Colombo',
    siteAddress: 'Sample University grounds, Colombo 03',
    start: -6,
    end: -4,
    workingDays: 'EVERY_DAY',
    shift: ['11:00', '20:00'],
    peoplePerDay: 4,
    payBasis: 'PER_DAY',
    payRate: 3800,
    clientRate: 6000,
    status: 'COMPLETED',
    owner: 'coordinator',
    description: 'Set up stalls, manage queues and help with games at a three-day campus festival.',
    requirements: 'Energetic, good with crowds.',
  },
  {
    slug: 'data-entry-assistant-evenings-s11',
    title: 'Data entry assistant (evenings)',
    company: 'logistics',
    type: 'PART_TIME',
    district: 'Colombo',
    start: -7,
    end: null,
    workingDays: 'WEEKDAYS',
    shift: ['17:30', '21:00'],
    peoplePerDay: 2,
    payBasis: 'PER_HOUR',
    payRate: 400,
    clientRate: 650,
    status: 'OPEN',
    owner: 'coordinator',
    confirmed: 1,
    standby: 1,
    description: 'Enter delivery records into the company system on weekday evenings. Ongoing.',
    requirements: 'Typing speed 30+ words a minute. Basic Excel.',
  },
  {
    slug: 'exhibition-stall-promoters-s12',
    title: 'Exhibition stall promoters',
    company: 'electronics',
    type: 'PROMOTION',
    district: 'Galle',
    siteAddress: 'Sample Exhibition Hall, Galle',
    start: null,
    end: null,
    workingDays: 'CUSTOM',
    customDays: [-1, 0, 3],
    shift: ['09:00', '18:00'],
    peoplePerDay: 5,
    payBasis: 'FIXED',
    payRate: 12000,
    clientRate: 18000,
    status: 'OPEN',
    owner: 'coordinator',
    confirmed: 2,
    standby: 1,
    description:
      'Demonstrate smart TVs and sound systems at a trade exhibition on three selected days. Fixed fee for all three days.',
    requirements: 'Interest in electronics. Good English.',
  },
  {
    slug: 'sales-representative-s13',
    title: 'Sales representative',
    company: 'fashion',
    type: 'PERMANENT',
    district: 'Kurunegala',
    start: null,
    end: null,
    workingDays: 'WEEKDAYS',
    payBasis: 'PER_MONTH',
    payRate: 55000,
    status: 'DRAFT',
    owner: 'recruiter',
    description:
      'Visit retail partners in the North Western Province and grow orders for a clothing brand.',
    requirements: 'Motorcycle licence. Sales experience preferred.',
  },
  {
    slug: 'banquet-service-staff-s14',
    title: 'Banquet service staff',
    company: 'events',
    type: 'PART_TIME',
    district: 'Jaffna',
    siteAddress: 'Sample Hotel, Jaffna',
    start: -3,
    end: -3,
    workingDays: 'EVERY_DAY',
    shift: ['16:00', '23:00'],
    peoplePerDay: 4,
    payBasis: 'PER_HOUR',
    payRate: 450,
    clientRate: 700,
    status: 'COMPLETED',
    owner: 'coordinator',
    description: 'Serve guests at a wedding reception banquet.',
    requirements: 'Previous hotel or banquet experience preferred. Tamil required.',
  },
  {
    slug: 'app-sign-up-drive-jaffna-s15',
    title: 'App sign-up drive',
    company: 'wallet',
    type: 'PROMOTION',
    district: 'Jaffna',
    start: 20,
    end: 26,
    workingDays: 'EVERY_DAY',
    shift: ['09:00', '17:00'],
    peoplePerDay: 3,
    payBasis: 'PER_DAY',
    payRate: 4000,
    clientRate: 6200,
    closing: -1,
    status: 'CLOSED',
    owner: 'coordinator',
    confirmed: 0,
    standby: 0,
    description:
      'Help shoppers download and register for a mobile wallet app at Jaffna town centre.',
    requirements: 'Tamil required; Sinhala or English helpful.',
  },
];

export const DISTRICT_WEIGHTS: Record<string, number> = {
  Colombo: 14,
  Gampaha: 10,
  Kandy: 9,
  Kalutara: 5,
  Galle: 6,
  Kurunegala: 5,
  Matara: 4,
  Jaffna: 5,
  Ratnapura: 1,
  Anuradhapura: 1,
};

export const FIRST_NAMES = {
  FEMALE: [
    'Nimesha',
    'Sajini',
    'Tharushi',
    'Dilhani',
    'Kavindi',
    'Hiruni',
    'Sachini',
    'Ayesha',
    'Fathima',
    'Shalini',
    'Priya',
    'Nadeesha',
    'Ishara',
    'Methmi',
    'Anjali',
    'Rukshana',
  ],
  MALE: [
    'Dilan',
    'Kavin',
    'Nuwan',
    'Sahan',
    'Ravindu',
    'Tharindu',
    'Kasun',
    'Pasindu',
    'Imran',
    'Arun',
    'Suresh',
    'Chamod',
    'Yasiru',
    'Rizwan',
    'Dinuka',
    'Lahiru',
  ],
};
export const TAMIL_FIRST_NAMES = {
  FEMALE: ['Thulasi', 'Kavitha', 'Nirosha', 'Vithya', 'Mathumitha'],
  MALE: ['Kajan', 'Sivakumar', 'Thanushan', 'Pirathees', 'Vithushan'],
};
export const LAST_NAMES = [
  'Perera',
  'Fernando',
  'Silva',
  'Jayasinghe',
  'Wickramasinghe',
  'Bandara',
  'Rajapaksha',
  'Gunawardena',
  'Dissanayake',
  'Herath',
  'Kumara',
  'Mohamed',
  'Rizvi',
  'Senanayake',
  'Ekanayake',
  'Wijesinghe',
];
export const TAMIL_LAST_NAMES = [
  'Sivarajah',
  'Kanagaratnam',
  'Thevarajah',
  'Selvakumar',
  'Nadarajah',
];

export const EXPERIENCE = [
  'Promotions for a soft drink brand at supermarkets.',
  'Event ushering at weddings and conferences.',
  'Retail sales assistant during school holidays.',
  'Customer service in a call centre for six months.',
  'Campus event volunteer and MC.',
  null,
];

export const SETTINGS: Record<string, unknown> = {
  contact: {
    phone: '+94115550100',
    // Pluggus Media's real job-vacancy line, given by the owner (not a sample number).
    jobsPhone: '+94783379901',
    // WhatsApp click-to-chat goes to the same real job-vacancy line.
    whatsapp: '+94783379901',
    email: 'hello@example.com',
    officeHours: 'Mon – Sat, 9 am – 6 pm',
    address: 'Colombo, Sri Lanka',
  },
  social: {
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    tiktok: 'https://tiktok.com',
    linkedin: 'https://linkedin.com',
  },
  facebookPage: { pageId: '', pageName: 'Pluggus Media (sample)' },
  payDefaults: { PER_DAY: 3500, PER_HOUR: 450, PER_MONTH: 60000, clientMarkupPercent: 55 },
  privacyNotice: {
    updated: 'December 2026',
    text: [
      '## Who we are',
      'Pluggus Media is a recruitment, promotional staffing, events and advertising company in Sri Lanka. This notice explains how we use the personal data you give us through this website, WhatsApp and our staff.',
      '## What we collect',
      'Your name, phone number, email, district, date of birth, availability, interests, languages and experience; a CV or photo if you choose to upload one; and, if you work with us, the shifts you are given, your attendance and what you are paid.',
      '## Why we use it',
      'To match you with jobs, promotions and events; to contact you about them; to manage shifts, attendance and pay; and to answer company requests and messages. We only share your details with an employer or client for a job you have applied to or agreed to work on.',
      '## How long we keep it',
      'For as long as you want to hear about work from us. Ask us to delete your data at any time; we keep only the attendance and pay totals we must keep by law.',
      '## Your rights',
      'Under the Personal Data Protection Act No. 9 of 2022 you can ask to see, correct or delete your data, or withdraw consent. Contact us using the details on the Contact page.',
      '_This is a sample notice for the demo. Pluggus Media will publish its final wording before collecting real data._',
    ].join('\n\n'),
  },
};

export const REQUESTS: {
  company?: string;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  need: ServiceNeed;
  roleTitle?: string;
  positions?: number;
  start?: number;
  end?: number;
  budgetRange?: string;
  district: string;
  detail: string;
  status: RequestStatus;
  assignee?: string;
  daysAgo: number;
}[] = [
  {
    company: 'events',
    companyName: 'Sample Conferences (Pvt) Ltd',
    contactName: 'Shalini Events',
    phone: '+94115550103',
    email: 'events@conferences.example.com',
    need: 'EVENT',
    start: 30,
    end: 31,
    budgetRange: 'LKR 500,000 – 1,500,000',
    district: 'Colombo',
    detail: 'Product launch for 200 guests with ushers, MC and stage crew.',
    status: 'CONTACTED',
    assignee: 'manager',
    daysAgo: 4,
  },
  {
    companyName: 'Sample Hardware Stores (Pvt) Ltd',
    contactName: 'Mahesh Owner',
    phone: '+94375550111',
    email: 'owner@hardware.example.com',
    need: 'PERMANENT_STAFF',
    roleTitle: 'Store keeper',
    positions: 2,
    district: 'Kurunegala',
    detail:
      'Two store keepers for a new branch. O/L minimum, experience with stock software preferred.',
    status: 'NEW',
    daysAgo: 1,
  },
  {
    company: 'beverages',
    companyName: 'Sample Beverages (Pvt) Ltd',
    contactName: 'Ishara Brand',
    phone: '+94115550101',
    email: 'brand@beverages.example.com',
    need: 'PROMOTION',
    start: 14,
    end: 27,
    budgetRange: 'LKR 100,000 – 500,000',
    district: 'Galle',
    detail: 'Two-week sampling campaign in 3 supermarkets, 2 promoters per store.',
    status: 'QUOTED',
    assignee: 'manager',
    daysAgo: 6,
  },
  {
    companyName: 'Sample Resorts (Pvt) Ltd',
    contactName: 'Anushka Front Office',
    phone: '+94475550112',
    email: 'fo@resorts.example.com',
    need: 'PART_TIME_STAFF',
    roleTitle: 'Banquet waiters',
    positions: 8,
    start: 10,
    district: 'Hambantota',
    detail: 'Eight banquet waiters for the festive season weekends.',
    status: 'NEW',
    daysAgo: 0,
  },
  {
    company: 'electronics',
    companyName: 'Sample Electronics (Pvt) Ltd',
    contactName: 'Dinesh Marketing',
    phone: '+94915550109',
    email: 'marketing@electronics.example.com',
    need: 'ADVERTISING',
    budgetRange: 'Not sure yet',
    district: 'Island-wide',
    detail: 'Social media and on-ground campaign for a new TV range in January.',
    status: 'WON',
    assignee: 'manager',
    daysAgo: 12,
  },
];

export const MESSAGES: {
  name: string;
  contact: string;
  senderType: SenderType;
  body: string;
  status: MessageStatus;
  daysAgo: number;
}[] = [
  {
    name: 'Ayesha M.',
    contact: '+94755550190',
    senderType: 'JOB_SEEKER',
    body: 'Are there weekend jobs in Kandy?',
    status: 'NEW',
    daysAgo: 0,
  },
  {
    name: 'Kajan S.',
    contact: 'kajan.s@example.com',
    senderType: 'JOB_SEEKER',
    body: 'I registered last week. When will I hear about promotions in Jaffna?',
    status: 'NEW',
    daysAgo: 1,
  },
  {
    name: 'Sample Cafe',
    contact: 'manager@cafe.example.com',
    senderType: 'EMPLOYER',
    body: 'Do you supply baristas for a month?',
    status: 'REPLIED',
    daysAgo: 3,
  },
  {
    name: 'R. Silva',
    contact: '+94115550120',
    senderType: 'CLIENT',
    body: 'Please call me about an event in March.',
    status: 'CLOSED',
    daysAgo: 9,
  },
  {
    name: 'Hiruni P.',
    contact: '+94715550191',
    senderType: 'OTHER',
    body: 'Can I change the phone number on my registration?',
    status: 'NEW',
    daysAgo: 2,
  },
];

export const NOTES = [
  'Very good with customers, client asked for her again.',
  'Prefers weekend shifts only.',
  'Called twice, no answer. Try WhatsApp.',
  'Brought own transport to the roadshow.',
];
