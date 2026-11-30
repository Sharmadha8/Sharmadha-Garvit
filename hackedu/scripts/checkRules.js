// Security-rules check against the LOCAL emulators (never the live project).
//   npm run emulators      (in one terminal)
//   npm run test:rules     (in another)
// Three test users: A (school), B (donor), C (outsider). Each line prints PASS or FAIL.
// Uses the app's own Exchange and messaging functions, plus a few deliberate attacks.
import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInAnonymously, signOut } from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, query, runTransaction, setDoc, setLogLevel, updateDoc, where, writeBatch,
} from 'firebase/firestore'
import { cancelMatch, completeMatch, createListing, createMatch } from '../src/exchange/exchangeApi.js'
import { sendMessage, startConversation } from '../src/messages/messagesApi.js'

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
  return { ...c, user, profile: { orgName: org }, location: { lat, lng, label: 'Test place' } }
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

const A = await makeUser('a', 'Test School A', -25.97, 32.57)
const B = await makeUser('b', 'Test Donor B', -25.96, 32.46)
const C = await makeUser('c', 'Outsider C', -25.97, 32.57)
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

// ---------- Listings ----------
const need = await expectAllowed('A posts a need (12 learning kits)', () => createListing({ db: A.db, user: A.user, profile: A.profile, type: 'need', form: form({ quantity: '12', acceptsNeedsRepair: false, location: A.location }) }))
const spare = await expectAllowed('B posts a spare (8 learning kits)', () => createListing({ db: B.db, user: B.user, profile: B.profile, type: 'spare', form: form({ quantity: '8', condition: 'good', location: B.location }) }))
const cNeed = await expectAllowed('C posts a need (5 learning kits)', () => createListing({ db: C.db, user: C.user, profile: C.profile, type: 'need', form: form({ quantity: '5', acceptsNeedsRepair: false, location: C.location }) }))

await expectDenied('C edits A’s listing quantity', () => updateDoc(doc(C.db, 'listings', need.id), { quantity: 1 }))
await expectDenied('C fakes a reservation on B’s spare', () => updateDoc(doc(C.db, 'listings', spare.id), { quantityReserved: 8, lastMatchId: 'made-up' }))
await expectDenied('C posts a listing owned by A', () => setDoc(doc(collection(C.db, 'listings')), { ownerUid: A.user.uid, ownerOrg: 'Test School A', type: 'need', item: 'books', quantity: 3, quantityReserved: 0, acceptsNeedsRepair: false, lat: -25.97, lng: 32.57, geohash: 'ke7', locationLabel: 'x', status: 'open' }))
await expectDenied('A posts a listing with quantity 0', () => createListing({ db: A.db, user: A.user, profile: A.profile, type: 'need', form: form({ quantity: '0', acceptsNeedsRepair: false, location: A.location }) }))
await expectDenied('A posts a listing with quantity 1.5', () => setDoc(doc(collection(A.db, 'listings')), { ownerUid: A.user.uid, ownerOrg: 'x', type: 'need', item: 'books', quantity: 1.5, quantityReserved: 0, acceptsNeedsRepair: false, lat: 0, lng: 0, geohash: 's000', locationLabel: 'x', status: 'open' }))

// ---------- Matches: reserve, over-allocation, cancel, complete once ----------
const match = await expectAllowed('A requests B’s spare (reserves 8)', () => createMatch({ db: A.db, needId: need.id, spareId: spare.id, uid: A.user.uid }))
const spareAfter = (await getDoc(doc(B.db, 'listings', spare.id))).data()
console.log(`      spare now: quantity ${spareAfter.quantity}, reserved ${spareAfter.quantityReserved}`)
await expectDenied('C can’t reserve the same spare again (app check)', () => createMatch({ db: C.db, needId: cNeed.id, spareId: spare.id, uid: C.user.uid }))
await expectDenied('C forges an over-allocating match (rules)', () => runTransaction(C.db, async (tx) => {
  const ref = doc(collection(C.db, 'matches'))
  tx.set(ref, { needId: cNeed.id, spareId: spare.id, needOwnerUid: C.user.uid, spareOwnerUid: B.user.uid, needOrg: 'C', spareOrg: 'B', item: 'learning_kits', quantity: 5, status: 'pending', replacedPurchase: null, createdAt: null, completedAt: null })
  tx.update(doc(C.db, 'listings', cNeed.id), { quantityReserved: 5, lastMatchId: ref.id })
  tx.update(doc(C.db, 'listings', spare.id), { quantityReserved: 13, lastMatchId: ref.id })
}))
await expectAllowed('A lists matches where A is the school', () => getDocs(query(collection(A.db, 'matches'), where('needOwnerUid', '==', A.user.uid))))
await expectAllowed('B lists matches where B is the donor', () => getDocs(query(collection(B.db, 'matches'), where('spareOwnerUid', '==', B.user.uid))))
await expectAllowed('A lists own listings', () => getDocs(query(collection(A.db, 'listings'), where('ownerUid', '==', A.user.uid))))
await expectAllowed('A lists own conversations', () => getDocs(query(collection(A.db, 'conversations'), where('participantUids', 'array-contains', A.user.uid))))
await expectDenied('C reads the A–B match', () => getDoc(doc(C.db, 'matches', match.id)))
await expectDenied('C lists matches where A is the school', () => getDocs(query(collection(C.db, 'matches'), where('needOwnerUid', '==', A.user.uid))))
await expectDenied('C bumps the reuse counter', () => setDoc(doc(C.db, 'stats', 'global'), { itemsReusedTotal: 999, itemsReusedInsteadOfBought: 999, lastMatchId: match.id }))

await expectAllowed('B marks the transfer done (replaced a purchase)', () => completeMatch(match.id, true, B.db))
await expectDenied('A marks the same transfer done again (app check)', () => completeMatch(match.id, true, A.db))
await expectDenied('A flips the transferred match back (rules)', () => updateDoc(doc(A.db, 'matches', match.id), { status: 'pending' }))
const needDone = (await getDoc(doc(A.db, 'listings', need.id))).data()
const spareDone = (await getDoc(doc(B.db, 'listings', spare.id))).data()
const stats = (await getDoc(doc(A.db, 'stats', 'global'))).data()
console.log(`      after transfer: need ${needDone.quantity} left (${needDone.status}), spare ${spareDone.quantity} left (${spareDone.status}), counter ${stats.itemsReusedInsteadOfBought} / ${stats.itemsReusedTotal}`)

// Cancel releases a reservation (B posts more spares; A's need still has 4 left).
const spare2 = await expectAllowed('B posts another spare (10)', () => createListing({ db: B.db, user: B.user, profile: B.profile, type: 'spare', form: form({ quantity: '10', condition: 'good', location: B.location }) }))
const match2 = await expectAllowed('A requests it (reserves 4)', () => createMatch({ db: A.db, needId: need.id, spareId: spare2.id, uid: A.user.uid }))
await expectAllowed('B cancels', () => cancelMatch(match2.id, B.db))
console.log(`      spare2 reserved after cancel: ${(await getDoc(doc(B.db, 'listings', spare2.id))).data().quantityReserved}`)

// ---------- Conversations and messages ----------
const conversationIdValue = await expectAllowed('A contacts B about the spare', () => startConversation({ db: A.db, me: A.user.uid, myOrg: 'Test School A', listing: { ...spare2, id: spare2.id }, needId: need.id, spareId: spare2.id, text: 'Hi, could we arrange a pickup?' }))
await expectAllowed('B reads the conversation', () => getDoc(doc(B.db, 'conversations', conversationIdValue)))
await expectAllowed('B replies', () => sendMessage({ db: B.db, conversation: { id: conversationIdValue, participantUids: [A.user.uid, B.user.uid] }, me: B.user.uid, text: 'Yes, Tuesday works.' }))
await expectDenied('C reads the A–B conversation', () => getDoc(doc(C.db, 'conversations', conversationIdValue)))
await expectDenied('C reads its messages', () => getDocs(collection(C.db, 'conversations', conversationIdValue, 'messages')))
await expectDenied('C lists A’s conversations', () => getDocs(query(collection(C.db, 'conversations'), where('participantUids', 'array-contains', A.user.uid))))
await expectDenied('C posts a message in it', () => setDoc(doc(collection(C.db, 'conversations', conversationIdValue, 'messages')), { senderUid: C.user.uid, text: 'hello' }))
await expectDenied('B posts a message pretending to be A', () => {
  const batch = writeBatch(B.db)
  batch.set(doc(collection(B.db, 'conversations', conversationIdValue, 'messages')), { senderUid: A.user.uid, text: 'fake' })
  return batch.commit()
})
await expectDenied('B rewrites the participant list', () => updateDoc(doc(B.db, 'conversations', conversationIdValue), { participantUids: [B.user.uid, C.user.uid] }))

for (const user of [A, B, C]) await signOut(user.auth)
const anon = client('anon')
await expectDenied('Signed-out visitor reads listings', () => getDocs(collection(anon.db, 'listings')))

console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll rules checks passed.')
process.exit(failures ? 1 : 0)
