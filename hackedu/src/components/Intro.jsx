import { useEffect, useState } from 'react'

const title = 'View analysis throughout the world'

export default function Intro({ worldTotal, onTrends }) {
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

      {worldTotal && (
        <figure className="intro-figure">
          <strong>{Math.round(worldTotal.total / 1e6)} million</strong>
          <figcaption>children and youth were out of school in <span className="intro-year">{worldTotal.year}</span>. See where the gaps are.</figcaption>
        </figure>
      )}

      <p className="intro-guide">Pick a measure to compare countries. Select a country to see its numbers and charts.</p>
      {worldTotal && (
        <button type="button" className="trends-link" onClick={onTrends}>
          World trends <span aria-hidden="true">↗</span>
        </button>
      )}
    </section>
  )
}
