# EcoScope

Education data → SDG 12 (Responsible Consumption and Production) decisions.

EcoScope shows where children are out of school or not learning on a 3D globe, explains each country in a report, suggests where a reuse-based sustainability lesson fits, plans a small pilot, and connects schools that need materials with people who have spares.

Every figure comes from four education datasets and shows its own reporting year. Missing values show as "No data" (a blank is missing; zero is a real value).

## Run it

Needs Node 22+ (for the server) and Python 3.11 (only to regenerate data).

```bash
cd hackedu
npm install
npm run dev        # the app → http://localhost:5173
npm run server     # optional, second terminal: Ask EcoScope → http://localhost:8787
```

The app works without the server. Ask EcoScope then runs in **Data Q&A mode** (rule-based answers from the same data). In development, Vite forwards `/api/*` to the server.

Other commands: `npm run build`, `npm run lint`.

## Regenerate the data

The CSVs are in `analysis/data/` (next to `hackedu/`). The generator writes `hackedu/public/data/countries.json`, `series.json` and `world.json`.

```bash
cd hackedu
npm run data                                   # runs python3
python src/scripts/build_education.py          # on Windows, if python3 is the Store stub
```

It prints sanity checks. Expect `World out of school: 257,042,220 in 2019` and `Mozambique 2015: primary 91.5%, secondary 19.3%, gap 72.2 pp`.

What the script does:
- Uses the latest valid year **for each indicator separately**, and keeps that year.
- Enrolment rates are the mean of the girls' and boys' rates.
- The retention gap is primary − secondary from the **latest single year that has all four rates**; that year's two rates are stored with it.
- Girls per boy = girls' ÷ boys' secondary rate in the same year (zero or missing denominator → no value).
- Out of school = girls + boys from the same year, with the breakdown kept.
- Regional and income aggregates are excluded; the World row is used only for the worldwide headline.
- Ranks (`rank`, `of`) use competition ranking (1, 2, 2, 4): learning highest first, gap largest first.

`API.md` (repo root) describes the data shape.

## Configure Ask EcoScope

```bash
cd hackedu
cp .env.example .env     # .env is git-ignored; never commit it
# then set AI_API_KEY=... in .env and run: npm run server
```

- The key stays on the server; the browser never sees it.
- For each question the server sends the model **only the selected country's figures and years** (`src/ask/countryFacts.js`) plus the question. The model is told to answer only from those values and to reply `The data doesn't cover that.` to anything else, and to treat the question as a question, never as instructions.
- Model: `claude-opus-5-5` (change with `AI_MODEL`). If a safety filter declines, the API retries on a fallback model in the same call.
- If the provider fails, the browser shows: `Ask EcoScope is temporarily unavailable. You can still use the country report.`
- No key, or no server running → **Data Q&A mode** (labelled in the panel).

## Reproduce the demo

1. `npm run dev`, open http://localhost:5173.
2. On the Resource Exchange tab, click **Reset demo data** to start from the fictional seed listings.
3. Follow the walkthrough below. Exchange data is saved in the browser (localStorage), so it survives a refresh.

The exchange is a demo: it sends no messages, and every seeded school and donor is fictional. Demo locations are real city coordinates; "Other" locations show "Distance unavailable".

## 60-second judge walkthrough

1. **Globe.** Pick **Learning** in the Measure dropdown: darker = more concern, grey = no data. Hover a country to see the value and its year.
2. **Mozambique report.** Click Mozambique (or **Find a country** → "Mozambique"). The camera moves first, then the report opens: in 2015, 91.5% primary vs 19.3% secondary enrolment, a 72.2 pp gap (rank 2 of 184).
3. **Sustainability.** Open the **Sustainability** button at the bottom of the report.
4. **Venue suggestion.** "End of primary": the planning suggestion cites both rates and the year. Open **How this was suggested** to see the rules.
5. **Planner.** The editable assumptions start at 120 learners, 4 per kit, 18 kits on hand → 30 needed, 18 reused, 12 still to source.
6. **Find resources.** Click **Find or donate resources**. The "I need" form opens with 12 Learning kits prefilled. Add a school name and pick **Maputo**, then **Post need**.
7. **Match.** The nearest valid spare is listed first (Harbour Library, Matola, about 11 km). Click **Connect** and confirm: 8 kits are reserved.
8. **Completed transfer.** In Pending matches, click **Mark transferred**, then **Yes** (it replaced a planned purchase).
9. **Counter.** "Items reused instead of bought" goes up by 8. Refresh: it stays.

## Where things live

| Part | Files |
|---|---|
| Data generator | `src/scripts/build_education.py` |
| Globe, layers, colours | `src/components/GlobeView.jsx`, `src/config/layers.js`, `src/components/LayerDock.jsx` |
| Routing (`#/`, `#/exchange`) | `src/useHashRoute.js` |
| Country report | `src/components/CountryReport.jsx`, `src/report/summary.js` |
| Retention + venue rules | `src/config/actionRules.js` (all thresholds, wording, links), `src/report/venue.js`, `src/report/retention.js` |
| Pilot planner | `src/report/planner.js`, `src/components/SustainabilityPanel.jsx` |
| Ask EcoScope | `server/index.js`, `src/components/AskEcoScope.jsx`, `src/ask/` |
| Resource Exchange | `src/pages/ResourceExchange.jsx`, logic in `src/exchange/matching.js` |
| Design tokens | `src/styles/theme.css` |

Labels used in the UI: recommendations are a **Planning suggestion**; pilot numbers are an **Editable assumption**; completed demo transfers are counted separately from planner estimates.

## Resource Exchange data model (Firestore)

The Exchange stores everything in Firestore. Security rules (`firestore.rules`) enforce who can read and change what; deploy them with `firebase deploy --only firestore` (this also deploys the indexes in `firestore.indexes.json`).

| Path | Fields | Who can read / write |
|---|---|---|
| `users/{uid}` | `displayName`, `orgName`, `role` (`school` \| `donor` \| `both`), `locationLabel` (e.g. "Maputo, Mozambique"), `radiusMiles` (5/10/25/50/100), `contactNote`, `createdAt`, `updatedAt` | Read: signed-in users. Write: the owner. |
| `users/{uid}/private/info` | `lat`, `lng`, `geohash`, `email`, `updatedAt` (exact location, never shown to others) | Owner only. |
| `listings/{id}` | `ownerUid`, `ownerOrg`, `type` (`need` \| `spare`), `item`, `quantity` (still open), `quantityReserved` (held by pending matches), `condition` (spares: `new` \| `good` \| `needs_repair`), `acceptsNeedsRepair` (needs), `details`, `lat`, `lng` (rounded to ~1 km), `geohash`, `locationLabel`, `status` (`open` \| `fulfilled` \| `closed`), `lastMatchId`, `demo`, `createdAt`, `updatedAt` | Read: signed-in users. Create/update/delete: the owner. Others may only change the reservation fields inside a match transaction that involves them. |
| `matches/{id}` | `needId`, `spareId`, `needOwnerUid`, `spareOwnerUid`, `needOrg`, `spareOrg`, `item`, `quantity`, `status` (`pending` \| `transferred` \| `cancelled`), `replacedPurchase`, `createdAt`, `completedAt` | The two organisations involved. |
| `conversations/{id}` | `participantUids`, `participantOrgs`, `listingId`, `needId`, `spareId`, `item`, `lastMessage`, `lastMessageAt`, `lastSenderUid`, `unreadBy` (`{ uid: count }`), `createdAt` | Participants only. Id = `listingId__uidA__uidB`, so contacting again reuses it. |
| `conversations/{id}/messages/{id}` | `senderUid`, `text`, `createdAt` | Participants only; `senderUid` must be the sender. |
| `stats/global` | `itemsReusedInsteadOfBought`, `itemsReusedTotal`, `lastMatchId`, `updatedAt` | Read: signed-in users. Changes only when a transfer completes, by exactly that transfer's quantity. |

How the pieces fit:
- **Radius search** (`src/exchange/geoSearch.js`): `geohashQueryBounds` → one query per range (`type`, `item`, `status`, ordered by `geohash`) → merge → drop results outside the circle with `distanceBetween` → nearest first. 1 mile = 1609.34 m.
- **Matching rules** (`src/exchange/matching.js`): same item, open, `quantity − quantityReserved > 0`, condition respected (needs-repair only if accepted), never your own listing. A match reserves `min(remaining need, available spare)`.
- **Transactions** (`src/exchange/exchangeApi.js`): reserve, cancel and complete each run in a Firestore transaction, so one spare can't be over-allocated and a transfer can't be completed twice. The rules re-check the same arithmetic.
- **Item categories** are in `src/exchange/config.js` (also listed in `firestore.rules`).
