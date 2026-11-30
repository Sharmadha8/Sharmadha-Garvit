import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatValue } from '../config/layers'

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const tickStyle = { fill: '#aebdd2', fontSize: 10 }
const tooltipStyle = { background: '#111b2c', border: '1px solid #54637b', borderRadius: 6, fontSize: 12 }

function TrendChart({ title, description, records, field, unit = '', unitLabel }){
  // Keep gaps in the line when a reporting row is missing its value.
  const points = (records ?? [])
    .filter((record) => Number.isFinite(record.year))
    .map((record) => ({
      year: record.year,
      value: Number.isFinite(record[field]) ? record[field] : null,
    }))
    .sort((a, b) => a.year - b.year)
  const reported = points.filter((point) => point.value != null)
  const first = reported[0]
  const last = reported.at(-1)

  return (
    <figure className="trend-chart">
      <h3>{title}</h3>
      <p>{description}</p>
      {unitLabel && <p className="trend-unit">{unitLabel}</p>}
      {reported.length > 1 && (
        <div className="trend-plot" aria-label={title} role="group">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart data={points} margin={{ top: 7, right: 14, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#a8bbdd25" vertical={false} />
              <XAxis dataKey="year" type="number" domain={['dataMin', 'dataMax']}
                tickCount={4} allowDecimals={false} tick={tickStyle} tickLine={false} axisLine={false} />
              <YAxis width={42} tickCount={4} tick={tickStyle} tickLine={false} axisLine={false}
                tickFormatter={(value) => compact.format(value) + (unit === '%' ? '%' : '')} />
              <Tooltip contentStyle={tooltipStyle} labelStyle={tickStyle}
                formatter={(value) => [formatValue(value, unit), title]} />
              <Line dataKey="value" type="linear" stroke="#a4cfef" strokeWidth={2}
                dot={reported.length <= 5} activeDot={{ r: 4 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      <figcaption>
        {reported.length > 1
          ? <>Reported value was <strong>{formatValue(first.value, unit)}</strong> in {first.year} and <strong>{formatValue(last.value, unit)}</strong> in {last.year}.</>
          : first
            ? <>One reported year. <strong>{formatValue(first.value, unit)}</strong> in {first.year}.</>
            : 'No data'}
      </figcaption>
    </figure>
  )
}

// Country trends under the report cards (series/{CODE}.json). A single observation shows as a
// dated value; missing shows "No data". The report loads the series and passes it in.
export function CountryTrends({ series, error }){
  if(error) {
    return <p className="trend-message">Could not load this country’s trends. The figures above still apply.</p>
  }
  if(!series) {
    return <p className="trend-message" role="status">Loading country trends…</p>
  }

  const outOfSchool = series.years.map((year) => ({ year: year.year, total: year.outOfSchool?.total ?? null }))
  return (
    <div className="country-trends">
      <TrendChart title="Out of school over time" field="total" records={outOfSchool}
        description="How many school-age children and young people were out of school in each reporting year." />
      <TrendChart title="Learning over time" field="learningYears" unit=" years" records={series.years}
        description="Learning-adjusted years of school: years in school, adjusted for how much students learned." />
    </div>
  )
}
