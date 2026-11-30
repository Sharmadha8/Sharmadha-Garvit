// Class summary from a list of students. Pure functions: no Firestore, easy to check.
// Only totals are shown in charts; individual reasons appear only in the teacher's own list.
import { exchangeNeedLink } from '../useHashRoute.js'
import { flagReasons, LOW_READING, READING_LEVELS, REASONS } from '../config/trackerRules.js'

// Each student with `why` (rule reasons) and `needsCheckIn` (flagged and not yet back on track).
export function withFlags(students){
  return students.map((student) => {
    const why = flagReasons(student)
    return { ...student, why, flagged: why.length > 0, needsCheckIn: why.length > 0 && student.status !== 'back_on_track' }
  })
}

const count = (list, test) => list.filter(test).length

export function classSummary(students){
  const needsCheckIn = students.filter((s) => s.needsCheckIn)
  const backOnTrack = students.filter((s) => s.status === 'back_on_track')
  const notAsked = count(needsCheckIn, (s) => !s.reason)

  const reasons = REASONS.map((reason) => ({ ...reason, count: count(needsCheckIn, (s) => s.reason === reason.id) }))
    .filter((reason) => reason.count > 0)
    .sort((a, b) => b.count - a.count)

  return {
    total: students.length,
    needsCheckIn,
    backOnTrack: backOnTrack.length,
    // "5 of 8 flagged students back on track": everyone who was flagged, including those now back on track.
    everFlagged: needsCheckIn.length + backOnTrack.length,
    notAsked,
    reasons,
    topReason: reasons[0] ?? null,
    flaggedGirls: count(needsCheckIn, (s) => s.gender === 'girl'),
    flaggedBoys: count(needsCheckIn, (s) => s.gender === 'boy'),
    reading: READING_LEVELS.map((level) => ({ ...level, count: count(students, (s) => s.reading === level.id) })),
    lowReaders: count(students, (s) => LOW_READING.includes(s.reading)),
  }
}

// One-click actions from the check-in reasons. Each says how many students it is for.
export function classActions(students){
  const needsCheckIn = students.filter((s) => s.needsCheckIn)
  const reasonCount = (...ids) => count(needsCheckIn, (s) => ids.includes(s.reason))
  // Reading books: students who struggle with learning, plus any student reading at the lowest levels.
  const readingCount = count(students, (s) => (s.needsCheckIn && s.reason === 'learning') || (s.status !== 'back_on_track' && LOW_READING.includes(s.reading)))

  const actions = []
  const cost = reasonCount('cost')
  if(cost) {
    actions.push({ id: 'kits', kind: 'link', count: cost, label: `Request ${cost} starter kit${cost === 1 ? '' : 's'}`, because: `${cost} flagged student${cost === 1 ? '' : 's'}: cost of supplies, uniform or fees`, href: exchangeNeedLink('learning-kits', cost) })
  }
  if(readingCount) {
    actions.push({ id: 'books', kind: 'link', count: readingCount, label: `Request ${readingCount} reading book${readingCount === 1 ? '' : 's'}`, because: `${readingCount} student${readingCount === 1 ? '' : 's'} struggling with learning or reading letters or less`, href: exchangeNeedLink('books', readingCount) })
  }
  const family = reasonCount('family_work', 'marriage_pregnancy')
  if(family) {
    actions.push({ id: 'parents', kind: 'print', count: family, label: 'Print parent meeting sheet', because: `${family} flagged student${family === 1 ? '' : 's'}: family work, or early marriage or pregnancy` })
  }
  const distance = reasonCount('distance')
  if(distance) {
    actions.push({ id: 'transport', kind: 'link', count: distance, label: 'Request bikes or transport', because: `${distance} flagged student${distance === 1 ? '' : 's'}: distance to school`, href: exchangeNeedLink('transport', distance) })
  }
  return actions
}
