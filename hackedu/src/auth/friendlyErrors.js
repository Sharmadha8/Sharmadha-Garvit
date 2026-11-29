// Turn Firebase error codes into plain sentences. Raw codes are never shown.
const MESSAGES = {
  'auth/invalid-credential': 'That email and password don’t match. Check them and try again.',
  'auth/wrong-password': 'That email and password don’t match. Check them and try again.',
  'auth/user-not-found': 'That email and password don’t match. Check them and try again.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/missing-email': 'Enter your email address.',
  'auth/missing-password': 'Enter your password.',
  'auth/email-already-in-use': 'There’s already an account with this email. Try signing in instead.',
  'auth/weak-password': 'Use a password with at least 6 characters.',
  'auth/popup-closed-by-user': 'The Google window was closed before sign-in finished.',
  'auth/cancelled-popup-request': 'The Google window was closed before sign-in finished.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/network-request-failed': 'We couldn’t reach the sign-in service. Check your connection and try again.',
  'auth/too-many-requests': 'Too many attempts. Wait a minute, then try again.',
  'auth/operation-not-allowed': 'This sign-in method isn’t turned on for EcoScope yet.',
  'auth/unauthorized-domain': 'Sign-in isn’t allowed from this web address yet.',
  'permission-denied': 'The database refused this request. If you run this project, deploy firestore.rules.',
  unavailable: 'We couldn’t reach the database. Check your connection and try again.',
  'failed-precondition': 'The database is still being set up. Try again in a few minutes.',
  'deadline-exceeded': 'The database took too long to answer. Try again in a moment.',
}

export function friendlyError(error) {
  return MESSAGES[error?.code] ?? 'Something went wrong. Please try again.'
}
