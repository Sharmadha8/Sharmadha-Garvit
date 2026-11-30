// Seed fictional demo data: 4 "Demo" organisations and 10 listings around Maputo, Mozambique,
// so matching and messaging work straight away.
//
//   npm run seed           → the local emulators (start them first: npm run emulators)
//   npm run seed -- --live → your real Firebase project (needs SEED_DEMO_PASSWORD in .env;
//                            creates real email/password accounts for the demo users)
//
// It signs in as each demo user and writes through the normal security rules.
// Running it again replaces the demo listings that have nothing reserved.
import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import {
  addDoc, collection, connectFirestoreEmulator, deleteDoc, doc, getDocs, getFirestore, query, serverTimestamp, where, writeBatch,
} from 'firebase/firestore'
import { geohashForLocation } from 'geofire-common'

const live = process.argv.includes('--live')
const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'demo-ecoscope'
const password = live ? process.env.SEED_DEMO_PASSWORD : 'demo-password'

if (live && (!password || password.length < 8)) {
  console.error('Set SEED_DEMO_PASSWORD (8+ characters) in hackedu/.env before seeding the live project.')
  process.exit(1)
}

const app = initializeApp(live
  ? {
      apiKey: process.env.VITE_FIREBASE_API_KEY,
      authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId,
      appId: process.env.VITE_FIREBASE_APP_ID,
    }
  : { apiKey: 'emulator-key', projectId })
const auth = getAuth(app)
const db = getFirestore(app)
if (!live) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

// Real city coordinates. Listings are rounded to 2 decimals, like the app does.
const PLACES = {
  maputo: { lat: -25.9692, lng: 32.5732, label: 'Maputo, Mozambique' },
  matola: { lat: -25.9622, lng: 32.4589, label: 'Matola, Mozambique' },
  marracuene: { lat: -25.7364, lng: 32.6756, label: 'Marracuene, Mozambique' },
  xaiXai: { lat: -25.0519, lng: 33.6442, label: 'Xai-Xai, Mozambique' },
}

// Clearly fictional organisations.
const USERS = [
  {
    email: 'demo-harbour-library@ecoscope.example', displayName: 'Demo Donor', orgName: 'Demo: Harbour Library', role: 'donor', place: PLACES.matola,
    listings: [
      { type: 'spare', item: 'learning_kits', quantity: 8, condition: 'good', details: 'Science kits, complete.' },
      { type: 'spare', item: 'books', quantity: 40, condition: 'good', details: 'Readers for ages 8–12.' },
      { type: 'need', item: 'uniforms', quantity: 15, acceptsNeedsRepair: true, details: 'For our homework club.' },
    ],
  },
  {
    email: 'demo-riverside-primary@ecoscope.example', displayName: 'Demo Teacher', orgName: 'Demo: Riverside Primary', role: 'school', place: PLACES.maputo,
    listings: [
      { type: 'need', item: 'books', quantity: 30, acceptsNeedsRepair: true, details: 'Grade 3–5 readers.' },
      { type: 'need', item: 'bags_stationery', quantity: 25, acceptsNeedsRepair: false, details: '' },
    ],
  },
  {
    email: 'demo-hilltop-group@ecoscope.example', displayName: 'Demo Organiser', orgName: 'Demo: Hilltop Community Group', role: 'donor', place: PLACES.marracuene,
    listings: [
      { type: 'spare', item: 'learning_kits', quantity: 5, condition: 'needs_repair', details: 'A few pieces missing.' },
      { type: 'need', item: 'desks', quantity: 10, acceptsNeedsRepair: true, details: '' },
    ],
  },
  {
    email: 'demo-coastline-secondary@ecoscope.example', displayName: 'Demo Head Teacher', orgName: 'Demo: Coastline Secondary', role: 'donor', place: PLACES.xaiXai,
    listings: [
      { type: 'spare', item: 'learning_kits', quantity: 10, condition: 'good', details: 'Outside the 50-mile radius of Maputo: widen to see it.' },
      { type: 'spare', item: 'uniforms', quantity: 20, condition: 'new', details: '' },
      { type: 'spare', item: 'desks', quantity: 6, condition: 'needs_repair', details: 'Two need new legs.' },
    ],
  },
]

async function signInDemoUser(email) {
  try {
    return (await createUserWithEmailAndPassword(auth, email, password)).user
  } catch (error) {
    if (error.code !== 'auth/email-already-in-use') throw error
    return (await signInWithEmailAndPassword(auth, email, password)).user
  }
}

const round2 = (value) => Math.round(value * 100) / 100

async function seedUser(spec) {
  const user = await signInDemoUser(spec.email)
  const { place } = spec

  // Profile (public) + exact location (private).
  const batch = writeBatch(db)
  batch.set(doc(db, 'users', user.uid), {
    orgName: spec.orgName, role: spec.role, locationLabel: place.label,
    radiusMiles: 25, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  })
  batch.set(doc(db, 'users', user.uid, 'private', 'info'), {
    displayName: spec.displayName, contactNote: 'Fictional demo organisation.', lat: place.lat, lng: place.lng, geohash: geohashForLocation([place.lat, place.lng]), email: spec.email, updatedAt: serverTimestamp(),
  })
  await batch.commit()

  // Replace earlier demo listings that have nothing reserved.
  const old = await getDocs(query(collection(db, 'listings'), where('ownerUid', '==', user.uid)))
  for (const listing of old.docs) {
    if (listing.data().demo && listing.data().quantityReserved === 0) await deleteDoc(listing.ref)
  }

  const lat = round2(place.lat)
  const lng = round2(place.lng)
  for (const listing of spec.listings) {
    await addDoc(collection(db, 'listings'), {
      ownerUid: user.uid, ownerOrg: spec.orgName, quantityReserved: 0,
      lat, lng, geohash: geohashForLocation([lat, lng]), locationLabel: place.label,
      status: 'open', demo: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      ...listing,
    })
  }
  await signOut(auth)
  console.log(`  ${spec.orgName} (${place.label}): ${spec.listings.length} listings`)
}

console.log(`Seeding ${live ? 'the LIVE project' : 'the emulators'} (${projectId})…`)
try {
  for (const spec of USERS) await seedUser(spec)
  console.log(`Done. Demo users sign in with password "${live ? '(SEED_DEMO_PASSWORD)' : password}".`)
  process.exit(0)
} catch (error) {
  console.error('Seeding failed:', error.code ?? '', error.message)
  if (!live) console.error('Are the emulators running? Start them with: npm run emulators')
  process.exit(1)
}

