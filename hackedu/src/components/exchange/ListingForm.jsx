// One form for both "I need" and "I have spare". `kind` is 'need' or 'spare'.
// Errors are shown next to each field; the parent decides what happens on a valid submit.
import { useState } from 'react'
import { CONDITIONS, ITEMS, LOCATIONS, OTHER_LOCATION } from '../../exchange/config'
import { validateListing } from '../../exchange/matching'

const EMPTY = { school: '', donor: '', locationId: '', otherLocation: '', item: '', quantity: '', condition: '', acceptsRepair: false, details: '' }

function Field({ id, label, error, children }) {
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <span className="field-error" id={id + '-error'}>{error}</span>}
    </div>
  )
}

export default function ListingForm({ kind, initial, note, onSubmit }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial })
  const [errors, setErrors] = useState({})
  const isNeed = kind === 'need'
  const nameField = isNeed ? 'school' : 'donor'
  const id = (field) => `${kind}-${field}`
  const set = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((current) => ({ ...current, [field]: value }))
  }
  // Shared props so every input announces its error to screen readers.
  const describe = (field) => ({ id: id(field), 'aria-invalid': Boolean(errors[field]), 'aria-describedby': errors[field] ? id(field) + '-error' : undefined })

  function submit(event) {
    event.preventDefault()
    const found = validateListing(form, kind)
    setErrors(found)
    if (Object.keys(found).length) return
    onSubmit(form)
    setForm(EMPTY)
  }

  return (
    <form className="listing-form" onSubmit={submit} noValidate aria-labelledby={id('title')}>
      <h2 id={id('title')}>{isNeed ? 'I need' : 'I have spare'}</h2>
      {note && <p className="form-note">{note}</p>}

      <Field id={id(nameField)} label={isNeed ? 'School name' : 'Donor or school name'} error={errors[nameField]}>
        <input {...describe(nameField)} value={form[nameField]} onChange={set(nameField)} autoComplete="organization" />
      </Field>

      <Field id={id('locationId')} label="Location" error={errors.locationId}>
        <select {...describe('locationId')} value={form.locationId} onChange={set('locationId')}>
          <option value="">Choose a demo location</option>
          {LOCATIONS.map((location) => <option key={location.id} value={location.id}>{location.label} (demo)</option>)}
          <option value={OTHER_LOCATION}>Other (distance unavailable)</option>
        </select>
      </Field>
      {form.locationId === OTHER_LOCATION && (
        <Field id={id('otherLocation')} label="Location name" error={errors.otherLocation}>
          <input {...describe('otherLocation')} value={form.otherLocation} onChange={set('otherLocation')} />
        </Field>
      )}

      <div className="form-row">
        <Field id={id('item')} label="Item" error={errors.item}>
          <select {...describe('item')} value={form.item} onChange={set('item')}>
            <option value="">Choose an item</option>
            {ITEMS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </Field>
        <Field id={id('quantity')} label="Quantity" error={errors.quantity}>
          <input {...describe('quantity')} inputMode="numeric" value={form.quantity} onChange={set('quantity')} />
        </Field>
      </div>

      {isNeed ? (
        <label className="form-check">
          <input type="checkbox" checked={form.acceptsRepair} onChange={set('acceptsRepair')} />
          Can accept items that need repair
        </label>
      ) : (
        <Field id={id('condition')} label="Condition" error={errors.condition}>
          <select {...describe('condition')} value={form.condition} onChange={set('condition')}>
            <option value="">Choose a condition</option>
            {CONDITIONS.map((condition) => <option key={condition.id} value={condition.id}>{condition.label}</option>)}
          </select>
        </Field>
      )}

      <Field id={id('details')} label="Details (optional)">
        <textarea id={id('details')} rows={2} value={form.details} onChange={set('details')} />
      </Field>

      <button type="submit" className="panel-btn is-primary">{isNeed ? 'Post need' : 'Post spare items'}</button>
    </form>
  )
}
