// Reuse pilot planner: how many learning kits a pilot needs, and how many can be reused.
// All inputs are editable assumptions, not data.

export const PLANNER_DEFAULTS = { learners: '120', learnersPerKit: '4', kitsOnHand: '18' }

// Positive whole numbers only (1, 2, 3 …).
function readWhole(text){
  if(!/^\d+$/.test(String(text).trim())) {
    return { error: 'Enter a whole number.' }
  }
  const value = Number(text)
  if(value < 1) {
    return { error: 'Enter a number above 0.' }
  }
  return { value }
}

export function planKits(inputs){
  const learners = readWhole(inputs.learners)
  const learnersPerKit = readWhole(inputs.learnersPerKit)
  const kitsOnHand = readWhole(inputs.kitsOnHand)

  const errors = {}
  if(learners.error) {
    errors.learners = learners.error
  }
  if(learnersPerKit.error) {
    errors.learnersPerKit = learnersPerKit.error
  }
  if(kitsOnHand.error) {
    errors.kitsOnHand = kitsOnHand.error
  }
  if(Object.keys(errors).length) {
    return { errors }
  }

  const kitsNeeded = Math.ceil(learners.value / learnersPerKit.value)
  const kitsToReuse = Math.min(kitsNeeded, kitsOnHand.value)
  const kitsToSource = kitsNeeded - kitsToReuse
  return { errors: {}, kitsNeeded, kitsToReuse, kitsToSource }
}
