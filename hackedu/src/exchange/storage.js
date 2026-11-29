// Saves the Resource Exchange in the browser (localStorage) and provides fictional seed listings.
import { LOCATIONS } from './config'

const STORAGE_KEY = 'ecoscope-exchange-v1'
const place = (id) => {
  const { label, lat, lng } = LOCATIONS.find((location) => location.id === id)
  return { id, label, lat, lng }
}

// Clearly fictional demo listings, so judges can match straight away.
export function seedExchange() {
  return {
    needs: [
      { id: 'seed-need-1', school: 'Lakeside Primary (demo, fictional)', location: place('chimoio'), item: 'books', quantity: 30, acceptsRepair: true, details: 'Readers for grades 3–5.' },
      { id: 'seed-need-2', school: 'Sunrise Community School (demo, fictional)', location: place('xai_xai'), item: 'desks', quantity: 10, acceptsRepair: false, details: '' },
    ],
    spares: [
      { id: 'seed-spare-1', donor: 'Harbour Library (demo, fictional)', location: place('matola'), item: 'learning_kits', quantity: 8, condition: 'good', details: 'Science kits, complete.' },
      { id: 'seed-spare-2', donor: 'Hilltop Secondary (demo, fictional)', location: place('beira'), item: 'learning_kits', quantity: 10, condition: 'good', details: '' },
      { id: 'seed-spare-3', donor: 'Riverside Primary (demo, fictional)', location: place('maputo'), item: 'learning_kits', quantity: 5, condition: 'needs_repair', details: 'Missing a few pieces.' },
      { id: 'seed-spare-4', donor: 'Northside College (demo, fictional)', location: place('nampula'), item: 'books', quantity: 45, condition: 'good', details: '' },
      { id: 'seed-spare-5', donor: 'Bay Primary (demo, fictional)', location: place('maputo'), item: 'desks', quantity: 6, condition: 'needs_repair', details: 'Two need new legs.' },
    ],
    matches: [],
  }
}

export function loadExchange() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (saved && Array.isArray(saved.needs) && Array.isArray(saved.spares) && Array.isArray(saved.matches)) return saved
  } catch {
    // Unreadable or blocked storage: start from the demo data.
  }
  return seedExchange()
}

export function saveExchange(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage full or blocked (private mode): the page still works for this visit.
  }
}
