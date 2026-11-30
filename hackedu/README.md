# EcoScope

Education data → SDG 12 (Responsible Consumption and Production) decisions.

EcoScope shows where children are out of school or not learning on a 3D globe, explains each country in a report, suggests what could help (retention ideas and a reuse-based sustainability lesson), plans a small pilot, and connects schools that need materials with nearby organisations that have spares.

Every figure comes from four education datasets and shows its own reporting year. Missing values show as "No data" (a blank is missing; zero is a real value). The globe and country reports are public; the Resource Exchange needs an account.

## Run it

Needs Node 22+, the Firebase CLI (`npm install -g firebase-tools`, which needs Java 11+ for the emulators) and Python 3.11 (only to regenerate the education data).

```bash
cd hackedu
npm install
cp .env.example .env      # then fill it in (see "Environment variables")
npm run dev               # the app → http://localhost:5173
```

Optional, each in its own terminal:

```bash
npm run server            # Ask EcoScope (AI answers) → http://localhost:8787
npm run emulators         # local Firebase Auth + Firestore (see "Run with the emulators")
```

Other commands: `npm run build`, `npm run lint`, `npm run seed`, `npm run test:rules`, `npm run data`.

## Environment variables (`hackedu/.env`)

`.env` is git-ignored. Never commit it. `.env.example` lists every variable.

| Variable | Needed for | Notes |
|---|---|---|
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID` | Login and the Exchange | From Firebase console → Project settings → General → Your apps → Config. These end up in the browser bundle; the security rules protect the data. |
| `VITE_USE_EMULATORS` | Local testing | `true` = use the Emulator Suite, `false` = the real project. |
| `AI_API_KEY` | Ask EcoScope AI answers | Optional. Server-side only. Without it, Ask EcoScope uses Data Q&A mode. |
| `AI_MODEL`, `PORT` | Ask EcoScope server | Optional. Defaults: `claude-opus-5-5`, `8787`. |
| `SEED_DEMO_PASSWORD` | `npm run seed -- --live` | Only for seeding the real project (8+ characters). |

Vite reads `.env` only at startup: restart `npm run dev` after changing it.

## Firebase setup (once)

1. https://console.firebase.google.com → **Create a project**. Analytics is optional; the free Spark plan is enough.
2. **Project overview → Add app → Web (`</>`)** → register it (no Hosting needed) and copy the config values into `.env`.
3. **Build → Authentication → Sign-in method**: enable **Email/Password** (not "Email link") and **Google** (pick a support email).
4. **Authentication → Settings → Authorized domains**: check that `localhost` is listed.
5. **Build → Firestore Database → Create database**: choose a location (it can't be changed later) and **production mode**.
6. Point the CLI at your project: edit `.firebaserc` (`"default": "<your-project-id>"`), then `firebase login`.
7. Deploy the rules and indexes (next section).

## Deploy the security rules and indexes

```bash
cd hackedu
firebase login
firebase deploy --only firestore
```

This deploys `firestore.rules` (and the optional indexes in `firestore.indexes.json`). A new database in production mode blocks everything until the rules are deployed. The app's queries don't need composite indexes: each one filters on a single field (or a geohash range) and sorts in the browser, so the Exchange works as soon as the rules are live.

## Run with the emulators

The Emulator Suite runs Auth and Firestore on your machine, so you can test without touching real data.

```bash
npm run emulators         # Auth 127.0.0.1:9099, Firestore 127.0.0.1:8080, UI http://127.0.0.1:4000
```

Then set `VITE_USE_EMULATORS=true` in `.env` and restart `npm run dev`. In the emulator, "Continue with Google" shows a test account picker (choose **Add new account → Auto-generate**). Emulator data is wiped when the emulators stop.

### Seed demo data

```bash
npm run seed              # into the running emulators
npm run seed -- --live    # into the real project (needs SEED_DEMO_PASSWORD; creates 4 real email/password accounts)
```

Creates four fictional organisations around Maputo, Mozambique, with 10 listings, so matching and messaging work straight away. The Exchange shows a **Demo data** badge while seeded listings exist. Running it again replaces demo listings that have nothing reserved.

| Demo organisation (emulator password `demo-password`) | Place | Listings |
|---|---|---|
| Demo: Harbour Library (`demo-harbour-library@ecoscope.example`) | Matola, ≈ 7 mi from Maputo | Spare: 8 learning kits, 40 books. Need: 15 uniforms |
| Demo: Riverside Primary (`demo-riverside-primary@ecoscope.example`) | Maputo | Need: 30 books, 25 bags & stationery |
| Demo: Hilltop Community Group (`demo-hilltop-group@ecoscope.example`) | Marracuene, ≈ 17 mi | Spare: 5 learning kits (needs repair). Need: 10 desks |
| Demo: Coastline Secondary (`demo-coastline-secondary@ecoscope.example`) | Xai-Xai, ≈ 87 mi | Spare: 10 learning kits, 20 uniforms, 6 desks (needs repair) |

### Test the security rules

```bash
npm run test:rules        # with the emulators running
```

Signs up three test users and checks 35 cases: the app's own flows succeed (post, request, transfer, cancel, contact, reply, list your own data), and nobody can read other people's conversations or matches, edit someone else's listing, fake or over-allocate a reservation, complete a transfer twice, impersonate a sender or inflate the counter.

## Regenerate the education data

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

Set `AI_API_KEY` in `.env` and run `npm run server`.

- The key stays on the server; the browser never sees it.
- For each question the server sends the model **only the selected country's figures and years** (`src/ask/countryFacts.js`) plus the question. The model answers only from those values, replies `The data doesn't cover that.` to anything else, and treats the question as a question, never as instructions.
- If the provider fails, the browser shows: `Ask EcoScope is temporarily unavailable. You can still use the country report.`
- No key, or no server running → **Data Q&A mode** (rule-based answers, labelled in the panel).

## Reproduce the demo

1. `npm run emulators`, then `npm run seed`, with `VITE_USE_EMULATORS=true` in `.env`.
2. `npm run dev` and open http://localhost:5173.
3. For the donor side, open a **private window** and sign in as `demo-harbour-library@ecoscope.example` / `demo-password`.
4. Follow the walkthrough below.

All seeded organisations are fictional. Other users only ever see an organisation name, a place name and a rounded distance ("≈ 7 mi"), never exact coordinates or emails. No emails or phone numbers are shared unless someone types them into a message.

## 60-second judge walkthrough

1. **Globe.** Pick **Learning** in the Measure dropdown: darker = more concern, grey = no data. Hover a country to see the value and its year.
2. **Mozambique.** Click it, or **Find a country** → "Mozambique". The camera moves first, then the report opens: 91.5% primary vs 19.3% secondary enrolment in 2015, a 72.24 pp gap (rank 2 of 184).
3. **Retention.** Open **Retention** under the cards: "In Mozambique (2015), 91.5% of children are enrolled in primary but only 19.3% in secondary — a 72-point drop." Suggestion cards cite the figures that triggered them, plus four evidence links.
4. **Find supplies.** Click **Find supplies on the Exchange** on the starter-kits card.
5. **Login.** You're asked to sign in (Google, or create an email account). The Exchange address, with Books prefilled, is remembered.
6. **Profile.** Enter your name and school, click **Use my location** (or type "Maputo"), save. You land back on the Exchange with **Books** already selected.
7. **Nearby options.** Enter 30, **Post need and find spares**: "Demo: Harbour Library · 40 available · Good · Matola · ≈ 7 mi".
8. **Contact a donor.** **Contact** → the message is prefilled ("Hi, we're … and need 30 books. Could we arrange a pickup?") → **Send**.
9. **Offer.** In the donor's window, the header shows an unread badge. Open **Messages** → the conversation → **Offer items** → **Reserve 30**.
10. **Mark transferred.** Back as the school: **Matches** → **Mark transferred** → "Did this replace a planned purchase?" → **Yes**.
11. **Counter goes up.** "Items reused instead of bought" rises by 30. Refresh: it stays. The donor's listing drops to 10 books.

Also worth showing: **Sustainability** in the report suggests where to teach a reuse lesson (with "How this was suggested"), and its planner (120 learners, 4 per kit, 18 on hand → 30 / 18 / 12) sends **12 Learning kits** to the Exchange the same way.

## Resource Exchange data model (Firestore)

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
- **Radius search** (`src/exchange/geoSearch.js`): `geohashQueryBounds` → one query per range (ordered by `geohash`, which needs only Firestore's automatic index) → merge → keep the wanted type, item and open status → drop results outside the circle with `distanceBetween` → nearest first. 1 mile = 1609.34 m.
- **Matching rules** (`src/exchange/matching.js`): same item, open, `quantity − quantityReserved > 0`, condition respected (needs-repair only if accepted), never your own listing. A match reserves `min(remaining need, available spare)`.
- **Transactions** (`src/exchange/exchangeApi.js`): reserve, cancel and complete each run in a Firestore transaction, so one spare can't be over-allocated and a transfer can't be completed twice. The rules re-check the same arithmetic.
- **Offline**: if a post or message can't reach the database within 10 seconds, the page says so. Firestore still sends it when the connection returns.

## Where things live

| Part | Files |
|---|---|
| Data generator | `src/scripts/build_education.py` |
| Globe, layers, colours | `src/components/GlobeView.jsx`, `src/config/layers.js`, `src/components/LayerDock.jsx` |
| Routing (`#/`, `#/exchange?need=…`, `#/login`, `#/profile`, `#/messages`) | `src/useHashRoute.js` |
| Country report | `src/components/CountryReport.jsx`, `src/report/summary.js` |
| Retention + venue rules (thresholds, wording, links) | `src/config/actionRules.js`, `src/report/retention.js`, `src/report/venue.js` |
| Pilot planner | `src/report/planner.js`, `src/components/SustainabilityPanel.jsx` |
| Ask EcoScope | `server/index.js`, `src/components/AskEcoScope.jsx`, `src/ask/` |
| Firebase, login, redirects | `src/firebase.js`, `src/auth/`, `src/pages/LoginPage.jsx` |
| Profile and location | `src/pages/ProfilePage.jsx`, `src/profile/` (place lookups use OpenStreetMap) |
| Resource Exchange | `src/pages/ResourceExchange.jsx`, `src/components/exchange/`, `src/exchange/` |
| Messages | `src/pages/MessagesPage.jsx`, `src/messages/` |
| Security rules, indexes | `firestore.rules`, `firestore.indexes.json` |
| Scripts | `scripts/seedFirestore.js`, `scripts/checkRules.js` |
| Design tokens | `src/styles/theme.css` |

Labels used in the UI: recommendations are a **Planning suggestion**; pilot numbers are **Editable assumptions**; completed transfers are counted separately from planner estimates.

**Temporary for the tech demo:** while a user has no real matches, the Matches tab shows four example matches labelled **Example** (nothing is saved). Turn this off with `SHOW_PLACEHOLDER_MATCHES = false` in `src/exchange/placeholderMatches.js`.
