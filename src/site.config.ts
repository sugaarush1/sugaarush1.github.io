// Edit this file to change your name, intro text and links.
export const site = {
  name: 'Your Name',
  initials: 'YN',
  tagline: 'Engineer & investor',
  intro:
    'I build hardware and software, and I study markets. This is a running log of what I’m working on — projects, models and investment write-ups.',
  email: 'you@example.com',
  links: [
    { label: 'GitHub', url: 'https://github.com/' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/' },
  ],
  sections: {
    engineering: {
      title: 'Engineering',
      dek: 'Robotics, embedded systems, CAD and software — what I built, how it works, and what I learned.',
    },
    finance: {
      title: 'Finance',
      dek: 'Quantitative tools I’ve built and the investment theses behind the companies I follow.',
    },
  },
  financeCategories: {
    technical: { label: 'Technical Projects', path: 'technical' },
    thesis: { label: 'Theses & Write-ups', path: 'theses' },
  },
} as const;
