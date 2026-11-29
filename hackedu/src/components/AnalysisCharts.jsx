import { useEffect, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getSeries } from '../api/countries'
import { formatValue } from '../config/layers'

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const tickStyle = { fill: '#aebdd2', fontSize: 10 }
const tooltipStyle = { background: '#111b2c', border: '1px solid #54637b', borderRadius: 6, fontSize: 12 }

function TrendChart({ title, description, records, field, unit = '', unitLabel }) {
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
            : 'No data available.'}
      </figcaption>
    </figure>
  )
}

export function WorldCharts({ world }) {
  return (
    <div className="world-charts">
      <TrendChart title="Out of school worldwide" field="total" records={world?.out_of_school_world}
        unitLabel="Unit: children and youth (count) · World series"
        description="The number of school-age children and young people outside formal schooling." />
      <TrendChart title="People with no formal schooling" field="value" unit="%" records={world?.no_formal_education_pct_world}
        unitLabel="Unit: % of population · World series"
        description="The share of the whole population with no formal education. Earlier values are historical estimates." />
    </div>
  )
}

export function CountryTrends({ code }) {
  const [result, setResult] = useState(null)

  useEffect(() => {
    let cancelled = false
    getSeries(code)
      .then((series) => {
        if (!cancelled) setResult({ series })
      })
      .catch(() => {
        if (!cancelled) setResult({ error: true })
      })
    return () => { cancelled = true }
  }, [code])

  if (!result) return <p className="trend-message" role="status">Loading country trends…</p>
  if (result.error) return <p className="trend-message">Could not load country trends.</p>

  return (
    <div className="country-trends">
      <TrendChart title="Out of school over time" field="total" records={result.series?.out_of_school}
        description="How many school-age children and young people were out of school in each reporting year." />
      <TrendChart title="Learning over time" field="value" unit=" years" records={result.series?.learning_adjusted_years}
        description="Estimated years of schooling, adjusted for how much students learned." />
    </div>
  )
}
