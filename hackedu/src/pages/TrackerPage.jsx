// Transition Tracker (#/tracker): "Which students might leave before secondary, and why?"
// #/tracker            → my classes (and "New class")
// #/tracker?class=ID   → one class: summary, one-click actions, check-ins, all students
// Only the signed-in teacher can see their classes (firestore.rules). Nothing is sent to AI.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ClipboardPaste, Lock, Plus, Trash2, UserPlus } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { friendlyError } from '../auth/friendlyErrors'
import { navigate } from '../useHashRoute'
import { classActions, classSummary, withFlags } from '../tracker/summary'
import {
  addStudents, createClass, deleteClass, deleteStudent, setReason, setStatus, updateStudent, watchClasses, watchStudents,
} from '../tracker/trackerApi'
import ConfirmDialog from '../components/ConfirmDialog'
import RulesInfo from '../components/tracker/RulesInfo'
import ClassSummary from '../components/tracker/ClassSummary'
import ClassActions from '../components/tracker/ClassActions'
import CheckInList from '../components/tracker/CheckInList'
import StudentTable from '../components/tracker/StudentTable'
import StudentForm from '../components/tracker/StudentForm'
import PasteList from '../components/tracker/PasteList'
import ParentSheet from '../components/tracker/ParentSheet'

const classLink = (id) => `#/tracker?class=${encodeURIComponent(id)}`

function PrivacyNote() {
  return (
    <p className="privacy-note">
      <Lock size={14} strokeWidth={1.5} aria-hidden="true" />
      Only you can see your classes. Nothing here is sent to AI. Use a code or first name, never a full name.
    </p>
  )
}

// ---------- Class list ----------
function ClassList({ uid, classes }) {
  const [form, setForm] = useState({ name: '', grade: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (!form.name.trim()) return setError('Give the class a name, e.g. “Grade 6B”.')
    setSaving(true)
    try {
      const id = await createClass(uid, form)
      navigate(classLink(id))
    } catch (caught) {
      setError(friendlyError(caught))
      setSaving(false)
    }
  }

  return (
    <>
      {classes.length > 0 && (
        <ul className="class-list">
          {classes.map((c) => (
            <li key={c.id}>
              <a className="class-card report-glass" href={classLink(c.id)}>
                <strong>{c.name}</strong>
                <span>{c.grade || 'No grade set'}</span>
                {c.isDemo && <span className="demo-badge">Demo data</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
      <form className="report-glass new-class" onSubmit={submit} noValidate>
        <h2>{classes.length ? 'Add another class' : 'Start with your class'}</h2>
        <p className="field-hint">Best for the last year of primary, where most students leave.</p>
        <div className="student-form-row">
          <div className="form-field">
            <label htmlFor="class-name">Class name</label>
            <input id="class-name" value={form.name} maxLength={60} placeholder="e.g. Grade 6B" aria-invalid={Boolean(error)}
              aria-describedby={error ? 'class-error' : undefined} onChange={(event) => { setForm({ ...form, name: event.target.value }); setError('') }} />
          </div>
          <div className="form-field">
            <label htmlFor="class-grade">Grade (optional)</label>
            <input id="class-grade" value={form.grade} maxLength={30} placeholder="e.g. Grade 6" onChange={(event) => setForm({ ...form, grade: event.target.value })} />
          </div>
        </div>
        {error && <p className="field-error" id="class-error" role="alert">{error}</p>}
        <button type="submit" className="panel-btn is-primary" disabled={saving}>
          <Plus size={16} strokeWidth={1.5} aria-hidden="true" /> {saving ? 'Creating…' : 'Create class'}
        </button>
      </form>
    </>
  )
}

// ---------- One class ----------
function ClassView({ uid, schoolClass, profile }) {
  const [students, setStudents] = useState(null)
  const [error, setError] = useState(null)
  const [mode, setMode] = useState(null) // 'add' | 'paste' | null
  const [editing, setEditing] = useState(null)
  const [confirm, setConfirm] = useState(null) // { kind: 'student', student } | { kind: 'class' }
  const [notice, setNotice] = useState('')

  useEffect(() => watchStudents(uid, schoolClass.id, setStudents, setError), [uid, schoolClass.id])

  const flagged = useMemo(() => withFlags(students ?? []), [students])
  const summary = useMemo(() => classSummary(flagged), [flagged])
  const actions = useMemo(() => classActions(flagged), [flagged])

  // Every write reports a friendly error instead of failing silently. Returns true on success.
  async function attempt(task, success) {
    try {
      await task()
      if (success) setNotice(success)
      return true
    } catch (caught) {
      setNotice(friendlyError(caught))
      return false
    }
  }

  const add = (list) => attempt(() => addStudents(uid, schoolClass.id, list), `Added ${list.length} student${list.length === 1 ? '' : 's'}.`)
  async function saveEdit(value) {
    const ok = await attempt(() => updateStudent(schoolClass.id, editing, value), `Saved ${value.label}.`)
    if (ok) setEditing(null)
    return ok
  }
  async function confirmDelete() {
    if (confirm.kind === 'student') {
      await attempt(() => deleteStudent(schoolClass.id, confirm.student.id), `Deleted ${confirm.student.label}.`)
      setConfirm(null)
    } else {
      setConfirm(null)
      const ok = await attempt(() => deleteClass(schoolClass.id, (students ?? []).map((s) => s.id)))
      if (ok) navigate('#/tracker')
    }
  }

  if (error) return <p className="page-status" role="alert">{friendlyError(error)}</p>
  if (!students) return <p className="page-status" role="status">Loading your class…</p>

  return (
    <>
      <div className="class-title">
        <a className="link-btn" href="#/tracker"><ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" /> All classes</a>
        <h2>{schoolClass.name} {schoolClass.isDemo && <span className="demo-badge">Demo data</span>}</h2>
        {schoolClass.grade && <p className="field-hint">{schoolClass.grade} · {students.length} students</p>}
      </div>
      <RulesInfo />
      {notice && <p className="tracker-notice" role="status">{notice}</p>}

      {students.length > 0 && (
        <>
          <ClassSummary summary={summary} />
          <ClassActions actions={actions} onPrint={() => window.print()} />
          <CheckInList students={flagged}
            onReason={(student, reason) => attempt(() => setReason(schoolClass.id, student.id, reason))}
            onStatus={(student, status) => attempt(() => setStatus(schoolClass.id, student.id, status),
              status === 'back_on_track' ? `${student.label} is back on track.` : `${student.label} needs a check-in again.`)} />
        </>
      )}

      <section className="all-students" aria-labelledby="students-title">
        <div className="section-head">
          <h2 id="students-title">All students</h2>
          <div className="panel-actions">
            <button type="button" className="panel-btn is-primary" onClick={() => { setMode('add'); setEditing(null) }} aria-expanded={mode === 'add'}>
              <UserPlus size={16} strokeWidth={1.5} aria-hidden="true" /> Add student
            </button>
            <button type="button" className="panel-btn" onClick={() => { setMode('paste'); setEditing(null) }} aria-expanded={mode === 'paste'}>
              <ClipboardPaste size={16} strokeWidth={1.5} aria-hidden="true" /> Paste a list
            </button>
          </div>
        </div>
        {mode === 'add' && <div className="report-glass tracker-form"><StudentForm submitLabel="Add student" onSave={(value) => add([value])} onCancel={() => setMode(null)} /></div>}
        {mode === 'paste' && <div className="report-glass tracker-form"><PasteList onAdd={add} onCancel={() => setMode(null)} /></div>}
        {editing && (
          <div className="report-glass tracker-form">
            <h3>Edit {editing.label}</h3>
            <StudentForm key={editing.id} initial={editing} submitLabel="Save changes" onSave={saveEdit} onCancel={() => setEditing(null)} />
          </div>
        )}
        <StudentTable students={flagged} onEdit={(student) => { setEditing(student); setMode(null) }} onDelete={(student) => setConfirm({ kind: 'student', student })} />
      </section>

      <div className="class-footer">
        <PrivacyNote />
        <button type="button" className="panel-btn is-danger" onClick={() => setConfirm({ kind: 'class' })}>
          <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" /> Delete class
        </button>
      </div>

      {/* Printed by "Print parent meeting sheet"; hidden on screen. */}
      <ParentSheet orgName={profile?.orgName} locationLabel={profile?.locationLabel} />

      {confirm && (
        <ConfirmDialog title={confirm.kind === 'class' ? `Delete ${schoolClass.name}?` : `Delete ${confirm.student.label}?`}
          onCancel={() => setConfirm(null)}
          actions={[{ label: confirm.kind === 'class' ? 'Delete class' : 'Delete student', primary: true, onClick: confirmDelete }]}>
          <p>{confirm.kind === 'class' ? `This permanently deletes the class and all ${students.length} students in it.` : 'This permanently deletes this student’s record.'} It can’t be undone.</p>
        </ConfirmDialog>
      )}
    </>
  )
}

export default function TrackerPage({ params }) {
  const { user, profile } = useAuth()
  const [classes, setClasses] = useState(null)
  const [error, setError] = useState(null)
  const classId = params.get('class')

  useEffect(() => watchClasses(user.uid, setClasses, setError), [user.uid])

  // On first arrival with exactly one class (e.g. the demo), open it straight away.
  // Only once, so "All classes" still shows the list.
  const autoOpened = useRef(false)
  useEffect(() => {
    if (!classes || autoOpened.current) return
    autoOpened.current = true
    if (classes.length === 1 && !classId) window.location.replace(classLink(classes[0].id))
  }, [classes, classId])

  const schoolClass = classes?.find((c) => c.id === classId)

  return (
    <main className="tracker-page">
      <header className="tracker-header">
        <p className="panel-tag">Transition Tracker</p>
        <h1>Which students might leave before secondary, and why?</h1>
        <p className="auth-lead">Record a few facts per student. Early-warning rules flag who needs a check-in, and the reasons turn into requests for materials.</p>
      </header>
      {error && <p className="page-status" role="alert">{friendlyError(error)}</p>}
      {!error && !classes && <p className="page-status" role="status">Loading your classes…</p>}
      {classes && classId && !schoolClass && (
        <p className="page-status">That class isn’t in your account. <a href="#/tracker">See your classes</a>.</p>
      )}
      {classes && schoolClass && <ClassView key={schoolClass.id} uid={user.uid} schoolClass={schoolClass} profile={profile} />}
      {classes && !classId && (
        <>
          <ClassList uid={user.uid} classes={classes} />
          <PrivacyNote />
        </>
      )}
    </main>
  )
}
