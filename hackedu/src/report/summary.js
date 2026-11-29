// One plain-language sentence for the top of the report.
// It picks the clearest issue from ranked figures, or names the data gap.
// Every sentence quotes a real figure, its year and the age group the source uses.
import { fmt } from '../ask/countryFacts'

// 0 = best placed, 1 = most concerning. Uses the stored rank and denominator.
function concern(observation, largestIsConcern) {
  if (!observation?.rank || observation.of < 2) return null
  const position = (observation.rank - 1) / (observation.of - 1)
  return largestIsConcern ? 1 - position : position
}

export function summarySentence(country, name) {
  if (!country) return `These datasets have no education figures for ${name}.`

  const gap = country.primary_minus_secondary_pts
  const learning = country.learning_adjusted_years
  const noSchooling = country.no_formal_education_pct
  const outOfSchool = country.out_of_school

  const gapConcern = concern(gap, true) // larger gap = more concern
  const learningConcern = concern(learning, false) // rank 1 = most learning, so a later rank = more concern

  const gapSentence = gap && `In ${gap.year}, ${fmt.number(gap.primary)}% of primary-age children were enrolled in primary school, but only ${fmt.number(gap.secondary)}% of secondary-age young people were in secondary school.`
  const learningSentence = learning && `In ${learning.year}, schooling in ${name} was worth ${fmt.number(learning.value)} learning-adjusted years, rank ${learning.rank} of ${learning.of} (highest first).`

  // The clearer issue is the one that ranks further toward "most concerning".
  if (gapConcern != null && gapConcern >= 0.5 && gapConcern >= (learningConcern ?? 0)) return gapSentence
  if (learningConcern != null && learningConcern >= 0.5) return learningSentence
  if (noSchooling && noSchooling.value >= 25) {
    return `In ${noSchooling.year}, ${fmt.number(noSchooling.value)}% of the population had no formal education.`
  }
  if (learningSentence) return learningSentence
  if (gap) {
    return `In ${gap.year}, ${fmt.number(gap.primary)}% of primary-age children were enrolled in primary school and ${fmt.number(gap.secondary)}% of secondary-age young people in secondary school.`
  }

  // No ranked figure: lead with what exists and name the gap in the data.
  if (outOfSchool) {
    return `In ${outOfSchool.year}, ${fmt.whole(outOfSchool.total)} children and young people of primary and secondary school age were out of school. These datasets have no learning or same-year enrolment figures for ${name}.`
  }
  if (noSchooling) {
    return `In ${noSchooling.year}, ${fmt.number(noSchooling.value)}% of the population had no formal education. These datasets have no learning or enrolment figures for ${name}.`
  }
  return `These datasets have no recent learning, enrolment or out-of-school figures for ${name}.`
}
