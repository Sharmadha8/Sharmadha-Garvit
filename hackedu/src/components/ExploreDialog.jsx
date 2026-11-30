import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

function ExploreDialog({ title, children, onClose, wide = false }){
  const dialog = useRef(null)

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    // showModal() focuses the first button (the close X). Move focus to the field marked
    // data-autofocus instead, so keyboard users can type straight away.
    element.querySelector('[data-autofocus]')?.focus()
    return () => element.close()
  }, [])

  return (
    <dialog className={wide ? 'explore-dialog trends-dialog' : 'explore-dialog'} ref={dialog} aria-labelledby="dialog-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header className="explore-dialog-header">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon-btn" aria-label="Close dialog" onClick={onClose}><X size={18} /></button>
      </header>
      {children}
    </dialog>
  )
}

export function CountrySearch({ countries, onSelect, onClose }){
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const matches = countries
    .filter((country) => country.name.toLowerCase().includes(term) || country.code.toLowerCase() === term)
    .slice(0, 12)

  function submit(event){
    event.preventDefault()
    if(matches.length) {
      onSelect(matches[0].code)
    }
  }

  return (
    <ExploreDialog title="Find a country" onClose={onClose}>
      <form onSubmit={submit}>
        <input className="country-query" aria-label="Search by country name or code"
          placeholder="Country name or code" value={query} onChange={(event) => setQuery(event.target.value)} data-autofocus />
      </form>
      <div className="country-matches">
        {matches.map((country) => (
          <button type="button" key={country.code} onClick={() => onSelect(country.code)}>
            <span>{country.name}</span><span>{country.code}</span>
          </button>
        ))}
        {!matches.length && <p>No countries found.</p>}
      </div>
    </ExploreDialog>
  )
}

// "How we analyzed this": data sources, cleaning rules, the models and their test results,
// and the gaps in the data. Every number comes from analysis.json and findings.json.
export function HowWeAnalyzed({ analysis, findings, onClose }){
  const types = analysis?.types
  const outlook = analysis?.outlook
  const world = analysis?.worldProjection
  const gaps = findings?.dataGaps
  const millions = (value) => `${Math.round(value / 1e6)} million`

  return (
    <ExploreDialog title="How we analyzed this" onClose={onClose} wide>
      <div className="data-notes methods">
        <section>
          <h3>The data</h3>
          <p>Four public datasets, joined by country code: learning-adjusted years of school; the share of people with no formal education; net enrolment in primary and secondary school and gross enrolment in university (girls and boys); and out-of-school children of primary and secondary age (girls and boys). No other education data is used.</p>
          <p>Cleaning: only countries with a 3-letter code (regional and income groups are left out; the World row is used for world figures). A blank is missing; zero is a real value. Each figure uses its own latest year, which is always shown. Figures before 2010 are tagged “Older data”. The primary→secondary drop uses one year that has all four enrolment rates.</p>
        </section>
        {types && (
          <section>
            <h3>Country types (clustering)</h3>
            <p>K-means clustering on four standardized measures: the primary→secondary drop, learning-adjusted years, the share with no schooling, and girls per boy in secondary. {types.n} countries have all four with a drop figure from 2010 or later; the rest show “Not enough data to classify”.</p>
            <p>We compared 3 and 4 groups. Silhouette score (how well-separated the groups are, −1 to 1): {types.silhouette['3']} for 3 groups, {types.silhouette['4']} for 4. We use {types.k}, which is also simpler to read. Groups were named from their averages: {types.types.map((t) => `${t.emoji} ${t.label} (${t.count})`).join(', ')}.</p>
          </section>
        )}
        {outlook && (
          <section>
            <h3>2030 outlook (trend forecast)</h3>
            <p>For each country with at least 5 secondary enrolment figures since 2000, a straight-line trend through those figures, extended to 2030 and kept between 0 and 100%. This is a trend forecast if current patterns continue, not a prediction of policy effects.</p>
            <p>Tested on past data: we hid each country’s latest figure, fitted the trend on the rest and predicted it. Average error {outlook.backtest.mae} percentage points (median {outlook.backtest.median}) over {outlook.backtest.n} countries; predicting 5 or more years ahead, the average error is {outlook.horizonBacktest.mae} points. Curved trends were tried and weren’t clearly better, so we kept the straight line. The shaded band is ± the larger of the average error and the country’s own spread around its trend.</p>
            <p>Status: on track if the forecast reaches 95% or the current pace is at least the pace needed to reach 100% by 2030; stalled if it gains 0.2 points a year or less; otherwise too slow.</p>
          </section>
        )}
        {world && (
          <section>
            <h3>World projection</h3>
            <p>A straight-line trend through the world out-of-school totals: about {millions(world.trend2013to2019.projection2030)} in 2030 using 2013–2019 (the headline), or {millions(world.trend2010to2019.projection2030)} using 2010–2019.</p>
          </section>
        )}
        {gaps && (
          <section>
            <h3>Gaps in the data</h3>
            <p>{gaps.noOutOfSchoolData.count} countries have no out-of-school figures, including {gaps.noOutOfSchoolData.names.filter((n) => ['Nigeria', 'Pakistan', 'Afghanistan'].includes(n)).join(', ')}. For {gaps.gapBefore2010Share}% of the {gaps.gapCountries} countries with a primary→secondary figure, the latest one is from before 2010. {gaps.learning2020Equals2018} countries report exactly the same learning figure for 2020 as for 2018, so it was probably carried forward.</p>
          </section>
        )}
        <section>
          <h3>Patterns, not causes</h3>
          <p>Correlations (Spearman rank) show which measures move together. They don’t show that one causes another. Suggestions in the app are labelled “Planning suggestion” and are a starting point for local judgement.</p>
        </section>
      </div>
    </ExploreDialog>
  )
}
