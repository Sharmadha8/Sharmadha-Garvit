// "I need" / "I have spare" form. Can be prefilled from the URL (e.g. the Tracker's
// "Request 4 starter kits" → item = Learning kits, quantity = 4).
// The listing is posted at your profile's place, rounded to about 1 km.
import { useState } from 'react'
import { CONDITIONS, ITEMS } from '../../exchange/config'
import { validateListingForm } from '../../exchange/matching'

export default function ListingForm({ type, initial, placeLabel, busy, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => ({
    item: initial?.item ?? '', quantity: initial?.quantity ?? '', condition: 'good', acceptsNeedsRepair: true, details: '',
  }))
  const [errors, setErrors] = useState({})
  const set = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function submit(event) {
    event.preventDefault()
    const found = validateListingForm(form, type)
    setErrors(found)
    if (!Object.keys(found).length) onSubmit(form)
  }

  const fieldError = (field) => errors[field] && <span className="field-error" id={`listing-${field}-error`}>{errors[field]}</span>
  const described = (field) => (errors[field] ? `listing-${field}-error` : undefined)

  return (
    <form className="report-glass listing-form" onSubmit={submit} noValidate aria-labelledby="listing-form-title">
      <h2 id="listing-form-title">{type === 'need' ? 'What do you need?' : 'What can you give?'}</h2>
      <div className="student-form-row">
        <div className="form-field">
          <label htmlFor="listing-item">Item</label>
          <select id="listing-item" value={form.item} onChange={(event) => set('item', event.target.value)} aria-invalid={Boolean(errors.item)} aria-describedby={described('item')}>
            <option value="">Choose an item</option>
            {ITEMS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          {fieldError('item')}
        </div>
        <div className="form-field">
          <label htmlFor="listing-quantity">How many?</label>
          <input id="listing-quantity" inputMode="numeric" value={form.quantity} onChange={(event) => set('quantity', event.target.value)}
            aria-invalid={Boolean(errors.quantity)} aria-describedby={described('quantity')} placeholder="e.g. 12" />
          {fieldError('quantity')}
        </div>
      </div>

      {type === 'spare' ? (
        <fieldset className="choice-field">
          <legend>Condition</legend>
          <div className="choice-row">
            {CONDITIONS.map((condition) => (
              <label key={condition.id} className={form.condition === condition.id ? 'choice is-selected' : 'choice'}>
                <input type="radio" name="listing-condition" value={condition.id} checked={form.condition === condition.id} onChange={() => set('condition', condition.id)} />
                {condition.label}
              </label>
            ))}
          </div>
          {fieldError('condition')}
        </fieldset>
      ) : (
        <label className="check-row">
          <input type="checkbox" checked={form.acceptsNeedsRepair} onChange={(event) => set('acceptsNeedsRepair', event.target.checked)} />
          We can use items that need a small repair
        </label>
      )}

      <div className="form-field">
        <label htmlFor="listing-details">Details (optional)</label>
        <textarea id="listing-details" rows={2} maxLength={500} value={form.details} onChange={(event) => set('details', event.target.value)}
          placeholder={type === 'need' ? 'e.g. For Grade 6 students moving to secondary.' : 'e.g. Ages 8–12, a few covers worn.'} />
        {fieldError('details')}
      </div>
      <p className="field-hint">Posted at {placeLabel}. Others see this place name and a rounded distance, never your exact location.</p>

      <div className="panel-actions">
        <button type="submit" className="panel-btn is-primary" disabled={busy}>
          {busy ? 'Posting…' : type === 'need' ? 'Post and find matches' : 'Post and find schools'}
        </button>
        <button type="button" className="panel-btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
