// Firestore reads and writes for the Tracker. Only the class owner can read or change anything
// (see firestore.rules): classes/{classId} and classes/{classId}/students/{studentId}.
// Every student also stores ownerUid, so the rules can check ownership cheaply.
// Nothing here is ever sent to the AI endpoint.
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase'

const BATCH_LIMIT = 400 // Firestore allows 500 writes per batch

const classesRef = () => collection(db, 'classes')
const studentsRef = (classId) => collection(db, 'classes', classId, 'students')

// Live list of my classes, newest first.
export function watchClasses(uid, onData, onError) {
  return onSnapshot(query(classesRef(), where('ownerUid', '==', uid)), (snapshot) => {
    const classes = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
    classes.sort((a, b) => (b.createdAt?.seconds ?? Infinity) - (a.createdAt?.seconds ?? Infinity))
    onData(classes)
  }, onError)
}

// Live list of one class's students, in the order they were added.
export function watchStudents(uid, classId, onData, onError) {
  return onSnapshot(query(studentsRef(classId), where('ownerUid', '==', uid)), (snapshot) => {
    const students = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
    students.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.label.localeCompare(b.label))
    onData(students)
  }, onError)
}

export async function createClass(uid, { name, grade }) {
  const ref = await addDoc(classesRef(), { ownerUid: uid, name: name.trim(), grade: grade.trim(), createdAt: serverTimestamp() })
  return ref.id
}

// Add one or many students (already checked by validateStudent). `startOrder` keeps the list order.
export async function addStudents(uid, classId, students, startOrder = Date.now()) {
  for (let i = 0; i < students.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db)
    students.slice(i, i + BATCH_LIMIT).forEach((student, j) => {
      batch.set(doc(studentsRef(classId)), {
        ...student, ownerUid: uid, previousAttendance: null, reason: null, status: 'active',
        order: startOrder + i + j, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      })
    })
    await batch.commit()
  }
}

// Edit a student. When attendance changes, the old value is kept as previousAttendance
// so the "dropped 15 points" rule can compare.
export function updateStudent(classId, current, value) {
  const changes = { ...value, updatedAt: serverTimestamp() }
  if (value.attendance !== current.attendance) changes.previousAttendance = current.attendance
  return updateDoc(doc(studentsRef(classId), current.id), changes)
}

export const setReason = (classId, studentId, reason) =>
  updateDoc(doc(studentsRef(classId), studentId), { reason: reason || null, updatedAt: serverTimestamp() })

export const setStatus = (classId, studentId, status) =>
  updateDoc(doc(studentsRef(classId), studentId), { status, updatedAt: serverTimestamp() })

export const deleteStudent = (classId, studentId) => deleteDoc(doc(studentsRef(classId), studentId))

// Delete a class and every student in it.
export async function deleteClass(classId, studentIds) {
  for (let i = 0; i < studentIds.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db)
    studentIds.slice(i, i + BATCH_LIMIT).forEach((id) => batch.delete(doc(studentsRef(classId), id)))
    await batch.commit()
  }
  const batch = writeBatch(db)
  batch.delete(doc(classesRef(), classId))
  await batch.commit()
}
