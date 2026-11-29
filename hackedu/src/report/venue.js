// Planning suggestion: where to teach sustainability in one country.
// Pure function: country row in, suggestion out. Thresholds live in config/actionRules.js.
import { VENUE_RULES, VENUES } from '../config/actionRules'
import { fmt } from '../ask/countryFacts'

const pct = (value) => fmt.number(value) + '%'

export function suggestVenue(country) {
  const gap = country?.primary_minus_secondary_pts
  const primary = country?.primary_net_enrolment
  const secondary = country?.secondary_net_enrolment
  const noSchooling = country?.no_formal_education_pct
  const learning = country?.learning_adjusted_years
  const { endOfPrimary, community, inClass } = VENUE_RULES

  // Each check records whether it matched, so the "How this was suggested" list can show all of them.
  const checks = []

  // 1. End of primary: most children start primary, but many are not in secondary (same year).
  const rule1 = gap != null && gap.primary >= endOfPrimary.minPrimary && gap.value >= endOfPrimary.minGap
  checks.push({
    rule: `1. End of primary: primary ≥ ${endOfPrimary.minPrimary}% and gap ≥ ${endOfPrimary.minGap} pp (same year)`,
    result: gap ? `${pct(gap.primary)} primary, ${fmt.number(gap.value)} pp gap (${gap.year})` : 'No same-year enrolment data',
    matched: rule1,
  })
  if (rule1) {
    return result('end_of_primary', checks, [
      `In ${gap.year}, ${pct(gap.primary)} of primary-age children were enrolled in primary school, but ${pct(gap.secondary)} of secondary-age young people were in secondary school, a ${fmt.number(gap.value)} percentage-point gap.`,
      'Teaching it before primary ends reaches learners who may not continue to secondary.',
    ])
  }

  // 2. Community workshop: many people never went to school, or primary enrolment is low.
  const lowSchooling = noSchooling != null && noSchooling.value >= community.minNoSchooling
  const lowPrimary = primary != null && primary.value < community.maxPrimary
  checks.push({
    rule: `2. Community workshop: no formal schooling ≥ ${community.minNoSchooling}% or primary < ${community.maxPrimary}%`,
    result: [
      noSchooling ? `${pct(noSchooling.value)} no formal schooling (${noSchooling.year})` : 'No-schooling share: no data',
      primary ? `${pct(primary.value)} primary (${primary.year})` : 'Primary: no data',
    ].join('; '),
    matched: lowSchooling || lowPrimary,
  })
  if (lowSchooling || lowPrimary) {
    const why = []
    if (lowSchooling) why.push(`In ${noSchooling.year}, ${pct(noSchooling.value)} of the population had no formal education.`)
    if (lowPrimary) why.push(`In ${primary.year}, primary net enrolment was ${pct(primary.value)}.`)
    why.push('A community session reaches people a classroom would miss.')
    return result('community', checks, why)
  }

  // 3. In class: most secondary-age young people are enrolled.
  const rule3 = secondary != null && secondary.value >= inClass.minSecondary
  checks.push({
    rule: `3. In class: secondary ≥ ${inClass.minSecondary}%`,
    result: secondary ? `${pct(secondary.value)} secondary (${secondary.year})` : 'Secondary: no data',
    matched: rule3,
  })
  if (rule3) {
    const why = [`In ${secondary.year}, secondary net enrolment was ${pct(secondary.value)}, so most young people can be reached at school.`]
    if (learning && learning.value < inClass.handsOnBelowLearning) {
      why.push(`Learning-adjusted years were ${fmt.number(learning.value)} in ${learning.year} (below ${inClass.handsOnBelowLearning}), so a hands-on activity helps learners practise the idea, not only read about it.`)
    }
    return result('in_class', checks, why)
  }

  // 4. Nothing matched: say what to check locally, including any missing figures.
  checks.push({ rule: '4. Local context needed: none of the above matched', result: '', matched: true })
  const missing = [
    !gap && 'same-year primary and secondary enrolment',
    !noSchooling && 'the share of people with no formal education',
    !secondary && 'secondary enrolment',
  ].filter(Boolean)
  const why = ['The national figures do not point clearly to one setting.']
  if (missing.length) why.push(`These datasets have no figure for ${missing.join(', ')}.`)
  why.push('Check locally: how many learners finish primary, which community spaces exist, and who could keep shared materials.')
  return result('local_context', checks, why)
}

function result(id, checks, reasons) {
  return { id, ...VENUES[id], reasons, checks }
}
