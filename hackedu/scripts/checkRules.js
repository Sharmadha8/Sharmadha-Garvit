// Security-rules check against the LOCAL emulators (never the live project).
//   npm run emulators      (in one terminal)
//   npm run test:rules     (in another)
// Three test users: A (school), B (donor), C (outsider). Each line prints PASS or FAIL.
// Uses the app's own Tracker-shaped writes and Exchange functions, plus deliberate attacks.
import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInAnonymously, signOut } from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, query, runTransaction, setDoc, setLogLevel, updateDoc, where, writeBatch,
} from 'firebase/firestore'
import { acceptRequest, createListing, createRequest, markGiven, releaseRequest } from '../src/exchange/exchangeApi.js'

const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'demo-ecoscope'
setLogLevel('silent') // denied writes are expected here; keep the output to PASS/FAIL lines
const stamp = Date.now()
let failures = 0

// One Firebase app per user, so each has its own signed-in session.
function client(name) {
  const app = initializeApp({ apiKey: 'emulator-key', projectId }, `${name}-${stamp}`)
  const auth = getAuth(app)
  const db = getFirestore(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  return { auth, db }
}

async function makeUser(name, org, lat, lng) {
  const c = client(name)
  const { user } = await createUserWithEmailAndPassword(c.auth, `rules-${name}-${stamp}@example.com`, 'secret123')
  await saveTestProfile(c.db, user.uid, org, lat, lng)
  return { ...c, user, profile: { orgName: org, role: 'school' }, home: { lat, lng, label: 'Test place' } }
}

// Same shape as src/profile/profileApi.js: public profile + owner-only private details.
async function saveTestProfile(db, uid, org, lat, lng, extra = {}) {
  const batch = writeBatch(db)
  batch.set(doc(db, 'users', uid), { orgName: org, role: 'school', locationLabel: 'Test place', radiusMiles: 25, ...extra })
  batch.set(doc(db, 'users', uid, 'private', 'info'), { displayName: `Tester ${org}`, contactNote: '', lat, lng, geohash: 'ke7', email: '' })
  await batch.commit()
}

async function expectAllowed(label, action) {
  try { const value = await action(); console.log(`PASS  ${label}`); return value } catch (error) { failures++; console.log(`FAIL  ${label}: ${error.code ?? error.message}`) }
}
async function expectDenied(label, action) {
  try { await action(); failures++; console.log(`FAIL  ${label}: was allowed`) } catch (error) { console.log(`PASS  ${label} (${error.code ?? error.message})`) }
}

// Test users live in the mid-Atlantic, far from the seeded demo data around Maputo.
const A = await makeUser('a', 'Test School A', -10.01, -30.01)
const B = await makeUser('b', 'Test Donor B', -10.02, -30.08)
const C = await makeUser('c', 'Outsider C', -10.01, -30.01)
// ---------- Profiles ----------
await expectAllowed('B reads A’s public profile', () => getDoc(doc(B.db, 'users', A.user.uid)))
await expectDenied('B reads A’s private details (name, exact location)', () => getDoc(doc(B.db, 'users', A.user.uid, 'private', 'info')))
await expectDenied('B edits A’s profile', () => setDoc(doc(B.db, 'users', A.user.uid), { orgName: 'Hacked', role: 'school', locationLabel: 'x', radiusMiles: 25 }))
await expectDenied('A puts their name in the public profile', () => setDoc(doc(A.db, 'users', A.user.uid), { orgName: 'Test School A', role: 'school', locationLabel: 'Test place', radiusMiles: 25, displayName: 'Leak' }))
await expectDenied('A (real account) marks itself as demo', () => setDoc(doc(A.db, 'users', A.user.uid), { orgName: 'Test School A', role: 'school', locationLabel: 'Test place', radiusMiles: 25, isDemo: true }))
const D = client('d')
const demoUser = (await signInAnonymously(D.auth)).user
await expectDenied('Demo (anonymous) profile without the demo mark', () => saveTestProfile(D.db, demoUser.uid, 'Demo Primary School', -25.97, 32.57))
await expectAllowed('Demo (anonymous) profile marked isDemo', () => saveTestProfile(D.db, demoUser.uid, 'Demo Primary School', -25.97, 32.57, { isDemo: true }))

// ---------- Tracker: classes and students are owner-only ----------
const student = (owner, extra = {}) => ({ ownerUid: owner, label: 'Amina', gender: 'girl', attendance: 72, previousAttendance: null, ageForGrade: 'on_age', test: 'pass', reading: 'words', reason: null, status: 'active', order: 1, ...extra })
const classA = doc(collection(A.db, 'classes'))
await expectAllowed('A creates a class with a student (one batch)', async () => {
  const batch = writeBatch(A.db)
  batch.set(classA, { ownerUid: A.user.uid, name: 'Grade 6', grade: 'Grade 6' })
  batch.set(doc(A.db, 'classes', classA.id, 'students', 's1'), student(A.user.uid))
  await batch.commit()
})
await expectAllowed('A lists own students', () => getDocs(query(collection(A.db, 'classes', classA.id, 'students'), where('ownerUid', '==', A.user.uid))))
await expectAllowed('A records a fixed check-in reason', () => updateDoc(doc(A.db, 'classes', classA.id, 'students', 's1'), { reason: 'cost' }))
await expectDenied('A writes a free-text reason', () => updateDoc(doc(A.db, 'classes', classA.id, 'students', 's1'), { reason: 'her uncle said…' }))
await expectDenied('A stores a full name', () => setDoc(doc(A.db, 'classes', classA.id, 'students', 's2'), student(A.user.uid, { label: 'Amina Machava' })))
await expectDenied('A stores attendance 140', () => setDoc(doc(A.db, 'classes', classA.id, 'students', 's3'), student(A.user.uid, { attendance: 140 })))
await expectDenied('B reads A’s class', () => getDoc(doc(B.db, 'classes', classA.id)))
await expectDenied('B reads A’s student', () => getDoc(doc(B.db, 'classes', classA.id, 'students', 's1')))
await expectDenied('B lists A’s students', () => getDocs(query(collection(B.db, 'classes', classA.id, 'students'), where('ownerUid', '==', A.user.uid))))
await expectDenied('B lists A’s classes', () => getDocs(query(collection(B.db, 'classes'), where('ownerUid', '==', A.user.uid))))
await expectDenied('B adds a student to A’s class', () => setDoc(doc(B.db, 'classes', classA.id, 'students', 'b1'), student(B.user.uid)))
await expectDenied('B edits A’s student', () => updateDoc(doc(B.db, 'classes', classA.id, 'students', 's1'), { status: 'back_on_track' }))
await expectDenied('B deletes A’s class', () => deleteDoc(doc(B.db, 'classes', classA.id)))
await expectAllowed('A deletes the student and the class', async () => {
  const batch = writeBatch(A.db)
  batch.delete(doc(A.db, 'classes', classA.id, 'students', 's1'))
  batch.delete(classA)
  await batch.commit()
})

const form = (extra) => ({ item: 'learning_kits', details: '', ...extra })
const post = (U, type, extra, isDemo = false) => createListing({ db: U.db, user: U.user, profile: U.profile, home: U.home, type, form: form(extra), isDemo })
const listing = async (U, id) => (await getDoc(doc(U.db, 'listings', id))).data()
const stats = async (U) => (await getDoc(doc(U.db, 'stats', 'global'))).data() ?? { itemsReusedTotal: 0, itemsReusedInsteadOfBought: 0 }

// ---------- Listings ----------
const need = await expectAllowed('A posts a need (12 learning kits)', () => post(A, 'need', { quantity: '12', acceptsNeedsRepair: false }))
const spare = await expectAllowed('B posts a spare (8 learning kits)', () => post(B, 'spare', { quantity: '8', condition: 'good' }))
const cNeed = await expectAllowed('C posts a need (5 learning kits)', () => post(C, 'need', { quantity: '5', acceptsNeedsRepair: false }))
await expectDenied('C edits A’s listing quantity', () => updateDoc(doc(C.db, 'listings', need.id), { quantity: 1 }))
await expectDenied('C fakes a reservation on B’s spare', () => updateDoc(doc(C.db, 'listings', spare.id), { quantityReserved: 8, lastRequestId: 'made-up' }))
await expectDenied('C posts a listing owned by A', () => setDoc(doc(collection(C.db, 'listings')), { ownerUid: A.user.uid, ownerOrg: 'Test School A', type: 'need', item: 'books', quantity: 3, quantityReserved: 0, acceptsNeedsRepair: false, lat: -25.97, lng: 32.57, geohash: 'ke7', locationLabel: 'x', status: 'open' }))
await expectDenied('A posts a listing with quantity 0', () => post(A, 'need', { quantity: '0', acceptsNeedsRepair: false }))
await expectDenied('A posts a listing with quantity 1.5', () => setDoc(doc(collection(A.db, 'listings')), { ownerUid: A.user.uid, ownerOrg: 'x', type: 'need', item: 'books', quantity: 1.5, quantityReserved: 0, acceptsNeedsRepair: false, lat: 0, lng: 0, geohash: 's000', locationLabel: 'x', status: 'open' }))

// ---------- Requests: reserve, accept, give once ----------
const req = await expectAllowed('A requests 6 of B’s spare (reserves 6 on both)', () => createRequest({ db: A.db, myListingId: need.id, theirListingId: spare.id, quantity: 6, message: 'Hello', fromContact: 'Office', uid: A.user.uid }))
console.log(`      reserved: need ${(await listing(A, need.id)).quantityReserved}, spare ${(await listing(A, spare.id)).quantityReserved}`)
await expectDenied('C requests more than is left (app check)', () => createRequest({ db: C.db, myListingId: cNeed.id, theirListingId: spare.id, quantity: 5, message: '', fromContact: '', uid: C.user.uid }))
await expectDenied('C forges an over-reserving request (rules)', () => runTransaction(C.db, async (tx) => {
  const ref = doc(collection(C.db, 'requests'))
  tx.set(ref, { listingId: spare.id, fromListingId: cNeed.id, item: 'learning_kits', quantity: 5, fromUid: C.user.uid, toUid: B.user.uid, fromOrg: 'C', toOrg: 'B', message: '', fromContact: '', status: 'pending', replacedPurchase: null })
  tx.update(doc(C.db, 'listings', spare.id), { quantityReserved: 11, lastRequestId: ref.id })
  tx.update(doc(C.db, 'listings', cNeed.id), { quantityReserved: 5, lastRequestId: ref.id })
}))
await expectDenied('C forges an "accepted" request to a normal listing (rules)', () => runTransaction(C.db, async (tx) => {
  const ref = doc(collection(C.db, 'requests'))
  tx.set(ref, { listingId: spare.id, fromListingId: cNeed.id, item: 'learning_kits', quantity: 1, fromUid: C.user.uid, toUid: B.user.uid, fromOrg: 'C', toOrg: 'B', message: '', fromContact: '', toContact: '', status: 'accepted', replacedPurchase: null })
  tx.update(doc(C.db, 'listings', spare.id), { quantityReserved: 7, lastRequestId: ref.id })
  tx.update(doc(C.db, 'listings', cNeed.id), { quantityReserved: 1, lastRequestId: ref.id })
}))
await expectAllowed('A lists requests A sent', () => getDocs(query(collection(A.db, 'requests'), where('fromUid', '==', A.user.uid))))
await expectAllowed('B lists requests B received', () => getDocs(query(collection(B.db, 'requests'), where('toUid', '==', B.user.uid))))
await expectDenied('C reads the A–B request', () => getDoc(doc(C.db, 'requests', req.id)))
await expectDenied('C lists requests B received', () => getDocs(query(collection(C.db, 'requests'), where('toUid', '==', B.user.uid))))
await expectDenied('A accepts its own request (rules)', () => updateDoc(doc(A.db, 'requests', req.id), { status: 'accepted', toContact: 'x' }))
await expectDenied('A marks it given before it is accepted (app check)', () => markGiven(req.id, true, A.user.uid, A.db))
await expectAllowed('B accepts and shares a contact note', () => acceptRequest(req.id, 'Collect weekday mornings', B.user.uid, B.db))
await expectDenied('C bumps the reuse counter', () => setDoc(doc(C.db, 'stats', 'global'), { itemsReusedTotal: 999, itemsReusedInsteadOfBought: 999, lastRequestId: req.id }))
const before = await stats(A)
await expectAllowed('B marks it given (replaced a purchase)', () => markGiven(req.id, true, B.user.uid, B.db))
const after = await stats(A)
console.log(`      counter +${after.itemsReusedTotal - before.itemsReusedTotal} / +${after.itemsReusedInsteadOfBought - before.itemsReusedInsteadOfBought}; need ${(await listing(A, need.id)).quantity} left, spare ${(await listing(A, spare.id)).quantity} left (${(await listing(A, spare.id)).status})`)
await expectDenied('A marks the same request given again (app check)', () => markGiven(req.id, true, A.user.uid, A.db))
await expectDenied('A flips the given request back to accepted (rules)', () => updateDoc(doc(A.db, 'requests', req.id), { status: 'accepted' }))

// ---------- Decline and cancel release the reservation ----------
const spare2 = await expectAllowed('B posts another spare (10)', () => post(B, 'spare', { quantity: '10', condition: 'good' }))
const req2 = await expectAllowed('A requests 4 of it', () => createRequest({ db: A.db, myListingId: need.id, theirListingId: spare2.id, quantity: 4, message: '', fromContact: '', uid: A.user.uid }))
await expectDenied('A declines a request A sent (app check)', () => releaseRequest(req2.id, 'declined', A.user.uid, A.db))
await expectAllowed('B declines it', () => releaseRequest(req2.id, 'declined', B.user.uid, B.db))
console.log(`      spare2 reserved after decline: ${(await listing(A, spare2.id)).quantityReserved}`)
const req3 = await expectAllowed('A requests 3 of it again', () => createRequest({ db: A.db, myListingId: need.id, theirListingId: spare2.id, quantity: 3, message: '', fromContact: '', uid: A.user.uid }))
await expectAllowed('A cancels it', () => releaseRequest(req3.id, 'cancelled', A.user.uid, A.db))
console.log(`      spare2 reserved after cancel: ${(await listing(A, spare2.id)).quantityReserved}`)

// ---------- Demo listings accept automatically ----------
const demoSpare = await expectAllowed('B posts a demo spare (5)', () => post(B, 'spare', { quantity: '5', condition: 'good' }, true))
const req4 = await expectAllowed('A requests 2 of the demo spare', () => createRequest({ db: A.db, myListingId: need.id, theirListingId: demoSpare.id, quantity: 2, message: '', fromContact: '', uid: A.user.uid }))
console.log(`      demo request status: ${(await getDoc(doc(A.db, 'requests', req4.id))).data().status}`)
await expectAllowed('A marks the demo request given (updates B’s listing via the request)', () => markGiven(req4.id, false, A.user.uid, A.db))

for (const user of [A, B, C]) await signOut(user.auth)
const anon = client('anon')
await expectDenied('Signed-out visitor reads listings', () => getDocs(collection(anon.db, 'listings')))
await expectAllowed('Signed-out visitor reads the reuse counter', () => getDoc(doc(anon.db, 'stats', 'global')))

console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll rules checks passed.')
process.exit(failures ? 1 : 0)
