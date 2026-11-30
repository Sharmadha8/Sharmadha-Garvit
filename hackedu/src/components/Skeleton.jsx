// Grey placeholder blocks shown while a page or its data loads, so the layout doesn't jump.
// Screen readers hear the label once; the blocks themselves are hidden from them.
export default function Skeleton({ label = 'Loading…', rows = 3 }) {
  return (
    <div className="skeleton" role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className="skeleton-line is-wide" aria-hidden="true" />
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton-card" aria-hidden="true" />)}
    </div>
  )
}
