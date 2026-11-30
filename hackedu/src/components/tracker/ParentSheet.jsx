// Parent meeting sheet (printed). No student names on it: one sheet for any family.
// Uses the school's country figures from the datasets when its place name matches a country.
// Careful wording: school opens more options; it never "guarantees" anything.
import { useEffect, useState } from 'react'
import { getCountryStats } from '../../api/data'
import { summarySentence } from '../../report/summary'

// "Maputo, Mozambique" → the Mozambique row of country-stats.json (or null).
function countryFor(stats, locationLabel){
  const name = locationLabel?.split(',').at(-1)?.trim().toLowerCase()
  return stats.find((country) => country.name.toLowerCase() === name) ?? null
}

export default function ParentSheet({ orgName, locationLabel }){
  const [country, setCountry] = useState(null)
  useEffect(() => {
    let cancelled = false
    getCountryStats().then((stats) => { if(!cancelled) {
      setCountry(countryFor(stats, locationLabel))
    } }).catch(() => {})
    return () => { cancelled = true }
  }, [locationLabel])

  return (
    <article className="parent-sheet" aria-label="Parent meeting sheet (for printing)">
      <p className="sheet-org">{orgName}</p>
      <h2>Keeping your child in school</h2>
      {country && country.gap && <p>{summarySentence(country, country.name)} Many children stop at the move to secondary school.</p>}
      <h3>Why it matters</h3>
      <ul>
        <li>Staying in school opens more options for further study and work.</li>
        <li>The last year of primary is when many children leave. A little support now can help.</li>
      </ul>
      <h3>How the school can help</h3>
      <ul>
        <li>Reused books, bags, uniforms and supplies are available, so cost doesn’t have to stop your child.</li>
        <li>We can agree a plan that fits around family work, such as homework time or flexible hours.</li>
        <li>Your child’s teacher will check in regularly and tell you how they are doing.</li>
      </ul>
      <h3>Our plan together</h3>
      <div className="sheet-lines" aria-hidden="true"><span /><span /><span /></div>
      <p className="sheet-sign">Date: ____________ &nbsp; Parent or guardian: ____________________ &nbsp; Teacher: ____________________</p>
      {country?.gap && <p className="sheet-source">Figures: EcoScope, from the provided education datasets ({country.gap.year}).</p>}
    </article>
  )
}
