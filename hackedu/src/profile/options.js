// Profile choices shared by the profile page and the Exchange.
export const RADIUS_OPTIONS = [5, 10, 25, 50, 100] // miles
export const ROLES = [
  { id: 'school', label: 'I’m a school', hint: 'Track students at risk of leaving and request materials.' },
  { id: 'donor', label: 'I’m a donor', hint: 'School, NGO or company with spare materials to give.' },
]

// Where each role lands after sign-in when there's no saved destination.
export const ROLE_HOME = { school: '#/tracker', donor: '#/exchange' }
