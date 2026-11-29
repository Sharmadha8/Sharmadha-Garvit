// Where to teach sustainability (SDG 12): every threshold in one place.
// The rules are checked in this order; the first one that matches is suggested.
// Change a number here and the suggestion and its "How this was suggested" text both update.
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
