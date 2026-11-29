// Reuse pilot planner: how many learning kits a pilot needs, and how many can be reused.
// All inputs are editable assumptions, not data.

export const PLANNER_DEFAULTS = { learners: '120', learnersPerKit: '4', kitsOnHand: '18' }

// Whole numbers only. `min` is 1 for counts that must be positive, 0 for kits on hand.
function readWhole(text, min) {
  if (!/^\d+$/.test(String(text).trim())) return { error: 'Enter a whole number.' }
  const value = Number(text)
  if (value < min) return { error: min === 1 ? 'Enter a number above 0.' : 'Enter 0 or more.' }
  return { value }
}

export function planKits(inputs) {
  const learners = readWhole(inputs.learners, 1)
  const learnersPerKit = readWhole(inputs.learnersPerKit, 1)
  const kitsOnHand = readWhole(inputs.kitsOnHand, 0) // zero kits on hand is a valid answer

  const errors = {}
  if (learners.error) errors.learners = learners.error
  if (learnersPerKit.error) errors.learnersPerKit = learnersPerKit.error
  if (kitsOnHand.error) errors.kitsOnHand = kitsOnHand.error
  if (Object.keys(errors).length) return { errors }

  const kitsNeeded = Math.ceil(learners.value / learnersPerKit.value)
  const kitsToReuse = Math.min(kitsNeeded, kitsOnHand.value)
  const kitsToSource = kitsNeeded - kitsToReuse
  return { errors: {}, kitsNeeded, kitsToReuse, kitsToSource }
}
