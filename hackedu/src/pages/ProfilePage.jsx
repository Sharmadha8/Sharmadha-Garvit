// Profile setup (#/setup, first login) and editing (#/profile).
// Asks for: your name, school or organisation, role (school or donor), location and search radius.
// Only organisation, role, place name and radius are visible to others (see profile/profileApi.js).
// After setup, App's redirect logic sends the user on: to where they were heading, or to
// the Tracker (schools) / Exchange (donors).
import { useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { friendlyError } from '../auth/friendlyErrors'
import { getBrowserPosition, placeNameFor, searchPlaces } from '../profile/location'
import { RADIUS_OPTIONS, ROLES } from '../profile/options'
import { saveProfile } from '../profile/profileApi'

function startingForm(profile){
  return {
    displayName: profile?.private?.displayName ?? '',
    orgName: profile?.orgName ?? '',
    role: profile?.role === 'donor' ? 'donor' : 'school',
    radiusMiles: String(profile?.radiusMiles ?? 25),
    contactNote: profile?.private?.contactNote ?? '',
    // The chosen location: { lat, lng, label } or null.
    location: profile?.private?.lat != null
      ? { lat: profile.private.lat, lng: profile.private.lng, label: profile.locationLabel }
      : null,
  }
}

export default function ProfilePage({ mode }){
  const { user, profile, isDemo } = useAuth()
  const [form, setForm] = useState(() => startingForm(profile))
  const [errors, setErrors] = useState({})
  const [locating, setLocating] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const [placeQuery, setPlaceQuery] = useState('')
  const [places, setPlaces] = useState([])
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  // Editing a field clears its error message.
  const clearError = (...fields) => setErrors((current) => {
    const next = { ...current }
    fields.forEach((field) => delete next[field])
    return next
  })
  const set = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
    clearError(field)
  }
  const setLocation = (location) => {
    setForm((current) => ({ ...current, location }))
    clearError('location', 'locationLabel')
  }

  // "Use my location": the browser's position, named after the nearest listed city (editable below).
  async function useMyLocation(){
    setLocating(true)
    setLocationMessage('')
    try{
      const { lat, lng } = await getBrowserPosition()
      const label = placeNameFor(lat, lng)
      setLocation({ lat, lng, label: label ?? '' })
      setLocationMessage(label ? 'Location found. Check the place name others will see.' : 'Location found. Type the place name others will see, e.g. “Maputo, Mozambique”.')
    } catch(error){
      setLocationMessage(error.message)
    }
    setLocating(false)
  }

  // Fallback: type a town and pick from the short list of cities.
  async function typePlace(event){
    setPlaceQuery(event.target.value)
    setPlaces(await searchPlaces(event.target.value))
  }
  function pickPlace(place){
    setLocation({ lat: place.lat, lng: place.lng, label: place.label })
    setPlaces([])
    setPlaceQuery('')
    setLocationMessage(`Selected ${place.label}.`)
  }

  function validate(){
    const found = {}
    if(!form.displayName.trim()) {
      found.displayName = 'Enter your name.'
    }
    if(!form.orgName.trim()) {
      found.orgName = 'Enter your school or organisation.'
    }
    if(!form.location) {
      found.location = 'Use your location, or type your town and pick it from the list.'
    }
    else if(!form.location.label.trim()) {
      found.locationLabel = 'Enter the place name others will see.'
    }
    return found
  }

  async function save(event){
    event.preventDefault()
    const found = validate()
    setErrors(found)
    if(Object.keys(found).length) {
      return
    }

    setSaving(true)
    setStatus('')
    try{
      const { lat, lng, label } = form.location
      await saveProfile(user, { ...form, locationLabel: label, lat, lng }, profile)
      // Setup: App sends the user on as soon as the profile exists. Edit: stay and confirm.
      if(mode === 'edit') {
        setStatus('Profile saved.')
      }
    } catch(error){
      setStatus(friendlyError(error))
    }
    setSaving(false)
  }

  const fieldProps = (field) => ({ id: `profile-${field}`, 'aria-invalid': Boolean(errors[field]), 'aria-describedby': errors[field] ? `profile-${field}-error` : undefined })
  const fieldError = (field) => errors[field] && <span className="field-error" id={`profile-${field}-error`}>{errors[field]}</span>

  return (
    <main className="auth-page">
      <form className="auth-card profile-card" onSubmit={save} noValidate>
        <h1>{mode === 'setup' ? 'Set up your profile' : 'Your profile'}</h1>
        {isDemo && <p><span className="demo-badge">Demo data</span> This is a demo account. It ends when you sign out.</p>}
        <p className="auth-lead">
          Others see only your organisation, your place name and a rounded distance. Never your name, email or exact location.
        </p>

        <div className="form-field">
          <label htmlFor="profile-displayName">Your name</label>
          <input {...fieldProps('displayName')} autoComplete="name" value={form.displayName} onChange={set('displayName')} />
          {fieldError('displayName')}
        </div>
        <div className="form-field">
          <label htmlFor="profile-orgName">School or organisation</label>
          <input {...fieldProps('orgName')} autoComplete="organization" value={form.orgName} onChange={set('orgName')} />
          {fieldError('orgName')}
        </div>

        <fieldset className="role-field">
          <legend>I’m joining as</legend>
          <div className="role-options">
            {ROLES.map((role) => (
              <label key={role.id} className={form.role === role.id ? 'role-option is-selected' : 'role-option'}>
                <input type="radio" name="role" value={role.id} checked={form.role === role.id} onChange={set('role')} />
                <strong>{role.label}</strong>
                <span>{role.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="location-field" aria-describedby={errors.location ? 'profile-location-error' : undefined}>
          <legend>Location</legend>
          <button type="button" className="panel-btn" onClick={useMyLocation} disabled={locating}>
            <LocateFixed size={16} strokeWidth={1.5} aria-hidden="true" />
            {locating ? 'Finding…' : 'Use my location'}
          </button>

          <div className="place-search form-field">
            <label htmlFor="profile-place">Or type your town and pick it</label>
            <input id="profile-place" value={placeQuery} onChange={typePlace} placeholder="e.g. Maputo" autoComplete="off" />
          </div>
          {places.length > 0 && (
            <ul className="place-results" aria-label="Matching places">
              {places.map((place) => (
                <li key={place.label}>
                  <button type="button" className="link-btn" onClick={() => pickPlace(place)}>{place.label}</button>
                </li>
              ))}
            </ul>
          )}
          {placeQuery.trim() && places.length === 0 && (
            <p className="field-hint">That town isn’t in our short list yet. Try the nearest big city, or use your location.</p>
          )}
          {locationMessage && <p className="field-hint" role="status">{locationMessage}</p>}
          {fieldError('location')}

          {form.location && (
            <div className="form-field">
              <label htmlFor="profile-locationLabel">Place name others will see</label>
              <input {...fieldProps('locationLabel')} value={form.location.label}
                onChange={(event) => setLocation({ ...form.location, label: event.target.value })} />
              {fieldError('locationLabel')}
            </div>
          )}
          <p className="field-hint">Your exact position is stored privately and never shown to others.</p>
        </fieldset>

        <div className="form-field">
          <label htmlFor="profile-radius">How far can you travel to give or collect?</label>
          <select id="profile-radius" value={form.radiusMiles} onChange={set('radiusMiles')}>
            {RADIUS_OPTIONS.map((miles) => <option key={miles} value={miles}>{miles} miles</option>)}
          </select>
        </div>

        {mode === 'edit' && (
          <div className="form-field">
            <label htmlFor="profile-note">Contact note (optional)</label>
            <textarea id="profile-note" rows={2} maxLength={300} value={form.contactNote} onChange={set('contactNote')}
              placeholder="e.g. Pick-ups on weekday afternoons." />
            <span className="field-hint">Shared only when you accept an exchange. Add a phone number or email only if you want to.</span>
          </div>
        )}

        {status && <p className={status === 'Profile saved.' ? 'auth-notice' : 'auth-error'} role="status">{status}</p>}
        <button type="submit" className="panel-btn is-primary auth-submit" disabled={saving}>
          {saving ? 'Saving…' : mode === 'setup' ? 'Save and continue' : 'Save changes'}
        </button>
      </form>
    </main>
  )
}
