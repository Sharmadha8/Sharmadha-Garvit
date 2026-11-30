// 2030 outlook card: real secondary enrolment (solid), the trend forecast (dashed) with a shaded
// uncertainty band, and a 2030 marker. Labelled as a trend forecast, with its tested error.
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { OUTLOOK_INFO } from '../config/layers'

const tick = { fill: '#aebdd2', fontSize: 10 }
const tipStyle = { background: '#111b2c', border: '1px solid #54637b', borderRadius: 6, fontSize: 12 }
const signed = (value) => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(1)}`

// One row per year: actual value, trend value and band [low, high].
// The trend line and band live in the country's series file (analysis.json only has the summary),
// so the chart fills in once that file has loaded.
function chartRows(series){
  const rows = new Map()
  const row = (year) => rows.get(year) ?? rows.set(year, { year }).get(year)
  for(const point of series?.years ?? []) if(point.secondary != null) {
    row(point.year).actual = point.secondary
  }
  for(const point of series?.outlook?.trend ?? []) row(point.year).trend = point.value
  for(const point of series?.outlook?.band ?? []) row(point.year).band = [point.low, point.high]
  return [...rows.values()].sort((a, b) => a.year - b.year)
}

export default function OutlookCard({ outlook, series, forecastError }){
  if(!outlook){
    return (
      <section className="report-glass outlook-card" aria-labelledby="report-outlook-title">
        <h3 id="report-outlook-title">2030 outlook</h3>
        <p className="outlook-empty">Not enough data to forecast. A trend needs at least 5 secondary enrolment figures since 2000.</p>
      </section>
    )
  }
  const info = OUTLOOK_INFO[outlook.status]
  const rows = chartRows(series)

  return (
    <section className="report-glass outlook-card" aria-labelledby="report-outlook-title">
      <div className="outlook-head">
        <h3 id="report-outlook-title">2030 outlook: secondary enrolment</h3>
        <span className={`badge-pill is-${outlook.status}`}>{info.emoji} {info.label}</span>
      </div>
      <p className="outlook-forecast">
        ~{Math.round(outlook.forecast2030)}% by 2030 <span>(likely range {Math.round(outlook.low2030)}–{Math.round(outlook.high2030)}%)</span>
      </p>
      <div className="outlook-plot" role="img"
        aria-label={`Secondary enrolment from ${rows[0]?.year} to ${outlook.latestYear}, with a trend forecast reaching about ${Math.round(outlook.forecast2030)}% in 2030.`}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={rows} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#a8bbdd25" vertical={false} />
            <XAxis dataKey="year" type="number" domain={['dataMin', 2030]} tick={tick} tickLine={false} axisLine={false} tickCount={5} allowDecimals={false} />
            <YAxis domain={[0, 100]} tick={tick} tickLine={false} axisLine={false} width={34} tickFormatter={(v) => `${v}%`} />
            <Tooltip contentStyle={tipStyle} labelFormatter={(year) => year}
              formatter={(value, key) => (key === 'band'
                ? [`${value[0].toFixed(0)}–${value[1].toFixed(0)}%`, 'Likely range']
                : [`${Number(value).toFixed(1)}%`, key === 'actual' ? 'Reported' : 'Trend'])} />
            <Area dataKey="band" stroke="none" fill="#ffc890" fillOpacity={0.18} isAnimationActive={false} />
            <Line dataKey="trend" stroke="#ffc890" strokeWidth={1.5} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            <Line dataKey="actual" stroke="#a4cfef" strokeWidth={2} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
            <ReferenceLine x={2030} stroke="#c8d6e8" strokeDasharray="2 3" label={{ value: '2030', fill: '#c8d6e8', fontSize: 10, position: 'insideTopRight' }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="outlook-pace">
        Current pace: <strong>{signed(outlook.currentPace)} points/yr</strong> · Needed: <strong>{signed(outlook.neededPace)} points/yr</strong>
      </p>
      <p className="report-caveat">
        Solid: reported. Dashed: trend forecast if current patterns continue. Tested on past data: average error {forecastError} points.
        {outlook.outlookStale && <> Based on data up to {outlook.latestYear}.<span className="stale-tag">Older data</span></>}
      </p>
    </section>
  )
}
