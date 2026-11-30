// Add or edit one student. Designed to be fast: sensible defaults, one row of choices each,
// Enter saves. A code or first name only: never a full name.
import { useRef, useState } from 'react'
import { AGE_FOR_GRADE, GENDERS, READING_LEVELS, TEST_RESULTS } from '../../config/trackerRules'
import { EMPTY_STUDENT, LABEL_MAX, validateStudent } from '../../tracker/students'

function Choice({ name, label, options, value, onChange, error }){
  return (
    <fieldset className="choice-field" aria-describedby={error ? `${name}-error` : undefined}>
      <legend>{label}</legend>
      <div className="choice-row">
        {options.map((option) => (
          <label key={option.id} className={value === option.id ? 'choice is-selected' : 'choice'}>
            <input type="radio" name={name} value={option.id} checked={value === option.id} onChange={() => onChange(option.id)} />
            {option.label}
          </label>
        ))}
      </div>
      {error && <span className="field-error" id={`${name}-error`}>{error}</span>}
    </fieldset>
  )
}

export default function StudentForm({ initial, submitLabel, onSave, onCancel }){
  const [form, setForm] = useState(() => ({ ...EMPTY_STUDENT, ...initial, attendance: initial?.attendance ?? '' }))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const firstField = useRef(null)
  const set = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function submit(event){
    event.preventDefault()
    const { errors: found, value } = validateStudent(form)
    setErrors(found)
    if(Object.keys(found).length) {
      return
    }
    setSaving(true)
    const ok = await onSave(value)
    setSaving(false)
    // Adding: clear the form for the next student and jump back to the first field.
    if(ok && !initial){
      setForm((current) => ({ ...EMPTY_STUDENT, ageForGrade: current.ageForGrade }))
      firstField.current?.focus()
    }
  }

  return (
    <form className="student-form" onSubmit={submit} noValidate>
      <div className="student-form-row">
        <div className="form-field">
          <label htmlFor="student-label">Code or first name</label>
          <input id="student-label" ref={firstField} value={form.label} maxLength={LABEL_MAX} autoComplete="off"
            onChange={(event) => set('label')(event.target.value)} aria-invalid={Boolean(errors.label)}
            aria-describedby={errors.label ? 'student-label-error' : 'student-label-hint'} />
          {errors.label ? <span className="field-error" id="student-label-error">{errors.label}</span>
            : <span className="field-hint" id="student-label-hint">No full names.</span>}
        </div>
        <div className="form-field">
          <label htmlFor="student-attendance">Attendance, last 30 days (%)</label>
          <input id="student-attendance" inputMode="numeric" value={form.attendance} onChange={(event) => set('attendance')(event.target.value)}
            aria-invalid={Boolean(errors.attendance)} aria-describedby={errors.attendance ? 'student-attendance-error' : undefined} placeholder="e.g. 82" />
          {errors.attendance && <span className="field-error" id="student-attendance-error">{errors.attendance}</span>}
        </div>
      </div>
      <Choice name="student-gender" label="Gender" options={GENDERS} value={form.gender} onChange={set('gender')} error={errors.gender} />
      <Choice name="student-age" label="Age for grade" options={AGE_FOR_GRADE} value={form.ageForGrade} onChange={set('ageForGrade')} error={errors.ageForGrade} />
      <Choice name="student-test" label="Latest test" options={TEST_RESULTS} value={form.test} onChange={set('test')} error={errors.test} />
      <Choice name="student-reading" label="Reading level" options={READING_LEVELS} value={form.reading} onChange={set('reading')} error={errors.reading} />
      <div className="panel-actions">
        <button type="submit" className="panel-btn is-primary" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
        <button type="button" className="panel-btn" onClick={onCancel}>{initial ? 'Cancel' : 'Done'}</button>
      </div>
    </form>
  )
}
