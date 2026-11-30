// Seed fictional demo donors and their listings around Maputo, Matola and Xai-Xai (Mozambique),
// so "Try the demo" finds real matches: spare Learning kits and Books within ~10 miles of the
// demo school in Maputo.
//
//   Emulators:  npm run emulators            (terminal 1)
//               npm run seed                 (terminal 2)
//   Live:       set SEED_DEMO_PASSWORD (8+ characters) in hackedu/.env, enable Email/Password
//               sign-in, deploy the rules, then: npm run seed -- --live
//
// It signs in as each demo organisation (email/password accounts on example.com) and writes
// through the normal security rules. Idempotent: listings have fixed ids, so running it again
// resets each demo listing to its starting quantity, except listings with items currently
// reserved by a request, which are left alone.
import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { connectFirestoreEmulator, doc, getDoc, getFirestore, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore'
import { geohashForLocation } from 'geofire-common'

const live = process.argv.includes('--live')
const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'demo-ecoscope'
const password = live ? process.env.SEED_DEMO_PASSWORD : 'demo-password'

if (live && (!password || password.length < 8)) {
  console.error('Set SEED_DEMO_PASSWORD (8+ characters) in hackedu/.env before seeding the live project.')
  process.exit(1)
}

const app = initializeApp(live
  ? { apiKey: process.env.VITE_FIREBASE_API_KEY, authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN, projectId, appId: process.env.VITE_FIREBASE_APP_ID }
  : { apiKey: 'emulator-key', projectId })
const auth = getAuth(app)
const db = getFirestore(app)
if (!live) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

// Real city coordinates. Distances from the demo school in Maputo: Matola ≈ 7 mi,
// Marracuene ≈ 17 mi, Xai-Xai ≈ 92 mi (only found with a wider search).
const PLACES = {
  maputo: { lat: -25.9692, lng: 32.5732, label: 'Maputo, Mozambique' },
  matola: { lat: -25.9622, lng: 32.4589, label: 'Matola, Mozambique' },
  marracuene: { lat: -25.7364, lng: 32.6756, label: 'Marracuene, Mozambique' },
  xaiXai: { lat: -25.0519, lng: 33.6442, label: 'Xai-Xai, Mozambique' },
}

// Clearly fictional organisations ("Demo: …").
const ORGS = [
  {
    key: 'harbour', email: 'demo-harbour-library@ecoscope.example', displayName: 'Demo Donor', orgName: 'Demo: Harbour Library', role: 'donor', place: PLACES.matola,
    contact: 'Fictional demo donor: collect from the library desk, weekday mornings.',
    listings: [
      { id: 'harbour-kits', type: 'spare', item: 'learning_kits', quantity: 12, condition: 'good', details: 'Science and maths kits, complete.' },
      { id: 'harbour-books', type: 'spare', item: 'books', quantity: 40, condition: 'good', details: 'Readers for ages 8–12.' },
    ],
  },
  {
    key: 'riverside', email: 'demo-riverside-church@ecoscope.example', displayName: 'Demo Organiser', orgName: 'Demo: Riverside Community Centre', role: 'donor', place: PLACES.maputo,
    contact: 'Fictional demo donor: ask for the community centre coordinator.',
    listings: [
      { id: 'riverside-books', type: 'spare', item: 'books', quantity: 15, condition: 'needs_repair', details: 'Some covers need taping.' },
      { id: 'riverside-uniforms', type: 'spare', item: 'uniforms', quantity: 20, condition: 'good', details: 'Mixed sizes.' },
      { id: 'riverside-bags', type: 'spare', item: 'bags_stationery', quantity: 25, condition: 'new', details: '' },
    ],
  },
  {
    key: 'hilltop', email: 'demo-hilltop-group@ecoscope.example', displayName: 'Demo Volunteer', orgName: 'Demo: Hilltop Bike Club', role: 'donor', place: PLACES.marracuene,
    contact: 'Fictional demo donor: bikes are serviced before handover.',
    listings: [
      { id: 'hilltop-bikes', type: 'spare', item: 'transport', quantity: 6, condition: 'good', details: 'Refurbished bicycles.' },
      { id: 'hilltop-reading', type: 'spare', item: 'reading_books', quantity: 30, condition: 'good', details: 'Levelled readers.' },
    ],
  },
  {
    key: 'coastline', email: 'demo-coastline-secondary@ecoscope.example', displayName: 'Demo Head Teacher', orgName: 'Demo: Coastline Secondary', role: 'school', place: PLACES.xaiXai,
    contact: 'Fictional demo school.',
    listings: [
      { id: 'coastline-kits', type: 'spare', item: 'learning_kits', quantity: 10, condition: 'good', details: 'Outside 50 miles of Maputo: widen the search to see it.' },
      { id: 'coastline-desks', type: 'spare', item: 'desks', quantity: 6, condition: 'needs_repair', details: 'Two need new legs.' },
      { id: 'coastline-needs-books', type: 'need', item: 'reading_books', quantity: 25, acceptsNeedsRepair: true, details: 'For our reading club.' },
    ],
  },
]

async function signInDemoUser(email) {
  try {
    return (await createUserWithEmailAndPassword(auth, email, password)).user
  } catch (error) {
    if (error.code !== 'auth/email-already-in-use') {
      throw error
    }
    return (await signInWithEmailAndPassword(auth, email, password)).user
  }
}

const round2 = (value) => Math.round(value * 100) / 100

async function seedOrg(org) {
  const user = await signInDemoUser(org.email)
  const { place } = org

  // Profile (public) + private details, same shape as the app writes.
  const batch = writeBatch(db)
  batch.set(doc(db, 'users', user.uid), {
    orgName: org.orgName, role: org.role, locationLabel: place.label, radiusMiles: 25, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  })
  batch.set(doc(db, 'users', user.uid, 'private', 'info'), {
    displayName: org.displayName, contactNote: org.contact, lat: place.lat, lng: place.lng,
    geohash: geohashForLocation([place.lat, place.lng]), email: org.email, updatedAt: serverTimestamp(),
  })
  await batch.commit()

  const lat = round2(place.lat)
  const lng = round2(place.lng)
  let written = 0
  for (const { id, ...listing } of org.listings) {
    const ref = doc(db, 'listings', `demo-${id}`)
    const existing = await getDoc(ref)
    if (existing.exists() && existing.data().quantityReserved > 0) {
      continue
    } // a request is using it
    await setDoc(ref, {
      ownerUid: user.uid, ownerOrg: org.orgName, ownerRole: org.role, quantityReserved: 0,
      lat, lng, geohash: geohashForLocation([lat, lng]), locationLabel: place.label,
      status: 'open', isDemo: true, demoContact: org.contact, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      ...listing,
    })
    written++
  }
  await signOut(auth)
  console.log(`  ${org.orgName} (${place.label}): ${written} of ${org.listings.length} listings written`)
}

console.log(`Seeding ${live ? 'the LIVE project' : 'the emulators'} (${projectId})…`)
try {
  for (const org of ORGS) await seedOrg(org)
  console.log('Done.')
  process.exit(0)
} catch (error) {
  console.error('Seeding failed:', error.code ?? '', error.message)
  if (!live) {
    console.error('Are the emulators running? Start them with: npm run emulators')
  }
  process.exit(1)
}
