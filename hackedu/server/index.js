// EcoScope server: one AI feature, the country action plan.
//
//   POST /api/action-plan { countryCode }  →  { plan, source: 'ai' | 'rules', model?, note? }
//
// The server loads ONE country's figures (with years), its type, 2030 outlook and venue rule
// result from public/data, and sends the model only that data. It never receives student data.
// The model's JSON is checked for shape and for grounding (every number must appear in the data).
// On any problem it retries once with a stricter prompt, then falls back to the rule-based plan.
//
// Run: npm run server  (reads hackedu/.env). Vite forwards /api/* here in development.
//   AI_PROVIDER=gemini (default) uses GEMINI_API_KEY and AI_MODEL (default gemma-4-31b-it)
//   AI_PROVIDER=ollama uses a local Ollama at http://localhost:11434 with OLLAMA_MODEL
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { GoogleGenAI } from '@google/genai'
import { buildPlanFacts, isValidPlan, rulePlan, ungroundedNumbers } from '../src/report/actionPlan.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const DATA = path.join(here, '../public/data')
const PORT = Number(process.env.PORT) || 8787
const PROVIDER = (process.env.AI_PROVIDER || 'gemini').toLowerCase()
const MODEL = process.env.AI_MODEL || 'gemma-4-31b-it'
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'gemma3'
const TIMEOUT_MS = 20000
const geminiKey = process.env.GEMINI_API_KEY?.trim()
const gemini = PROVIDER === 'gemini' && geminiKey ? new GoogleGenAI({ apiKey: geminiKey }) : null

// Load the data once at startup.
const readJson = (file) => JSON.parse(readFileSync(path.join(DATA, file), 'utf8'))
const stats = new Map(readJson('country-stats.json').map((country) => [country.code, country]))
const analysis = readJson('analysis.json')
const typesById = Object.fromEntries(analysis.types.types.map((type) => [type.id, type]))

function countryInputs(code) {
  const country = stats.get(code)
  if (!country) return null
  return {
    country,
    name: country.name,
    type: typesById[analysis.types.byCountry[code]] ?? null,
    outlook: analysis.outlook.byCountry[code] ?? null,
  }
}

// ---------- Prompt (all rules at the top of one user message, then the data) ----------
const PLAN_SHAPE = `{
  "mainProblem": "one or two sentences",
  "whyItMatters2030": "one or two sentences",
  "retentionFocus": ["2 to 4 short actions"],
  "sustainabilityLesson": { "venue": "where", "activity": "what learners do", "handoff": "what happens to the materials next" },
  "materialsNeeded": ["1 to 4 items"],
  "citations": ["each figure you used, with its year, e.g. Primary net enrolment 91.5% (2015)"]
}`

function buildPrompt(facts, strict) {
  return [
    'You write a short action plan for one country for EcoScope, an education data tool about keeping children in school and teaching reuse (SDG 12).',
    'RULES:',
    '1. Use ONLY the data in COUNTRY DATA below. Every number you write must appear in that data, and you must give its year.',
    '2. Do not add statistics, causes, costs, dates or names that are not in the data. Describe patterns, not causes.',
    '3. Plain language for teachers and donors. Short sentences.',
    '4. Never mention or ask for information about individual students.',
    `5. Reply with ONLY valid JSON, no markdown, no code fences, no text before or after, matching exactly this shape:\n${PLAN_SHAPE}`,
    strict ? '6. STRICT: your previous answer broke these rules. Copy numbers exactly as written in the data (you may round to fewer decimals). If unsure, leave a number out.' : '',
    '',
    'COUNTRY DATA (JSON):',
    JSON.stringify(facts, null, 2),
  ].filter(Boolean).join('\n')
}

// ---------- Model calls ----------
async function callGemini(prompt) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await gemini.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: { temperature: 0.2, maxOutputTokens: 4096, abortSignal: controller.signal },
    })
    return response.text ?? ''
  } finally {
    clearTimeout(timer)
  }
}

async function callOllama(prompt) {
  const response = await fetch('http://localhost:11434/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({ model: OLLAMA_MODEL, stream: false, format: 'json', options: { temperature: 0.2 }, messages: [{ role: 'user', content: prompt }] }),
  })
  if (!response.ok) throw new Error(`Ollama answered ${response.status}`)
  return (await response.json()).message?.content ?? ''
}

const aiAvailable = () => (PROVIDER === 'ollama' ? true : Boolean(gemini))
const callModel = (prompt) => (PROVIDER === 'ollama' ? callOllama(prompt) : callGemini(prompt))
const modelName = () => (PROVIDER === 'ollama' ? `ollama:${OLLAMA_MODEL}` : MODEL)

// Strip ``` fences (and anything around the JSON object), then parse.
function parsePlan(text) {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('No JSON object in the reply')
  return JSON.parse(cleaned.slice(start, end + 1))
}

// Try the model (with one stricter retry). Returns { plan } or { problem }.
async function aiPlan(facts) {
  let problem = ''
  for (const strict of [false, true]) {
    try {
      const plan = parsePlan(await callModel(buildPrompt(facts, strict)))
      if (!isValidPlan(plan)) { problem = 'the reply did not match the plan shape'; continue }
      const missing = ungroundedNumbers(plan, facts)
      if (missing.length) { problem = `numbers not found in the data: ${missing.join(', ')}`; continue }
      return { plan }
    } catch (error) {
      problem = error.name === 'AbortError' || error.name === 'TimeoutError' ? 'the model took too long' : `the model call failed (${error.message})`
    }
  }
  return { problem }
}

// ---------- HTTP ----------
const app = express()
app.use(express.json({ limit: '2kb' }))

app.get('/api/health', (request, response) => {
  response.json({ status: 'ok', ai: aiAvailable(), provider: PROVIDER, model: aiAvailable() ? modelName() : null })
})

app.post('/api/action-plan', async (request, response) => {
  const code = typeof request.body?.countryCode === 'string' ? request.body.countryCode.toUpperCase() : ''
  const inputs = countryInputs(code)
  if (!inputs) return response.status(400).json({ error: 'Send a known countryCode, e.g. MOZ.' })

  const facts = buildPlanFacts(inputs)
  if (aiAvailable()) {
    const result = await aiPlan(facts)
    if (result.plan) return response.json({ plan: result.plan, source: 'ai', model: modelName() })
    console.warn(`Action plan for ${code}: using the rule-based plan because ${result.problem}.`)
    return response.json({ plan: rulePlan(inputs), source: 'rules', note: 'AI unavailable' })
  }
  return response.json({ plan: rulePlan(inputs), source: 'rules', note: 'No AI key configured' })
})

app.listen(PORT, () => {
  const mode = aiAvailable() ? `AI action plans with ${modelName()}` : 'no GEMINI_API_KEY: rule-based action plans only'
  console.log(`EcoScope server on http://localhost:${PORT} · ${mode}`)
})
