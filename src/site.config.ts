// Edit this file to change your name, intro text and links.
export const site = {
  name: 'Aarush Patil',
  initials: 'AP',
  tagline: 'Engineering and Economics',
  intro:
    'I build hardware and software, and I study markets. This is a running log of what I’m working on — projects, models and investment write-ups.',
  email: 'patilsaarush@gmail.com',
  links: [
    { label: 'GitHub', url: 'https://github.com/sugaarush1' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/aarush-patil-585257310/' },
  ],
  sections: {
    engineering: {
      title: 'Engineering',
      tagline: 'Engineering',
      navLabel: 'Projects',
      dek: 'Robotics, embedded systems, CAD and software — what I built, how it works, and what I learned.',
    },
    economics: {
      title: 'Economics',
      tagline: 'Economics',
      navLabel: 'Work',
      dek: 'Quantitative tools I’ve built and the investment theses behind the companies I follow.',
    },
  },
  economicsCategories: {
    technical: { label: 'Technical Projects', path: 'technical' },
    thesis: { label: 'Theses & Write-ups', path: 'theses' },
  },
} as const;
