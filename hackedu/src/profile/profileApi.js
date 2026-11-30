// Saving a profile. Two documents, written together:
//   users/{uid}               public to signed-in users: organisation, role, place name, radius
//   users/{uid}/private/info  owner only: your name, contact note, exact location, email
// Other people never see your name, email or exact coordinates.
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { DEMO_HOME } from './cities'
import { geohashFor } from './location'
import { seedDemoClass } from '../tracker/demoClass'

export async function saveProfile(user, fields, existing = null) {
  const { displayName, orgName, role, locationLabel, radiusMiles, contactNote = '', lat, lng } = fields
  const batch = writeBatch(db)
  // A full write (no merge) so old fields from earlier versions are dropped.
  batch.set(doc(db, 'users', user.uid), {
    orgName: orgName.trim(),
    role,
    locationLabel: locationLabel.trim(),
    radiusMiles: Number(radiusMiles),
    ...(user.isAnonymous ? { isDemo: true } : {}),
    createdAt: existing?.createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  batch.set(doc(db, 'users', user.uid, 'private', 'info'), {
    displayName: displayName.trim(),
    contactNote: contactNote.trim(),
    lat,
    lng,
    geohash: geohashFor(lat, lng),
    email: user.email ?? '',
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

// Demo mode ("Try the demo"): a fictional school in Maputo, Mozambique.
export const DEMO_PROFILE = {
  displayName: 'Demo teacher',
  orgName: 'Demo Primary School',
  role: 'school',
  locationLabel: DEMO_HOME.label,
  radiusMiles: 25,
  contactNote: 'Demo account: pick-ups at the school gate, weekday afternoons.',
  lat: DEMO_HOME.lat,
  lng: DEMO_HOME.lng,
}

// Called once for a new anonymous (demo) user: their own demo class first, then the profile
// (the profile appearing is what tells the app the demo is ready).
export async function createDemoAccount(user) {
  await seedDemoClass(user.uid)
  await saveProfile(user, DEMO_PROFILE)
}
