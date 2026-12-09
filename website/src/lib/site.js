// One place for the facts the whole site repeats.
export const SITE = {
  name: 'EduXFair',
  tagline: 'One passport. Every education fair.',
  supportEmail: 'support@educationfair.com.ng',
  partnersEmail: 'support@educationfair.com.ng',
  domain: 'educationfair.com.ng',
  // Store links for the download badges. An empty URL makes its badge say
  // "Coming soon" and point at the download section instead.
  // iOS is in TestFlight beta for now: when the App Store listing is live,
  // put its URL here and set appStoreBeta to false.
  appStoreUrl: 'https://testflight.apple.com/join/u1pZqmBm',
  appStoreBeta: true,
  playStoreUrl: 'https://play.google.com/store/apps/details?id=com.eduxfair.app',
  operator: 'the Lekkside Education Fair team',
};

export const NAV = [
  { href: '/#students', label: 'Students' },
  { href: '/#how', label: 'How it works' },
  { href: '/#fairs', label: 'Fairs' },
  { href: '/#safety', label: 'Safety' },
  { href: '/#institutions', label: 'Institutions' },
  { href: '/#faq', label: 'FAQ' },
];
