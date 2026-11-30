// Globe heading. Figures come from findings.json.
import { useEffect, useState } from 'react'
const title = 'School data around the world'

// Scroll to the findings below the globe (a hash link would change the page route).
function scrollToFindings(){
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById('key-findings')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
}

export default function Intro({ stalled, onMethods }){
  const [letters, setLetters] = useState(0)

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timer
    let count = 0
    let deleting = false

    function type(){
      count += deleting ? -1 : 1
      setLetters(count)

      let delay = deleting ? 45 : 90
      if(count === title.length){
        deleting = true
        delay = 2000
      } else if(count === 0){
        deleting = false
        delay = 600
      }
      timer = window.setTimeout(type, delay)
    }

    function restart(){
      window.clearTimeout(timer)
      count = 0
      deleting = false
      if(!motion.matches){
        timer = window.setTimeout(type, 300)
      }
    }

    restart()
    motion.addEventListener('change', restart)
    return () => {
      window.clearTimeout(timer)
      motion.removeEventListener('change', restart)
    }
  }, [])
  return (
    <section className="intro">
      <h1 className="intro-title" aria-label={title}>
        <span className="intro-title-space" aria-hidden="true">{title}</span>
        <span className="intro-title-animation" aria-hidden="true">
          {title.slice(0, letters)}<span className="intro-caret" />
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

      <p className="intro-guide">Choose a map layer, then click a country to see its school data.</p>
      <button type="button" className="trends-link" onClick={scrollToFindings}>What we found <span aria-hidden="true">↓</span></button>
      {onMethods && (
        <button type="button" className="trends-link methods-link" onClick={onMethods}>How we worked this out</button>
      )}
    </section>
  )
}
