// Ask EcoScope: questions about the selected country only.
// With a server key it asks the AI model (which sees only this country's data).
// Without one, it answers from rules in "Data Q&A mode". The chat resets for each
// country because the report is re-created when a new country opens.
import { useEffect, useState } from 'react'
import { Send } from 'lucide-react'
import { answerFromData } from '../ask/dataAnswers'
import { MAX_QUESTION_LENGTH, OUT_OF_SCOPE, UNAVAILABLE } from '../ask/messages'

const EXAMPLES = ['What does the enrolment gap mean?', 'How many children are out of school?']

// Ask the server once per page load whether an AI key is set. No server or no key → Data Q&A mode.
let statusRequest = null
function getAskMode() {
  statusRequest ??= fetch('/api/ask/status')
    .then((response) => (response.ok ? response.json() : { ai: false }))
    .catch(() => ({ ai: false }))
    .then((status) => (status.ai ? 'ai' : 'data'))
  return statusRequest
}

export default function AskEcoScope({ country, name }) {
  const [mode, setMode] = useState('checking') // 'checking' | 'ai' | 'data'
  const [question, setQuestion] = useState('')
  const [chat, setChat] = useState([]) // [{ question, answer }]
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    getAskMode().then((nextMode) => { if (!cancelled) setMode(nextMode) })
    return () => { cancelled = true }
  }, [])

  async function ask(text) {
    const clean = text.trim().slice(0, MAX_QUESTION_LENGTH)
    if (!clean || busy || mode === 'checking') return
    setQuestion('')

    if (mode === 'data' || !country) {
      setChat((items) => [...items, { question: clean, answer: country ? answerFromData(clean, country) : OUT_OF_SCOPE }])
      return
    }

    setBusy(true)
    let answer = UNAVAILABLE
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: clean, countryCode: country.code }),
      })
      if (response.ok) answer = (await response.json()).answer || OUT_OF_SCOPE
    } catch {
      // Network failure: keep the fixed "temporarily unavailable" message.
    }
    setChat((items) => [...items, { question: clean, answer }])
    setBusy(false)
  }

  return (
    <section className="ask" aria-labelledby="ask-title">
      <div className="ask-head">
        <h4 id="ask-title" className="panel-heading">Ask about {name}</h4>
        <span className="ask-mode">
          {mode === 'ai' && 'Ask EcoScope · answers use only this country’s data'}
          {mode === 'data' && 'Data Q&A mode · rule-based answers from this country’s data'}
          {mode === 'checking' && 'Checking…'}
        </span>
      </div>

      <div className="ask-chips">
        {EXAMPLES.map((example) => (
          <button type="button" key={example} className="ask-chip" onClick={() => ask(example)} disabled={busy || mode === 'checking'}>
            {example}
          </button>
        ))}
      </div>

      {chat.length > 0 && (
        <ol className="ask-log" aria-live="polite">
          {chat.map((item, index) => (
            <li key={index}>
              <p className="ask-q">{item.question}</p>
              <p className="ask-a">{item.answer}</p>
            </li>
          ))}
        </ol>
      )}
      {busy && <p className="panel-note" role="status">Looking at the figures…</p>}

      <form className="ask-form" onSubmit={(event) => { event.preventDefault(); ask(question) }}>
        <label htmlFor="ask-input" className="visually-hidden">Your question about {name}</label>
        <input id="ask-input" value={question} maxLength={MAX_QUESTION_LENGTH} placeholder={`Ask about ${name}'s figures`}
          onChange={(event) => setQuestion(event.target.value)} />
        <button type="submit" className="icon-btn ask-send" aria-label="Send question" disabled={busy || !question.trim()}>
          <Send size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </form>
    </section>
  )
}
