// Key findings under the globe: five cards, each with ONE small chart and ONE plain sentence.
// Every number comes from findings.json / country-stats.json (computed by build_education.py).
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from 'recharts'
import { OUTLOOK_INFO } from '../config/layers'

const tick = { fill: '#aebdd2', fontSize: 10 }
const tipStyle = { background: '#111b2c', border: '1px solid #54637b', borderRadius: 6, fontSize: 12 }
const millions = (value) => (value / 1e6).toFixed(1)
const rho = (value) => value.toFixed(2).replace('-', '−')
// Short axis labels so long names ("Central African Republic") don't wrap and overlap.
const NO_BREAK_SPACE = String.fromCharCode(160)
// Non-breaking spaces stop the chart library from wrapping a name onto two lines.
const shortName = (name) => (name.length > 13 ? name.slice(0, 12) + '…' : name).replace(/ /g, NO_BREAK_SPACE)

function FindingCard({ number, title, sentence, note, children }) {
  return (
    <article className="explore-card finding-card">
      <p className="finding-number">Finding {number}</p>
      <h3>{title}</h3>
      <div className="finding-chart" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>{children}</ResponsiveContainer>
      </div>
      <p className="finding-sentence">{sentence}</p>
      <p className="explore-card-note">{note}</p>
    </article>
  )
}

export default function KeyFindings({ findings, stats }) {
  const stalled = findings.stalledProgress
  const bottleneck = findings.secondaryBottleneck
  const learning = findings.leavingAndLearning
  const gender = findings.genderSeparate
  const outlook = findings.outlook2030

  // Finding 1 chart: the real world series, plus a dashed line from 2019 to the 2030 projection.
  const worldPoints = [
    ...stalled.series.map((p) => ({ year: p.year, actual: p.value })),
    { year: 2030, projected: stalled.projection2030 },
  ]
  worldPoints.find((p) => p.year === 2019).projected = stalled.y2019

  // Finding 2 chart: primary vs secondary for countries with recent same-year figures.
  const enrolment = stats.filter((c) => c.gap && c.gap.year >= 2010).map((c) => ({ name: c.name, primary: c.gap.primary, secondary: c.gap.secondary }))

  const outlookBars = [
    { id: 'on_track', count: outlook.onTrack },
    { id: 'too_slow', count: outlook.tooSlow },
    { id: 'stalled', count: outlook.stalled },
  ].map((bar) => ({ ...bar, label: OUTLOOK_INFO[bar.id].label.replace(' for 2030', '') }))

  return (
    <section className="key-findings" aria-labelledby="findings-title">
      <h2 id="findings-title">Key findings</h2>
      <div className="findings-grid">
        <FindingCard number={1} title="Progress has stalled"
          sentence={`Out-of-school numbers fell by about ${millions(-stalled.perYearBefore2013)} million a year until 2013, but only ${millions(-stalled.perYearAfter2013)} million a year since.`}
          note={`World: ${millions(stalled.peak.value)}M at the peak (${stalled.peak.year}), ${millions(stalled.y2019)}M in 2019. Dashed: about ${Math.round(stalled.projection2030 / 1e6)}M in 2030 if the 2013–2019 trend continues.`}>
          <LineChart data={worldPoints} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#a8bbdd25" vertical={false} />
            <XAxis dataKey="year" type="number" domain={['dataMin', 2030]} tick={tick} tickLine={false} axisLine={false} tickCount={4} />
            <YAxis tick={tick} tickLine={false} axisLine={false} width={38} tickFormatter={(v) => `${Math.round(v / 1e6)}M`} domain={[0, 'auto']} />
            <Tooltip contentStyle={tipStyle} formatter={(v) => [`${millions(v)} million`, 'Out of school']} labelFormatter={(y) => y} />
            <Line dataKey="actual" stroke="#a4cfef" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line dataKey="projected" stroke="#ffc890" strokeWidth={2} strokeDasharray="4 4" dot={false} connectNulls isAnimationActive={false} />
          </LineChart>
        </FindingCard>

        <FindingCard number={2} title="Secondary is the bottleneck"
          sentence="Most countries get children into primary school. They lose them at the move to secondary."
          note={`The drop moves with secondary enrolment (ρ = ${rho(bottleneck.gapVsSecondary.rho)}) far more than with primary (ρ = ${rho(bottleneck.gapVsPrimary.rho)}). ${bottleneck.n} countries, figures from 2010 or later.`}>
          <ScatterChart margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#a8bbdd25" />
            <XAxis dataKey="primary" type="number" name="Primary %" domain={[0, 100]} tick={tick} tickLine={false} axisLine={false} tickCount={3} label={{ value: 'Primary %', fill: '#8392a8', fontSize: 10, position: 'insideBottomRight', offset: 0 }} />
            <YAxis dataKey="secondary" type="number" name="Secondary %" domain={[0, 100]} tick={tick} tickLine={false} axisLine={false} width={30} tickCount={3} />
            <Tooltip contentStyle={tipStyle} formatter={(v, n) => [`${Number(v).toFixed(1)}%`, n]} />
            <Scatter data={enrolment} fill="#a4cfef" isAnimationActive={false} />
          </ScatterChart>
        </FindingCard>

        <FindingCard number={3} title="Leaving early, learning less"
          sentence="Where fewer young people reach secondary school, children also learn less."
          note={`Secondary enrolment and learning-adjusted years rise together (ρ = ${rho(learning.secondaryVsLearning.rho)}, ${learning.secondaryVsLearning.n} countries). A pattern, not proof of cause.`}>
          <ScatterChart margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#a8bbdd25" />
            <XAxis dataKey="secondary" type="number" name="Secondary %" domain={[0, 100]} tick={tick} tickLine={false} axisLine={false} tickCount={3} label={{ value: 'Secondary %', fill: '#8392a8', fontSize: 10, position: 'insideBottomRight', offset: 0 }} />
            <YAxis dataKey="learningYears" type="number" name="Learning years" tick={tick} tickLine={false} axisLine={false} width={30} tickCount={3} />
            <Tooltip contentStyle={tipStyle} formatter={(v, n) => [Number(v).toFixed(1), n]} />
            <Scatter data={learning.scatter} fill="#c8afd2" isAnimationActive={false} />
          </ScatterChart>
        </FindingCard>

        <FindingCard number={4} title="Gender is a separate problem"
          sentence="The gender gap barely moves with the other gaps, so it needs its own fix."
          note={`Lowest: ${gender.lowestRatios[0].name}, ${gender.lowestRatios[0].value} girls per boy in secondary (${gender.lowestRatios[0].year}). In ${gender.countriesAbove105} of ${gender.nRecent} countries, boys are behind (ratio above 1.05). 1 = equal.`}>
          <BarChart data={gender.lowestRatios} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
            <XAxis type="number" domain={[0, 1.2]} tick={tick} tickLine={false} axisLine={false} tickCount={4} />
            <YAxis type="category" dataKey="name" tick={{ ...tick, fontSize: 9 }} tickLine={false} axisLine={false} width={84} interval={0} tickFormatter={shortName} />
            <Tooltip contentStyle={tipStyle} formatter={(v, n, item) => [`${v} girls per boy (${item.payload.year})`, 'Secondary']} />
            <ReferenceLine x={1} stroke="#ffc890" strokeDasharray="3 3" />
            <Bar dataKey="value" fill="#e5675f" isAnimationActive={false} barSize={7} />
          </BarChart>
        </FindingCard>

        <FindingCard number={5} title="The 2030 outlook"
          sentence={`${outlook.tooSlow + outlook.stalled} of ${outlook.n} countries are moving too slowly or have stalled on secondary enrolment.`}
          note={`Trend forecast if current patterns continue, for countries with at least 5 secondary figures since 2000. On track: ${outlook.onTrack} · Too slow: ${outlook.tooSlow} · Stalled: ${outlook.stalled}.`}>
          <BarChart data={outlookBars} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval={0} />
            <YAxis tick={tick} tickLine={false} axisLine={false} width={28} />
            <Tooltip contentStyle={tipStyle} formatter={(v) => [`${v} countries`, '']} />
            <Bar dataKey="count" isAnimationActive={false}>
              {outlookBars.map((bar) => <Cell key={bar.id} fill={OUTLOOK_INFO[bar.id].color} />)}
            </Bar>
          </BarChart>
        </FindingCard>
      </div>
    </section>
  )
}
