// Turns one country's row from countries.json into short, plain facts with years.
// Used by the server (the only data the AI model sees) and by the report.

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 1 })
const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0 })
const ratio = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const fmt = {
  number: (value) => number.format(value),
  whole: (value) => whole.format(value),
  ratio: (value) => ratio.format(value),
}

// "rank 2 of 184, largest first" or '' when the row has no rank.
export function rankText(observation, order) {
  if (!observation?.rank) return ''
  return `rank ${observation.rank} of ${observation.of}, ${order} first`
}

// One line per available figure. Missing figures are listed as "no data".
export function countryFacts(country) {
  const lines = [`Country: ${country.name} (${country.code})`]
  const add = (label, text) => lines.push(`- ${label}: ${text ?? 'no data'}`)

  const learning = country.learning_adjusted_years
  add('Learning-adjusted years of school', learning &&
    `${fmt.number(learning.value)} years (${learning.year}); ${rankText(learning, 'highest')}`)

  const gap = country.primary_minus_secondary_pts
  add('Primary-to-secondary enrolment gap', gap &&
    `${fmt.number(gap.value)} percentage points (${gap.year}); primary net enrolment ${fmt.number(gap.primary)}% ` +
    `and secondary net enrolment ${fmt.number(gap.secondary)}% in that same year; ${rankText(gap, 'largest')}. ` +
    'It compares two age groups in the same year; it is not a measured dropout rate')

  const primary = country.primary_net_enrolment
  add('Latest primary net enrolment (mean of girls and boys)', primary && `${fmt.number(primary.value)}% (${primary.year})`)

  const secondary = country.secondary_net_enrolment
  add('Latest secondary net enrolment (mean of girls and boys)', secondary && `${fmt.number(secondary.value)}% (${secondary.year})`)

  const outOfSchool = country.out_of_school
  add('Out of school (children, adolescents and youth of primary and secondary school age)', outOfSchool &&
    `${fmt.whole(outOfSchool.total)} (${outOfSchool.year}): ${fmt.whole(outOfSchool.girls)} girls and ${fmt.whole(outOfSchool.boys)} boys`)

  const noSchooling = country.no_formal_education_pct
  add('Share of the whole population with no formal education', noSchooling && `${fmt.number(noSchooling.value)}% (${noSchooling.year})`)

  const girls = country.secondary_girls_per_boy
  add('Girls per boy in secondary (net enrolment ratio, girls ÷ boys)', girls &&
    `${fmt.ratio(girls.value)} (${girls.year}); 1 means equal rates, below 1 means girls enrol at a lower rate`)

  return lines.join('\n')
}
