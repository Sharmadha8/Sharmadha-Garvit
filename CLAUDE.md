# Project rules for AI coding agents (Claude, Copilot)

Copy this file to the repo root as `CLAUDE.md` AND to `.github/copilot-instructions.md`.

## What this is
A hackathon dashboard showing where children are out of school or not learning,
built ONLY from 4 CSV files in `/data`. Backend serves JSON; frontend shows it.

## Hard rules
1. **`API.md` is the contract.** Never add, rename or change a field or endpoint without updating `API.md` first.
2. **Only data from the 4 CSVs.** No invented scores, weights, categories, forecasts, or hardcoded numbers.
   Allowed maths is listed in API.md "Derived values". Nothing else.
3. Missing data = `null`. Never fill with 0, averages, or guesses. Frontend displays "No data".
4. Always return the year with a value. Data years differ per country.
5. Regions vs countries: empty `Code` or `OWID_*` (except `OWID_KOS`) = region.
6. Don't add libraries beyond the stack below without asking the human.

## Stack
- Backend: Python 3.11, FastAPI, pandas, uvicorn. Load CSVs once at startup into memory. Enable CORS for `http://localhost:5173`.
- Frontend: React + Vite + TypeScript, Recharts for charts, fetch() for API calls.
  Put all API types in `frontend/src/api/types.ts` matching API.md exactly.

## Folder layout
```
/data            the 4 CSVs (do not edit)
/backend         main.py, data_loader.py, requirements.txt
/frontend        Vite app
API.md
CLAUDE.md
```

## Ownership
- Backend person edits only `/backend`. Frontend person edits only `/frontend`.
- Both may propose API.md changes; agree before merging.