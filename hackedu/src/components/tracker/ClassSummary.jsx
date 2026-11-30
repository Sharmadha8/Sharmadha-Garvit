// Class summary: how many need a check-in, progress, and three small charts (totals only),
// each with one plain sentence. Data comes from tracker/summary.js.
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ExternalLink } from 'lucide-react'

const tick = { fill: '#aebdd2', fontSize: 11 }
const tipStyle = { background: '#111b2c', border: '1px solid #54637b', borderRadius: 6, fontSize: 12 }
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
// Short chart labels; the full wording is in the tooltip.
const shortReason = (label) => label.replace('Cost of supplies, uniform or fees', 'Cost').replace('Needed for family work or business', 'Family work')
  .replace('Early marriage or pregnancy', 'Marriage/pregnancy').replace('Distance to school', 'Distance').replace('Struggling with learning', 'Learning').replace('Other or unknown', 'Other')
const READING_COLORS = ['#e5675f', '#f0a35e', '#d8c46a', '#8fc6a0', '#6fb0d8']

export default function ClassSummary({ summary }) {
  const { needsCheckIn, backOnTrack, everFlagged, notAsked, reasons, topReason, flaggedGirls, flaggedBoys, reading, lowReaders, total } = summary
  const reasonRows = reasons.map((reason) => ({ ...reason, short: shortReason(reason.label) }))
  const maxGender = Math.max(flaggedGirls, flaggedBoys, 1)

  return (
    <section className="tracker-summary" aria-labelledby="summary-title">
      <h2 id="summary-title" className="visually-hidden">Class summary</h2>
      <div className="summary-headline report-glass">
        <p className="summary-count"><strong>{needsCheckIn.length}</strong> of {total} need a check-in</p>
        {everFlagged > 0 && (
          <>
            <div className="progress-bar" role="img" aria-label={`${backOnTrack} of ${everFlagged} flagged students back on track`}>
              <i style={{ width: `${(backOnTrack / everFlagged) * 100}%` }} />
            </div>
            <p className="summary-progress">{backOnTrack} of {everFlagged} flagged students back on track</p>
          </>
        )}
      </div>

      <div className="summary-charts">
        <article className="report-glass summary-card">
          <h3>Why they might leave</h3>
          {reasonRows.length > 0 ? (
            <div className="summary-chart" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={reasonRows} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                  <XAxis type="number" allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="short" tick={tick} tickLine={false} axisLine={false} width={110} interval={0} />
                  <Tooltip contentStyle={tipStyle} formatter={(v, n, item) => [plural(v, 'student'), item.payload.label]} cursor={{ fill: '#ffffff10' }} />
                  <Bar dataKey="count" fill="#ffc890" barSize={14} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="summary-empty">No reasons recorded yet.</p>}
          <p className="summary-sentence">
            {topReason ? `Most common reason: ${topReason.label.toLowerCase()} (${plural(topReason.count, 'student')}).` : 'Record a reason after each check-in to see the pattern.'}
            {notAsked > 0 && ` ${notAsked} not asked yet.`}
          </p>
        </article>

        <article className="report-glass summary-card">
          <h3>Girls and boys flagged</h3>
          <div className="gender-bars">
            {[['Girls', flaggedGirls], ['Boys', flaggedBoys]].map(([label, value]) => (
              <div key={label} className="gender-bar">
                <span>{label}</span>
                <div aria-hidden="true"><i style={{ width: `${(value / maxGender) * 100}%` }} /></div>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <p className="summary-sentence">
            {flaggedGirls === flaggedBoys ? `Girls and boys are flagged equally (${flaggedGirls} each).`
              : `More ${flaggedGirls > flaggedBoys ? 'girls' : 'boys'} are flagged (${Math.max(flaggedGirls, flaggedBoys)} vs ${Math.min(flaggedGirls, flaggedBoys)}).`}
          </p>
        </article>

        <article className="report-glass summary-card">
          <h3>Reading levels (whole class)</h3>
          <div className="summary-chart" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={reading} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ ...tick, fontSize: 9 }} tickLine={false} axisLine={false} interval={0}
                  tickFormatter={(label) => label.replace('Cannot read letters', 'None')} />
                <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tipStyle} formatter={(v) => [plural(v, 'student'), 'Reading level']} cursor={{ fill: '#ffffff10' }} />
                <Bar dataKey="count" isAnimationActive={false}>
                  {reading.map((level, index) => <Cell key={level.id} fill={READING_COLORS[index]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="summary-sentence">{plural(lowReaders, 'student')} read letters or less.</p>
          <p className="tarl-tip">
            <strong>Teaching at the Right Level:</strong> for part of the day, group children by reading level instead of grade.{' '}
            <a href="https://teachingattherightlevel.org/" target="_blank" rel="noopener noreferrer">
              Learn more <ExternalLink size={12} strokeWidth={1.5} aria-hidden="true" /><span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </p>
        </article>
      </div>
    </section>
  )
}
