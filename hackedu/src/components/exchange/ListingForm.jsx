// "I need" / "I have spare" form. Location defaults to the profile location and can be changed
// for this listing with a town/city search. Errors show next to each field.
import { useState } from 'react'
import { MapPin, Search } from 'lucide-react'
import { CONDITIONS, ITEMS } from '../../exchange/config'
import { validateListingForm } from '../../exchange/matching'
import { searchPlaces } from '../../profile/location'

function Field({ id, label, error, children }) {
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <span className="field-error" id={id + '-error'}>{error}</span>}
    </div>
  )
}

export default function ListingForm({ type, initial, defaultLocation, note, busy, onSubmit }) {
  const isNeed = type === 'need'
  const [form, setForm] = useState({
    item: '', quantity: '', condition: '', acceptsNeedsRepair: false, details: '',
    location: defaultLocation, ...initial,
  })
  const [errors, setErrors] = useState({})
  const [changingPlace, setChangingPlace] = useState(false)
  const [placeQuery, setPlaceQuery] = useState('')
  const [places, setPlaces] = useState(null)
  const [placeMessage, setPlaceMessage] = useState('')
  const id = (field) => `${type}-${field}`
  const set = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((current) => ({ ...current, [field]: value }))
  }
  const describe = (field) => ({ id: id(field), 'aria-invalid': Boolean(errors[field]), 'aria-describedby': errors[field] ? id(field) + '-error' : undefined })

  async function findPlace() {
    if (!placeQuery.trim()) return
    setPlaceMessage('Searching…')
    try {
      const results = await searchPlaces(placeQuery.trim())
      setPlaces(results)
      setPlaceMessage(results.length ? '' : 'No places found. Try a nearby town or add the country.')
    } catch (error) {
      setPlaceMessage(error.message)
    }
  }

  function submit(event) {
    event.preventDefault()
    const found = validateListingForm(form, type)
    setErrors(found)
    if (!Object.keys(found).length) onSubmit(form)
  }

  return (
    <form className="listing-form" onSubmit={submit} noValidate aria-labelledby={id('title')}>
      <h2 id={id('title')}>{isNeed ? 'What do you need?' : 'What do you have spare?'}</h2>
      {note && <p className="form-note">{note}</p>}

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
          <input type="checkbox" checked={form.acceptsNeedsRepair} onChange={set('acceptsNeedsRepair')} />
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

      <Field id={id('details')} label="Details (optional)" error={errors.details}>
        <textarea {...describe('details')} rows={2} maxLength={500} value={form.details} onChange={set('details')} />
      </Field>

      <div className="listing-location">
        <span><MapPin size={14} strokeWidth={1.5} aria-hidden="true" /> {form.location?.label ?? 'No location'}</span>
        <button type="button" className="link-btn" onClick={() => setChangingPlace((value) => !value)} aria-expanded={changingPlace}>
          {changingPlace ? 'Keep this location' : 'Change'}
        </button>
      </div>
      {errors.location && <span className="field-error">{errors.location}</span>}
      {changingPlace && (
        <div className="place-search">
          <label htmlFor={id('place')}>Town or city for this listing</label>
          <div className="place-search-row">
            <input id={id('place')} value={placeQuery} onChange={(event) => setPlaceQuery(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); findPlace() } }} />
            <button type="button" className="panel-btn" onClick={findPlace}><Search size={15} strokeWidth={1.5} aria-hidden="true" /> Search</button>
          </div>
          {placeMessage && <p className="field-hint" role="status">{placeMessage}</p>}
          {places?.length > 0 && (
            <ul className="place-results">
              {places.map((place) => (
                <li key={`${place.lat},${place.lng}`}>
                  <button type="button" className="link-btn" onClick={() => {
                    setForm((current) => ({ ...current, location: place }))
                    setPlaces(null); setChangingPlace(false); setPlaceQuery('')
                  }}>{place.label}</button>
                  <span>{place.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button type="submit" className="panel-btn is-primary" disabled={busy}>
        {busy ? 'Posting…' : isNeed ? 'Post need and find spares' : 'Post spare items and find needs'}
      </button>
    </form>
  )
}
