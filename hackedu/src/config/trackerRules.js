// Transition Tracker settings: the early-warning rules and the fixed answer lists.
// Change the numbers here to tune when a student is flagged "Needs a check-in".
// These are simple early-warning rules a teacher can check by eye, not a prediction model.

export const TRACKER_RULES = {
  attendanceBelow: 85, // % of school days attended in the last 30 days
  attendanceDropAtLeast: 15, // points lower than the previous entry
  flagAgeForGrade: 'two_plus', // 2 or more years older than the usual age for the grade
  flagTest: 'fail', // latest test result
}

export const GENDERS = [
  { id: 'girl', label: 'Girl' },
  { id: 'boy', label: 'Boy' },
]

export const AGE_FOR_GRADE = [
  { id: 'on_age', label: 'On age' },
  { id: 'one_older', label: '1 year older' },
  { id: 'two_plus', label: '2+ years older' },
]

export const TEST_RESULTS = [
  { id: 'pass', label: 'Pass' },
  { id: 'borderline', label: 'Borderline' },
  { id: 'fail', label: 'Fail' },
]

// Ordered from lowest to highest. "Low reading" = the first two levels.
export const READING_LEVELS = [
  { id: 'none', label: 'Cannot read letters' },
  { id: 'letters', label: 'Letters' },
  { id: 'words', label: 'Words' },
  { id: 'sentences', label: 'Sentences' },
  { id: 'stories', label: 'Stories' },
]
export const LOW_READING = ['none', 'letters']

// Check-in reasons: a fixed list on purpose. No free text, so no sensitive details are written down.
export const REASONS = [
  { id: 'cost', label: 'Cost of supplies, uniform or fees' },
  { id: 'family_work', label: 'Needed for family work or business' },
  { id: 'marriage_pregnancy', label: 'Early marriage or pregnancy' },
  { id: 'distance', label: 'Distance to school' },
  { id: 'illness', label: 'Illness' },
  { id: 'learning', label: 'Struggling with learning' },
  { id: 'safety', label: 'Safety' },
  { id: 'other', label: 'Other or unknown' },
]

export const labelOf = (list, id) => list.find((entry) => entry.id === id)?.label ?? id

// The rules in plain words, for the "How flags work" popover.
export function describeRules(rules = TRACKER_RULES){
  return [
    `Attendance below ${rules.attendanceBelow}% in the last 30 days`,
    `Attendance down ${rules.attendanceDropAtLeast} points or more since the previous entry`,
    `${labelOf(AGE_FOR_GRADE, rules.flagAgeForGrade)} than the usual age for the grade`,
    `Latest test: ${labelOf(TEST_RESULTS, rules.flagTest).toLowerCase()}`,
  ]
}

// Why a student needs a check-in: a list of plain reasons (empty = no flag).
export function flagReasons(student, rules = TRACKER_RULES){
  const why = []
  if(student.attendance < rules.attendanceBelow){
    why.push(`Attendance ${student.attendance}% (below ${rules.attendanceBelow}%)`)
  }
  const drop = student.previousAttendance == null ? 0 : student.previousAttendance - student.attendance
  if(drop >= rules.attendanceDropAtLeast){
    why.push(`Attendance fell ${drop} points (${student.previousAttendance}% → ${student.attendance}%)`)
  }
  if(student.ageForGrade === rules.flagAgeForGrade) {
    why.push('2+ years older than the grade')
  }
  if(student.test === rules.flagTest) {
    why.push('Failed the latest test')
  }
  return why
}
