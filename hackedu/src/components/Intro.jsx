// Explore intro: the one-time typewriter headline, the world stat line and one next step.
// The numbers come from findings.json (stalledProgress), never typed in by hand.
import { useEffect, useState } from 'react'

const title = 'View analysis throughout the world'

// Scroll to the findings below the globe (a hash link would change the page route).
function scrollToFindings() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById('key-findings')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
}

export default function Intro({ stalled, onMethods }) {
  const [letters, setLetters] = useState(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // Type the heading once and reserve its full height while it appears.
    let count = 0
    const timer = window.setInterval(() => {
      count += 1
      setLetters(count)
      if (count === title.length) window.clearInterval(timer)
    }, 48)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <section className="intro">
      <h1 className="intro-title" aria-label={title}>
        <span className="intro-title-measure" aria-hidden="true">{title}</span>
        <span className="intro-title-typed" aria-hidden="true">
          {title.slice(0, letters)}{letters < title.length && <i className="intro-caret" />}
        </span>
      </h1>

      {stalled && (
        <figure className="intro-figure">
          <strong>{Math.round(stalled.y2019 / 1e6)} million children out of school (<span className="intro-year">2019</span>).</strong>
          <figcaption>
            Progress has stalled since 2013. On current trends, about {Math.round(stalled.projection2030 / 1e6)} million in <span className="intro-year">2030</span>.
          </figcaption>
        </figure>
      )}

      <p className="intro-guide">Pick a layer to compare countries. Select a country to see why children leave and what can help.</p>
      <button type="button" className="trends-link" onClick={scrollToFindings}>See the key findings <span aria-hidden="true">↓</span></button>
      {onMethods && (
        <button type="button" className="trends-link methods-link" onClick={onMethods}>How we analyzed this</button>
      )}
    </section>
  )
}
