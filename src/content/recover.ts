export const RECOVERY_STEPS = [
  'Photograph damage before you clean up',
  'Call your insurer and note the claim number',
  'Register with Emergency Support Services if you are out of your home',
  'Throw out food that was above 4°C for 4 hours or more',
  'Check on the people in your network',
  'Talk to someone about how you are doing',
];

export const SUPPORT = [
  { title: 'Emergency Support Services (ESS)', body: 'Food, a place to stay, clothing and other help if you had to leave home. Register online or at a reception centre.' },
  { title: 'Your insurance company', body: 'Start a claim early. Your damage record makes it faster.' },
  { title: 'Disaster Financial Assistance (BC)', body: 'Help for losses insurance could not cover, after declared disasters.' },
  { title: 'Canadian Red Cross', body: 'Registration, family reunification and financial help in major events.' },
  { title: 'bc211', body: 'Dial 2-1-1 to find local services: food, housing, counselling and more.' },
  { title: '9-8-8', body: 'Call or text any time if you are struggling. Free and confidential.' },
];

export const CIRCLES = {
  household: 'Household',
  family: 'Family and friends',
  neighbours: 'Neighbours',
  resources: 'Local resources',
} as const;
export type Circle = keyof typeof CIRCLES;
