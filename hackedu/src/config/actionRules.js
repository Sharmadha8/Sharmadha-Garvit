// Action rules for the report's Retention and Sustainability panels.
// Every threshold, the suggestion wording and the outside links live here, so a
// number changed in this file updates the suggestion and its explanation together.
// Everything these rules produce is shown as a "Planning suggestion".

// ---------- Retention panel ----------

export const RETENTION_RULES = {
  kitsMinGap: 20, // starter kits when the primary−secondary drop is at least this (points)
  girlsBelow: 0.9, // girls' mentoring when girls per boy in secondary is below this
  boysAbove: 1.1, // boys' retention focus when girls per boy in secondary is above this
  learningBelow: 8, // hands-on learning and reading support when learning-adjusted years are below this
}

// Suggestion cards. `cite` is filled in from the country's data in report/retention.js.
export const RETENTION_CARDS = {
  starter_kits: {
    title: 'Secondary starter kits',
    text: "Collect spare books, bags and supplies so cost isn't the reason students stop.",
  },
  girls_mentoring: {
    title: "Girls' mentoring and parent sessions",
    text: 'Pair girls moving into secondary with an older mentor, and hold parent sessions on why staying in school opens more options.',
  },
  boys_retention: {
    title: "Boys' retention focus",
    text: 'Boys are the ones falling behind here. Check in early with boys who miss school or start working, and involve families.',
  },
  hands_on_reading: {
    title: 'Hands-on learning and reading support',
    text: 'Group students by reading level, not by grade, and use practical activities so they keep up and want to continue.',
  },
}

// What each country type means for action (type ids come from analysis.json).
export const TYPE_ACTIONS = {
  not_reaching: 'Many children never reach school here, so community learning and getting girls into school come first; retention support helps those who do start.',
  enrols_then_loses: 'Children start school but leave before secondary, so keeping them in school through the move to secondary is the main fix.',
  uneven: 'The move to secondary and how much students learn vary, so focus on the transition and on reading support.',
  on_track: 'Most students move on to secondary, so the biggest contribution is sharing spare materials with schools that need them.',
}

// Outside reading. Official URLs; each opens in a new tab.
export const LEARN_MORE = [
  {
    label: 'World Bank / GEEAP "Smart Buys" report',
    url: 'https://www.worldbank.org/en/topic/teachingandlearning/publication/cost-effective-approaches-to-improve-global-learning',
    why: 'Ranks cost-effective ways to improve education, based on evidence.',
  },
  {
    label: 'J-PAL education research',
    url: 'https://www.povertyactionlab.org/sector/education',
    why: 'Evaluations of what actually keeps children in school.',
  },
  {
    label: 'UNESCO Institute for Statistics (UIS)',
    url: 'https://uis.unesco.org/',
    why: 'Official enrolment data.',
  },
  {
    label: 'UNICEF education data',
    url: 'https://data.unicef.org/topic/education/overview/',
    why: 'Out-of-school children and other education resources.',
  },
]

// ---------- Sustainability panel: where to teach ----------

// The rules are checked in this order; the first one that matches is suggested.
export const VENUE_RULES = {
  endOfPrimary: {
    minPrimary: 75, // primary net enrolment, % (same year as the gap)
    minGap: 20, // primary − secondary, percentage points
  },
  community: {
    minNoSchooling: 25, // % of population with no formal education
    maxPrimary: 65, // latest primary net enrolment, % (below this)
  },
  inClass: {
    minSecondary: 65, // latest secondary net enrolment, %
    handsOnBelowLearning: 8, // learning-adjusted years; below this, explain why hands-on fits
  },
}

// What each venue looks like in practice: one activity and one handoff step.
export const VENUES = {
  end_of_primary: {
    title: 'End of primary',
    activity: 'In the last year of primary school, learners inspect worn books and learning materials, repair what they can, and record what goes back into use.',
    handoff: 'Return the repaired kits to the class teacher so the next primary group starts with them.',
  },
  community: {
    title: 'Community workshop',
    activity: 'Families and learners bring school and household items to a community session, sort what still works, repair what they can, and log what is reused.',
    handoff: 'Store the kits at the community library or centre for the next workshop group.',
  },
  in_class: {
    title: 'In class',
    activity: 'In a science or social studies unit, learners audit classroom materials, repair what they can, and track over a term how much goes back into use instead of being replaced.',
    handoff: 'Return the kits to the teacher or school library for the next class.',
  },
  local_context: {
    title: 'Local context needed',
    activity: 'Start small with a materials audit run by a local partner, then choose a setting once you know who is in school and where people gather.',
    handoff: 'Agree with the partner who keeps the kits between groups.',
  },
}
