// Firebase setup. Config comes from Vite env vars (hackedu/.env, see .env.example).
// With VITE_USE_EMULATORS=true the app talks to the local Emulator Suite instead of
// the real project: Auth on 127.0.0.1:9099, Firestore on 127.0.0.1:8080.
import { getApps, initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'

// Outside Vite (Node scripts) there is no import.meta.env; Firebase then stays unconfigured here.
const env = import.meta.env ?? {}

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

export const usingEmulators = env.VITE_USE_EMULATORS === 'true'

// Tracker and Exchange show this checklist instead of crashing when the config is missing.
export const firebaseReady = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)

export const SETUP_CHECKLIST = [
  'Create a Firebase project at console.firebase.google.com and add a Web app.',
  'Copy its config into hackedu/.env as VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID and VITE_FIREBASE_APP_ID (see .env.example).',
  'Authentication → Sign-in method: enable Google, Email/Password AND Anonymous (Anonymous powers “Try the demo”).',
  'Firestore Database: create a database.',
  'Deploy the rules and indexes: firebase deploy --only firestore:rules,firestore:indexes',
  'Restart npm run dev. (Or skip all this locally: npm run emulators, and set VITE_USE_EMULATORS=true.)',
]

if (!firebaseReady && typeof window !== 'undefined') {
  const steps = SETUP_CHECKLIST.map((step, i) => `  ${i + 1}. ${step}`).join(String.fromCharCode(10))
  console.warn('EcoScope: Firebase is not configured, so Tracker and Exchange are off. To turn them on:' + String.fromCharCode(10) + steps)
}

let app = null
let auth = null
let db = null

if (firebaseReady) {
  app = getApps()[0] ?? initializeApp(firebaseConfig)
  auth = getAuth(app)
  db = getFirestore(app)

  if (usingEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
}

export { app, auth, db }
