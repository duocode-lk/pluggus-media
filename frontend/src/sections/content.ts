/** "How it works" steps for each audience (home page tabs and the About page). */
export const HOW_IT_WORKS = {
  seekers: {
    label: 'Job seekers',
    steps: [
      [
        'Find a job',
        'Browse the board, or follow our WhatsApp groups and Facebook Page for new openings.',
      ],
      ['Apply in minutes', 'Send your details and CV here, or message us on WhatsApp.'],
      [
        'Get briefed and start',
        'We confirm the shift, explain the job and stay in touch until it ends.',
      ],
    ],
  },
  employers: {
    label: 'Employers',
    steps: [
      ['Send your vacancy', 'Use the company form, or call us with the role and requirements.'],
      ['Receive a shortlist', 'We screen candidates and send the best matches within days.'],
      ['Hire with confidence', 'You interview and choose; we follow up after the placement.'],
    ],
  },
  brands: {
    label: 'Brands',
    steps: [
      ['Share your brief', 'Product, dates, locations and the promoters or event you need.'],
      ['Approve the plan', 'A clear quotation with staffing, schedule and deliverables.'],
      ['We run it', 'Staff briefed, attendance tracked, and a report when it is done.'],
    ],
  },
} as const;
