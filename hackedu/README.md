# EcoScope

**EcoScope finds where children drop out of school, and keeps them in with reused materials.**

10Alytics hackathon · SDG 4 (education) meets SDG 12 (responsible consumption).

## The problem → the solution

- **Problem.** About 257 million children and young people were out of school in 2019, and progress has stalled: out-of-school numbers fell by about 7.9 million a year until 2013, but only 1.1 million a year since. Most countries get children into primary school; the leak is at the move to secondary. Often the reason is cost: books, bags, uniforms and kits a family can't buy.
- **Solution.** One app, four pages:
  1. **Explore**: a 3D globe of the four datasets with country types, a 2030 outlook and five key findings.
  2. **Country**: one country's figures (each with its year), its 2030 outlook, retention and sustainability suggestions, and a one-page action plan written by Gemma from that country's data only.
  3. **Tracker**: a teacher's class list with early-warning rules that flag who needs a check-in, why, and what to request.
  4. **Exchange**: schools request materials that nearby donors have spare, instead of buying new; a counter shows items reused.

The globe and country pages are public. Tracker and Exchange need an account, or one click on **Try the demo**.

## Run it

Needs Node 22+, Python 3.11 (only to regenerate data) and, for local Firebase, the Firebase CLI (`npm install -g firebase-tools`, which needs Java 11+ for the emulators).

```bash
cd hackedu
npm install
cp .env.example .env          # fill in (see "Environment variables")
npm run dev                   # the app → http://localhost:5173
```

In more terminals, as needed:

```bash
npm run server                # action-plan server (Gemma) → http://localhost:8787, proxied at /api
npm run emulators             # local Firebase Auth + Firestore (UI http://127.0.0.1:4000)
npm run seed                  # fictional demo donors into the running emulators
```

Other commands: `npm run build`, `npm run lint`, `npm run test:rules` (emulators running), `npm run data`.

To use the emulators, set `VITE_USE_EMULATORS=true` in `.env` and restart `npm run dev`. Emulator data disappears when they stop, so seed again after restarting.

## Environment variables (`hackedu/.env`)

`.env` is git-ignored; never commit it. `.env.example` lists everything.

| Variable | For | Notes |
|---|---|---|
| `VITE_FIREBASE_*` (6 values) | Accounts, Tracker, Exchange | Firebase console → Project settings → Your apps → Config. Public by design; the security rules protect the data. |
| `VITE_USE_EMULATORS` | Local testing | `true` = Emulator Suite, `false` = the real project. |
| `GEMINI_API_KEY` | AI action plans | Server-side only; never sent to the browser. Without it, plans are rule-based. Get one at Google AI Studio. |
| `AI_MODEL` | AI action plans | Default `gemma-4-31b-it` (Gemma on the Gemini API). |
| `AI_PROVIDER`, `OLLAMA_MODEL` | Optional local AI | `AI_PROVIDER=ollama` uses a local Ollama model instead. |
| `PORT` | Action-plan server | Default `8787`. |
| `SEED_DEMO_PASSWORD` | `npm run seed -- --live` | 8+ characters; only for seeding the real project. |

Vite reads `.env` at startup: restart `npm run dev` after changing it.

## Firebase setup (once)

1. https://console.firebase.google.com → **Create a project** (the free Spark plan is enough).
2. **Add app → Web**, copy the config into `.env`.
3. **Authentication → Sign-in method**: enable **Google**, **Email/Password** and **Anonymous** (Anonymous powers "Try the demo").
4. **Firestore Database → Create database** (production mode).
5. Point the CLI at it: set `"default"` in `.firebaserc`, then `firebase login`.
6. Deploy the rules and indexes:

```bash
cd hackedu
firebase deploy --only firestore:rules,firestore:indexes
```

A new database blocks everything until the rules are deployed. The app's queries need no composite index (each filters on one field or a geohash range and sorts in the browser), so it works as soon as the rules are live; `firestore.indexes.json` is there for larger deployments.

If Firebase isn't configured, the Tracker and Exchange show this checklist instead (it's also printed in the browser console).

## Seed the demo donors

```bash
npm run seed                  # emulators
npm run seed -- --live        # real project: needs SEED_DEMO_PASSWORD; creates 4 email/password accounts on example.com
```

Fictional organisations, all named "Demo: …" and shown with a **Demo data** badge. Requests to seeded listings are accepted automatically, so the demo works without a second person. Running the script again resets each demo listing, except ones a request is currently holding.

| Organisation | Place (distance from the demo school in Maputo) | Spare items |
|---|---|---|
| Demo: Harbour Library | Matola (≈ 7 mi) | 12 learning kits, 40 books |
| Demo: Riverside Community Centre | Maputo (< 1 mi) | 15 books (need repair), 20 uniforms, 25 bags & stationery |
| Demo: Hilltop Bike Club | Marracuene (≈ 17 mi) | 6 bikes, 30 reading books |
| Demo: Coastline Secondary | Xai-Xai (≈ 92 mi, only with a wider search) | 10 learning kits, 6 desks (need repair); needs 25 reading books |

**Try the demo** signs in anonymously and creates a fictional "Demo Primary School" in Maputo with its own Grade 6 class of 30 fictional students (8 flagged; cost is the most common reason).

## Regenerate the education data

The four CSVs are in `analysis/data/` (next to `hackedu/`). Only these four datasets are used.

```bash
cd hackedu
python src/scripts/build_education.py      # or: npm run data (uses python3)
pip install -r src/scripts/requirements.txt   # first time: pandas, numpy, scikit-learn
```

It writes `public/data/`: `country-stats.json` (latest value per indicator, with year, "older data" flag and ranks), `series/{CODE}.json` (yearly values and the 2030 trend), `analysis.json` (models and backtests), `findings.json` and `world.json`. It runs sanity checks and stops loudly if one fails (e.g. Mozambique 2015 must be 91.5% primary, 19.3% secondary, a 72.2-point drop). `API.md` (repo root) documents every file and field.

## Analysis and models

All three models use only the four datasets. Each figure keeps its own year; values from before 2010 are tagged "Older data".

**1. Country types (k-means clustering).** Features: the primary→secondary drop, learning-adjusted years of school and girls per boy in secondary, for the 97 countries that have all three from 2010 or later, standardised. We compared 3 and 4 groups: silhouette 0.524 vs 0.509, so we use 3 (simpler and better separated). Groups are named from their averages: 🔴 Not reaching school (13), 🟠 Enrols, then loses them (23), 🟢 On track (61).

**2. 2030 outlook (trend forecast).** For the 136 countries with at least 5 secondary-enrolment figures since 2000, a straight-line trend is extended to 2030. **Backtest:** we hid each country's latest figure, fitted on the rest and predicted it: average error **3.09 points** (median 2.13); 5+ years ahead the average error is 6.07. Curved trends (log, logistic) weren't clearly better on both tests, so we kept the line. The shaded band is ± the larger of the average error and the country's own spread. Status compares the current pace with the pace needed to reach the target by 2030: on track 55, too slow 56, stalled 25. It is labelled "Trend forecast if current patterns continue", not a prediction.

**3. World projection.** The world out-of-school total: peak 381.7 million (1998), 263.6 million (2013), 257.0 million (2019). Extending the 2013–2019 trend gives about 240 million in 2030 (226.6 million if 2010–2019 is used).

**Findings** (Spearman correlations, countries with figures from 2010 or later):
- The drop tracks secondary enrolment (ρ = −0.91) far more than primary (ρ = −0.43), so secondary is the bottleneck.
- Secondary enrolment and learning rise together (ρ = 0.92). It is a pattern, not proof of cause.
- The gender ratio barely moves with the other gaps (|ρ| ≤ 0.14). Lowest: Chad, 0.48 girls per boy (2016). Boys are behind (ratio above 1.05) in 47 of 166 countries.

**Limitations.**
- Primary vs secondary compares two age groups in the same year; true dropout would need to follow the same students over time.
- Data years differ: 32% of drops use figures from before 2010.
- 29 countries have no out-of-school figure, including Nigeria, Pakistan and Afghanistan, so they show as "No data", never zero.
- In 20 countries the 2020 learning value equals 2018, which suggests it was carried forward.
- Linear trends can't foresee shocks (e.g. COVID-19).
- Clustering needs all three features, so 112 countries have no type.

## AI use and safeguards

The **only** AI feature is "✨ Generate action plan" on a country page.

- **Model:** Gemma (`gemma-4-31b-it`) via the Gemini API, from `server/index.js`. The key stays on the server.
- **Input:** only that one country's figures, years, type, outlook and venue rule, never student data. Tracker data is never sent anywhere.
- **Prompt:** rules first, then the country's JSON. It asks for JSON only, at temperature 0.2.
- **Checks:** the server strips code fences, parses and validates the shape, and **checks that every number in the text appears in the supplied data** (allowing for rounding). If a check fails, it retries once with stricter instructions.
- **Fallback:** if there's no key, an error, a timeout of about 20 s, or a failed check, the plan is built from the same rules and labelled **"Rule-based plan (AI unavailable)"**. The page never breaks; if the server itself is down, the browser builds the same fallback.
- **Labels:** AI plans say "Generated by Gemma from EcoScope data". Suggestions are labelled "Planning suggestion", the Tracker uses "Early-warning rules", and matching is "smart matching", not AI.

## Privacy and security

- Other users see only your **organisation name, place name and a rounded distance**. Your name, email, contact note and exact position live in an owner-only document. Listings are stored at coordinates rounded to about 1 km.
- Contact notes are shown only after a request is accepted. There is no chat.
- **Tracker:** only the teacher can read or write their classes. Students are a code or first name (one word, enforced by the rules), and check-in reasons come from a fixed list with no free text. "Delete class" removes everything.
- **Firestore rules** (`firestore.rules`) validate every field. Others can change a listing only inside a request transaction that involves them. The reuse counter can grow only once per given request, by exactly its quantity. `npm run test:rules` runs 55 checks against the emulators (e.g. user B can't read user A's class, nobody can over-reserve or count a handover twice).

## 2-minute demo script

| Time | Do | Say |
|---|---|---|
| 0:00 | Open the globe. Point at the stat line. | "257 million children are out of school, and progress has stalled since 2013. On current trends, about 240 million will still be out in 2030." |
| 0:15 | Scroll to the five findings, then back up; the default layer shows country types. | "Most countries get children into primary. They lose them at the move to secondary. Our clustering finds three types of country." |
| 0:40 | Click **Mozambique** (or Biggest drops → Mozambique). The camera flies there and the report slides in. Point at the outlook card, then press **✨ Generate action plan**. | "91.5% are in primary school, but only 19.3% reach secondary. At current pace that's about 41% by 2030, far too slow. Gemma writes a plan from these figures only, and every number is checked." |
| 0:55 | Header → **Tracker** → **Try the demo**. The demo class opens. | "A teacher records a few facts. Early-warning rules flag 8 of 30 students, and the most common reason is cost. One click: request 4 starter kits." |
| 1:25 | **Request 4 starter kits** → Exchange, prefilled → **Post and find matches** → **Request** → **Mark as given** → **Yes**. | "Spare kits 7 miles away. Request, accepted, given, and the reuse counter goes up." |
| 1:45 | Back to the globe. | "EcoScope finds where education leaks, and plugs it with resources that would otherwise go to waste." |

Before a live demo: run the seed once, and if you're on the real project, consider resetting `stats/global` so the counter starts at zero.

## Where things live

```
hackedu/
  src/scripts/build_education.py   data pipeline + models (writes public/data)
  public/data/                     generated JSON (see API.md)
  server/index.js                  POST /api/action-plan (Gemma, grounding checks, fallback)
  src/App.jsx                      data loading, routes, globe → report reveal
  src/components/                  globe, flat map, report, panels, findings
  src/components/tracker/          Tracker UI      src/tracker/      rules, summary, Firestore
  src/components/exchange/         Exchange UI     src/exchange/     matching, geo search, transactions
  src/config/                      layers, action rules, tracker rules (editable thresholds)
  src/report/                      plain-language sentences and the rule-based plan
  firestore.rules, firestore.indexes.json, scripts/seedDemo.js, scripts/checkRules.js
```
