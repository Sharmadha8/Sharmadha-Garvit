// Every student in the class, with Edit and Delete. Scrolls sideways on narrow screens.
import { Pencil, Trash2 } from 'lucide-react'
import { AGE_FOR_GRADE, GENDERS, labelOf, READING_LEVELS, TEST_RESULTS } from '../../config/trackerRules'

export default function StudentTable({ students, onEdit, onDelete }){
  if(!students.length) {
    return <p className="summary-empty">No students yet. Add them one by one, or paste a list.</p>
  }
  return (
    <div className="student-table-wrap" tabIndex={0} role="region" aria-label="All students (scrolls sideways)">
      <table className="student-table">
        <thead>
          <tr>
            <th scope="col">Student</th><th scope="col">Gender</th><th scope="col">Attendance</th><th scope="col">Age for grade</th>
            <th scope="col">Test</th><th scope="col">Reading</th><th scope="col">Status</th><th scope="col"><span className="visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr key={student.id} className={student.needsCheckIn ? 'is-flagged' : undefined}>
              <th scope="row">{student.label}</th>
              <td>{labelOf(GENDERS, student.gender)}</td>
              <td>{student.attendance}%{student.previousAttendance != null && student.previousAttendance !== student.attendance && <span className="was"> (was {student.previousAttendance}%)</span>}</td>
              <td>{labelOf(AGE_FOR_GRADE, student.ageForGrade)}</td>
              <td>{labelOf(TEST_RESULTS, student.test)}</td>
              <td>{labelOf(READING_LEVELS, student.reading)}</td>
              <td>{student.needsCheckIn ? <span className="flag-pill">Needs a check-in</span> : student.status === 'back_on_track' ? 'Back on track' : 'OK'}</td>
              <td className="row-actions">
                <button type="button" className="icon-btn" onClick={() => onEdit(student)} aria-label={`Edit ${student.label}`}><Pencil size={15} strokeWidth={1.5} aria-hidden="true" /></button>
                <button type="button" className="icon-btn" onClick={() => onDelete(student)} aria-label={`Delete ${student.label}`}><Trash2 size={15} strokeWidth={1.5} aria-hidden="true" /></button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
