import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, GraduationCap, Leaf } from 'lucide-react'
import { formatValue } from '../config/layers'
import { CountryTrends } from './AnalysisCharts'

function Metric({ label, value, unit, year, children }) {
  return (
    <div className="report-metric">
      <div className="report-metric-label">
        <h4>{label}</h4>
        {year != null && <span>{year}</span>}
      </div>
      <strong>{formatValue(value, unit)}</strong>
      {children}
    </div>
  )
}

function EnrolmentBar({ label, rate }) {
  const width = Math.max(0, Math.min(100, rate))

  return (
    <div className="report-enrolment">
      <span>{label}</span>
      <div aria-hidden="true"><i style={{ width: width + '%' }} /></div>
      <strong>{formatValue(rate, '%')}</strong>
    </div>
  )
}

export default function CountryReport({ country, shape, code, onClose, onRetention, onSustainability }) {
  const dialog = useRef(null)
  const heading = useRef(null)
  const learning = country?.learning_adjusted_years
  const noSchooling = country?.no_formal_education_pct
  const gap = country?.primary_minus_secondary_pts
  const primary = country?.primary_net_enrolment
  const secondary = country?.secondary_net_enrolment
  const outOfSchool = country?.out_of_school
  const girls = country?.secondary_girls_per_boy
  const sameYear = gap?.value != null && primary?.value != null && secondary?.value != null
    && primary.year === gap.year && secondary.year === gap.year

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    heading.current?.focus({ preventScroll: true })
    return () => element.close()
  }, [])

  return (
    <dialog className="country-report" ref={dialog} aria-labelledby="report-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="report-content">
        <header className="report-header">
          <div>
            {shape?.__region && <p className="report-region">{shape.__region}</p>}
            <h2 id="report-title" ref={heading} tabIndex={-1}>{country?.name ?? shape?.__name ?? code}</h2>
          </div>
          <button type="button" className="report-back" onClick={onClose}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to globe
          </button>
        </header>

        <div className="report-grid">
          <section className="report-glass report-enrolment-card" aria-labelledby="report-enrolment-title">
            <h3 id="report-enrolment-title">Enrolment by school level</h3>
            <Metric label="Primary-to-secondary gap" value={gap?.value} unit=" pp" year={gap?.year}>
              {sameYear ? (
                <>
                  <div className="report-bars">
                    <EnrolmentBar label="Primary" rate={primary.value} />
                    <EnrolmentBar label="Secondary" rate={secondary.value} />
                  </div>
                  <p>The bars show the share enrolled at each level in {gap.year}. The gap is the difference between those rates, in percentage points.</p>
                </>
              ) : <p>A gap needs primary and secondary enrolment figures from the same year.</p>}
            </Metric>
          </section>

          <section className="report-glass" aria-labelledby="report-access-title">
            <h3 id="report-access-title">Access to school</h3>
            <Metric label="Out of school" value={outOfSchool?.total} year={outOfSchool?.year}>
              <p>School-age children and young people outside formal schooling.</p>
              {outOfSchool?.girls != null && outOfSchool?.boys != null && (
                <p className="report-breakdown">{formatValue(outOfSchool.girls)} girls · {formatValue(outOfSchool.boys)} boys</p>
              )}
            </Metric>
            <Metric label="No formal schooling" value={noSchooling?.value} unit="%" year={noSchooling?.year}>
              <p>Share of the whole population that received no formal education.</p>
            </Metric>
          </section>

          <section className="report-glass" aria-labelledby="report-learning-title">
            <h3 id="report-learning-title">Learning and parity</h3>
            <Metric label="Learning-adjusted schooling" value={learning?.value} unit=" years" year={learning?.year}>
              <p>Estimated years of school, adjusted for how much students learned.</p>
            </Metric>
            <Metric label="Girls in secondary" value={girls?.value} year={girls?.year}>
              <p>A ratio of 1 means equal enrolment rates. Below 1 means girls enrol at a lower rate.</p>
            </Metric>
          </section>
        </div>

        <CountryTrends code={code} />

        {/* Two actions: half width each, stacked on narrow screens */}
        <div className="report-actions">
          <button type="button" className="report-action" onClick={onRetention}>
            <GraduationCap size={18} strokeWidth={1.5} aria-hidden="true" />
            <span>Retention</span>
            <ArrowRight className="report-action-arrow" size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button type="button" className="report-action" onClick={onSustainability}>
            <Leaf size={18} strokeWidth={1.5} aria-hidden="true" />
            <span>Sustainability</span>
            <ArrowRight className="report-action-arrow" size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <p className="report-note">Each figure shows its reporting year. Years can differ across measures.</p>
      </div>
    </dialog>
  )
}
