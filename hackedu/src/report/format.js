// Number formatting shared by the report, the action plan and the server.
const oneDecimal = new Intl.NumberFormat('en', { maximumFractionDigits: 1 })
const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0 })

export const fmt = {
  pct: (value) => `${oneDecimal.format(value)}%`,
  number: (value) => oneDecimal.format(value),
  whole: (value) => whole.format(value),
  ratio: (value) => value.toFixed(2),
  millions: (value) => `${oneDecimal.format(value / 1e6)} million`,
}
