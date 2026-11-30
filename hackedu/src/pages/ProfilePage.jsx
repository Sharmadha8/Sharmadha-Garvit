// Profile setup (#/profile/setup, first login) and editing (#/profile).
// Public fields go to users/{uid}; exact coordinates and email go to the owner-only
// users/{uid}/private/info. After setup, App's redirect logic returns the user to
// where they were heading (default: the Exchange).
import { useState } from 'react'
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { LocateFixed, Search } from 'lucide-react'
import { db } from '../firebase'
import { useAuth } from '../auth/authContext'
import { friendlyError } from '../auth/friendlyErrors'
import { geohashFor, getBrowserPosition, placeNameFor, searchPlaces } from '../profile/location'
import { RADIUS_OPTIONS, ROLES } from '../profile/options'


function startingForm(profile, user) {
  return {
    displayName: profile?.displayName ?? user?.displayName ?? '',
    orgName: profile?.orgName ?? '',
    role: profile?.role ?? 'school',
    radiusMiles: String(profile?.radiusMiles ?? 25),
    contactNote: profile?.contactNote ?? '',
    // The chosen location: { lat, lng, label } or null.
    location: profile?.private?.lat != null
      ? { lat: profile.private.lat, lng: profile.private.lng, label: profile.locationLabel }
      : null,
  }
}

export default function ProfilePage({ mode }) {
  const { user, profile } = useAuth()
  const [form, setForm] = useState(() => startingForm(profile, user))
  const [errors, setErrors] = useState({})
  const [locating, setLocating] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const [placeQuery, setPlaceQuery] = useState('')
  const [places, setPlaces] = useState(null)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  const setLocation = (location) => setForm((current) => ({ ...current, location }))

  // "Use my location": browser position, then a readable name (editable below).
  async function useMyLocation() {
    setLocating(true)
    setLocationMessage('')
    setPlaces(null)
    try {
      const { lat, lng } = await getBrowserPosition()
      const label = await placeNameFor(lat, lng)
      setLocation({ lat, lng, label: label ?? '' })
      setLocationMessage(label ? 'Location found. Check the name others will see.' : 'Location found. Type a name others will see, e.g. “Maputo, Mozambique”.')
    } catch (error) {
      setLocationMessage(error.message)
    }
    setLocating(false)
  }

  // Manual fallback: search a typed town or city and pick a result.
  async function findPlace(event) {
    event.preventDefault()
    if (!placeQuery.trim()) return
    setLocating(true)
    setLocationMessage('')
    try {
      const results = await searchPlaces(placeQuery.trim())
      setPlaces(results)
      if (!results.length) setLocationMessage('No places found. Try a nearby town or add the country.')
    } catch (error) {
      setLocationMessage(error.message)
    }
    setLocating(false)
  }

  function validate() {
    const found = {}
    if (!form.displayName.trim()) found.displayName = 'Enter your name.'
    if (!form.orgName.trim()) found.orgName = 'Enter your organisation or school.'
    if (!form.location) found.location = 'Use your location or search for your town or city.'
    else if (!form.location.label.trim()) found.locationLabel = 'Enter the place name others will see.'
    return found
  }

  async function save(event) {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) return

    setSaving(true)
    setStatus('')
    try {
      const { lat, lng, label } = form.location
      const batch = writeBatch(db)
      batch.set(doc(db, 'users', user.uid), {
        displayName: form.displayName.trim(),
        orgName: form.orgName.trim(),
        role: form.role,
        locationLabel: label.trim(),
        radiusMiles: Number(form.radiusMiles),
        contactNote: form.contactNote.trim(),
        updatedAt: serverTimestamp(),
        ...(mode === 'setup' ? { createdAt: serverTimestamp() } : {}),
      }, { merge: true })
      batch.set(doc(db, 'users', user.uid, 'private', 'info'), {
        lat, lng, geohash: geohashFor(lat, lng), email: user.email ?? '', updatedAt: serverTimestamp(),
      })
      await batch.commit()
      // Setup: App sends the user on as soon as the profile exists. Edit: stay and confirm.
      if (mode === 'edit') setStatus('Profile saved.')
    } catch (error) {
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
        <p className="auth-lead">
          Other people see your organisation, your place name and a rounded distance (≈ 3 mi). Never your exact location or email.
        </p>

        <div className="form-field">
          <label htmlFor="profile-displayName">Your name</label>
          <input {...fieldProps('displayName')} autoComplete="name" value={form.displayName} onChange={set('displayName')} />
          {fieldError('displayName')}
        </div>
        <div className="form-field">
          <label htmlFor="profile-orgName">Organisation or school</label>
          <input {...fieldProps('orgName')} autoComplete="organization" value={form.orgName} onChange={set('orgName')} />
          {fieldError('orgName')}
        </div>
        <div className="form-field">
          <label htmlFor="profile-role">Role</label>
          <select id="profile-role" value={form.role} onChange={set('role')}>
            {ROLES.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}
          </select>
        </div>

        <fieldset className="location-field" aria-describedby={errors.location ? 'profile-location-error' : undefined}>
          <legend>Location</legend>
          <button type="button" className="panel-btn" onClick={useMyLocation} disabled={locating}>
            <LocateFixed size={16} strokeWidth={1.5} aria-hidden="true" />
            {locating ? 'Finding…' : 'Use my location'}
          </button>

          <div className="place-search">
            <label htmlFor="profile-place">Or type your town or city</label>
            <div className="place-search-row">
              <input id="profile-place" value={placeQuery} onChange={(event) => setPlaceQuery(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') findPlace(event) }} placeholder="e.g. Maputo" />
              <button type="button" className="panel-btn" onClick={findPlace} disabled={locating}>
                <Search size={15} strokeWidth={1.5} aria-hidden="true" /> Search
              </button>
            </div>
          </div>

          {places?.length > 0 && (
            <ul className="place-results" aria-label="Matching places">
              {places.map((place) => (
                <li key={`${place.lat},${place.lng}`}>
                  <button type="button" className="link-btn" onClick={() => { setLocation(place); setPlaces(null); setLocationMessage('Place selected.') }}>
                    {place.label}
                  </button>
                  <span>{place.detail}</span>
                </li>
              ))}
            </ul>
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
          <p className="field-hint">Place lookups use OpenStreetMap. Your exact position is stored privately and never shown to others.</p>
        </fieldset>

        <div className="form-field">
          <label htmlFor="profile-radius">Default search radius</label>
          <select id="profile-radius" value={form.radiusMiles} onChange={set('radiusMiles')}>
            {RADIUS_OPTIONS.map((miles) => <option key={miles} value={miles}>{miles} miles</option>)}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="profile-note">Contact note (optional)</label>
          <textarea id="profile-note" rows={2} maxLength={300} value={form.contactNote} onChange={set('contactNote')}
            placeholder="e.g. Pickups on weekday afternoons." />
          <span className="field-hint">Shown to people you contact. Only add a phone number or email if you want to share it.</span>
        </div>

        {status && <p className={status === 'Profile saved.' ? 'auth-notice' : 'auth-error'} role="status">{status}</p>}
        <button type="submit" className="panel-btn is-primary auth-submit" disabled={saving}>
          {saving ? 'Saving…' : mode === 'setup' ? 'Save and continue' : 'Save changes'}
        </button>
      </form>
    </main>
  )
}
