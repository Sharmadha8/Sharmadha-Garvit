// Demo class for "Try the demo": 30 fictional students (first names only), written to the demo
// user's OWN class. 8 are flagged by the early-warning rules; cost is the most common check-in
// reason; reading levels range from "cannot read letters" to "stories"; 15 girls and 15 boys.
// Fixed document ids make seeding idempotent: running it twice gives the same class.
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'

// [first name, gender, attendance %, previous attendance %, age-for-grade, test, reading, reason]
const STUDENTS = [
  // Flagged (8)
  ['Amélia', 'girl', 72, null, 'on_age', 'pass', 'words', 'cost'],
  ['Joaquim', 'boy', 80, null, 'one_older', 'borderline', 'sentences', 'cost'],
  ['Graça', 'girl', 85, 100, 'on_age', 'pass', 'sentences', 'cost'],
  ['Lurdes', 'girl', 83, null, 'on_age', 'borderline', 'words', 'cost'],
  ['Fátima', 'girl', 88, null, 'two_plus', 'fail', 'letters', 'family_work'],
  ['Nelson', 'boy', 66, null, 'one_older', 'fail', 'letters', 'learning'],
  ['Tomás', 'boy', 70, null, 'on_age', 'pass', 'stories', 'distance'],
  ['Celso', 'boy', 91, null, 'two_plus', 'pass', 'words', null],
  // Not flagged (22)
  ['Ana', 'girl', 95, 97, 'on_age', 'pass', 'stories', null],
  ['Benedito', 'boy', 90, null, 'one_older', 'borderline', 'none', null],
  ['Carla', 'girl', 97, null, 'on_age', 'pass', 'stories', null],
  ['Dércio', 'boy', 88, 92, 'on_age', 'pass', 'sentences', null],
  ['Elisa', 'girl', 93, null, 'on_age', 'pass', 'sentences', null],
  ['Filipe', 'boy', 86, null, 'one_older', 'borderline', 'letters', null],
  ['Gilda', 'girl', 99, null, 'on_age', 'pass', 'stories', null],
  ['Hélio', 'boy', 92, null, 'on_age', 'pass', 'words', null],
  ['Inês', 'girl', 89, null, 'one_older', 'borderline', 'none', null],
  ['Jorge', 'boy', 94, 95, 'on_age', 'pass', 'sentences', null],
  ['Kátia', 'girl', 91, null, 'on_age', 'pass', 'words', null],
  ['Lino', 'boy', 87, null, 'on_age', 'borderline', 'letters', null],
  ['Marta', 'girl', 96, null, 'on_age', 'pass', 'stories', null],
  ['Nuno', 'boy', 90, null, 'one_older', 'pass', 'sentences', null],
  ['Olga', 'girl', 98, null, 'on_age', 'pass', 'sentences', null],
  ['Paulo', 'boy', 93, null, 'on_age', 'pass', 'words', null],
  ['Rosa', 'girl', 88, null, 'on_age', 'borderline', 'words', null],
  ['Sérgio', 'boy', 95, null, 'on_age', 'pass', 'stories', null],
  ['Teresa', 'girl', 92, 94, 'on_age', 'pass', 'sentences', null],
  ['Vasco', 'boy', 89, null, 'one_older', 'pass', 'sentences', null],
  ['Yolanda', 'girl', 94, null, 'on_age', 'pass', 'stories', null],
  ['Zito', 'boy', 90, null, 'on_age', 'borderline', 'words', null],
]

export const demoClassId = (uid) => `demo-${uid}`

export async function seedDemoClass(uid) {
  const classId = demoClassId(uid)
  const batch = writeBatch(db)
  batch.set(doc(db, 'classes', classId), {
    ownerUid: uid, name: 'Grade 6 (demo)', grade: 'Grade 6, last year of primary', isDemo: true, createdAt: serverTimestamp(),
  })
  STUDENTS.forEach(([label, gender, attendance, previousAttendance, ageForGrade, test, reading, reason], index) => {
    batch.set(doc(db, 'classes', classId, 'students', `s${String(index + 1).padStart(2, '0')}`), {
      ownerUid: uid, label, gender, attendance, previousAttendance, ageForGrade, test, reading, reason,
      status: 'active', order: index, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    })
  })
  await batch.commit()
  return classId
}
