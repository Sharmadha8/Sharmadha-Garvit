// "Data Q&A mode": rule-based answers used when no AI key is configured.
// Each topic is matched by keywords and answered from the country's own figures and years.
// Anything else gets the fixed out-of-scope sentence.
import { OUT_OF_SCOPE } from './messages.js'
import { fmt, rankText } from './countryFacts.js'

const topics = [
  {
    // First: "how many boys are out of school" is a count question, not a ratio question.
    test: /out[\s-]of[\s-]school|not in school|outside school/i,
    answer(country) {
      const oos = country.out_of_school
      if (!oos) return null
      return `In ${oos.year}, ${fmt.whole(oos.total)} children, adolescents and youth of primary and secondary school age were out of school in ${country.name}: ${fmt.whole(oos.girls)} girls and ${fmt.whole(oos.boys)} boys.`
    },
  },
  {
    // Checked before the gap topic, so "girls in secondary" is not read as an enrolment-gap question.
    test: /\b(girls?|boys?|gender|parity|ratio)\b/i,
    answer(country) {
      const girls = country.secondary_girls_per_boy
      if (!girls) return null
      // Compare the value as shown (two decimals), so "1.00" is never called higher or lower.
      const shown = Number(fmt.ratio(girls.value))
      const meaning = shown < 1 ? 'girls enrol in secondary at a lower rate than boys'
        : shown > 1 ? 'girls enrol in secondary at a higher rate than boys' : 'girls and boys enrol at about the same rate'
      return `In ${girls.year}, ${country.name} had ${fmt.ratio(girls.value)} girls per boy in secondary school (net enrolment rates). That means ${meaning}.`
    },
  },
  {
    test: /no formal|no schooling|never (went|been|attended)|without (any )?school/i,
    answer(country) {
      const share = country.no_formal_education_pct
      if (!share) return null
      return `In ${share.year}, ${fmt.number(share.value)}% of the whole population of ${country.name} had no formal education.`
    },
  },
  {
    test: /learn|lays|quality|adjusted/i,
    answer(country) {
      const learning = country.learning_adjusted_years
      if (!learning) return null
      const rank = rankText(learning, 'highest')
      return `In ${learning.year}, schooling in ${country.name} was worth ${fmt.number(learning.value)} learning-adjusted years${rank ? ` (${rank})` : ''}. This measure adjusts years in school for how much students actually learned.`
    },
  },
  {
    test: /gap|retention|drop|enrol|primary|secondary/i,
    answer(country) {
      const gap = country.primary_minus_secondary_pts
      if (!gap) return null
      const rank = rankText(gap, 'largest')
      return `In ${gap.year}, ${fmt.number(gap.primary)}% of primary-age children in ${country.name} were enrolled in primary school and ${fmt.number(gap.secondary)}% of secondary-age young people in secondary school. The gap is the difference: ${fmt.number(gap.value)} percentage points${rank ? ` (${rank})` : ''}. It compares two age groups in the same year, so it is not a measured dropout rate.`
    },
  },
]

export function answerFromData(question, country) {
  const topic = topics.find((item) => item.test.test(question))
  // No matching topic, or the topic has no figure for this country.
  return (topic && country && topic.answer(country)) || OUT_OF_SCOPE
}
