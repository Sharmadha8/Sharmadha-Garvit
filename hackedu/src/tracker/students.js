// Student records: checking one form, and reading a pasted list (from a spreadsheet or typed).
// A student is a code or first name only: never a full name.
import { AGE_FOR_GRADE, GENDERS, READING_LEVELS, TEST_RESULTS } from '../config/trackerRules.js'

export const LABEL_MAX = 24
export const EMPTY_STUDENT = { label: '', gender: '', attendance: '', ageForGrade: 'on_age', test: 'pass', reading: 'words' }

const ids = (list) => list.map((entry) => entry.id)

// Check a student form. Returns { errors, value } where value is ready to save.
export function validateStudent(form){
  const errors = {}
  const label = String(form.label ?? '').trim()
  if(!label) {
    errors.label = 'Enter a code or first name.'
  }
  else if(label.length > LABEL_MAX) {
    errors.label = `Keep it under ${LABEL_MAX} characters.`
  }
  // One word only, so full names can't be stored.
  else if(/\s/.test(label)) {
    errors.label = 'Use one first name or a code, not a full name.'
  }
  if(!ids(GENDERS).includes(form.gender)) {
    errors.gender = 'Choose girl or boy.'
  }
  const attendanceText = String(form.attendance ?? '').trim().replace('%', '')
  const attendance = Number(attendanceText)
  if(attendanceText === '' || !Number.isInteger(attendance) || attendance < 0 || attendance > 100){
    errors.attendance = 'Enter a whole number from 0 to 100.'
  }
  if(!ids(AGE_FOR_GRADE).includes(form.ageForGrade)) {
    errors.ageForGrade = 'Choose an age-for-grade.'
  }
  if(!ids(TEST_RESULTS).includes(form.test)) {
    errors.test = 'Choose a test result.'
  }
  if(!ids(READING_LEVELS).includes(form.reading)) {
    errors.reading = 'Choose a reading level.'
  }
  return {
    errors,
    value: { label, gender: form.gender, attendance, ageForGrade: form.ageForGrade, test: form.test, reading: form.reading },
  }
}

// Words people might type for each choice in a pasted list.
const SYNONYMS = {
  gender: { girl: 'girl', g: 'girl', f: 'girl', female: 'girl', boy: 'boy', b: 'boy', m: 'boy', male: 'boy' },
  ageForGrade: { 'on age': 'on_age', 'on-age': 'on_age', on: 'on_age', 0: 'on_age', '1': 'one_older', '1 year older': 'one_older', '1 year': 'one_older', '+1': 'one_older', '2': 'two_plus', '2+': 'two_plus', '2+ years older': 'two_plus', '2 years': 'two_plus', '+2': 'two_plus' },
  test: { pass: 'pass', p: 'pass', borderline: 'borderline', border: 'borderline', fail: 'fail', f: 'fail' },
  reading: { 'cannot read letters': 'none', none: 'none', nothing: 'none', 'cannot read': 'none', letters: 'letters', letter: 'letters', words: 'words', word: 'words', sentences: 'sentences', sentence: 'sentences', stories: 'stories', story: 'stories', paragraph: 'stories' },
}
const pick = (field, text) => SYNONYMS[field][String(text ?? '').trim().toLowerCase()] ?? ''

export const PASTE_FORMAT = 'Name or code, girl/boy, attendance %, age-for-grade (on age / 1 / 2+), test (pass / borderline / fail), reading (none / letters / words / sentences / stories)'
export const PASTE_EXAMPLE = 'Amina, girl, 92, on age, pass, sentences\nT07, boy, 78, 2+, fail, letters'

// One student per line; columns separated by commas or tabs (a spreadsheet copy uses tabs).
// Returns [{ line, value, errors }] so the teacher can see and fix any bad lines before adding.
export function parsePastedList(text){
  return text.split(/\r?\n/).map((line, index) => ({ line, number: index + 1 })).filter(({ line }) => line.trim())
    .map(({ line, number }) => {
      const [label, gender, attendance, age, test, reading] = line.split(/\t|,/).map((cell) => cell.trim())
      const form = {
        label, attendance,
        gender: pick('gender', gender), ageForGrade: pick('ageForGrade', age), test: pick('test', test), reading: pick('reading', reading),
      }
      const { errors, value } = validateStudent(form)
      return { number, line, value, errors: Object.values(errors) }
    })
}
