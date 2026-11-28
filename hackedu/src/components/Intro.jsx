// Left-hand intro: title, one headline number, and the primary button.
// `worldTotal` is the latest world out-of-school figure from world.json,
// e.g. { total: 257042220, year: 2019 }, or null while loading / if missing.

export default function Intro({ worldTotal }) {
  return (
    <section className="intro">
      <h1 className="intro-title">
        Education
        <br />
        from orbit.
      </h1>

      {worldTotal && (
        <p className="intro-text">
          <span className="intro-number">{Math.round(worldTotal.total / 1e6)} million</span> children and youth were
          out of school in {worldTotal.year}.
        </p>
      )}

      {/* Placeholder: no action yet */}
      <button type="button" className="primary-btn">
        Fly to Mozambique
      </button>
    </section>
  )
}
