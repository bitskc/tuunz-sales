# Tuunz — Garage Sales & Events

Find and post local garage sales and community events.

- **sales.tuunz.com** — Garage sale listings with map, card, and list views
- **events.tuunz.com** — Local event listings with categories, photos, and sharing

## Run Locally

**Prerequisites:** Node.js (see `.nvmrc` for version)

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and fill in:
   - `VITE_SUPABASE_URL` — Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` — Supabase anon/public key
   - `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (backend only)
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL` — Google Sheets service account
   - `GOOGLE_PRIVATE_KEY` — Google Sheets private key
   - `GOOGLE_SPREADSHEET_ID` — Google Sheets spreadsheet ID
3. Run with Netlify Dev: `npm run dev`

## Architecture

- **Frontend:** React + Tailwind CSS + Vite
- **Auth:** Supabase Auth (magic link)
- **Data:** Google Sheets (via `google-spreadsheet` library)
- **User data:** Supabase Postgres (saved sales, saved addresses)
- **Hosting:** Netlify (static site + serverless functions)
- **Images:** Supabase Storage
- **Email:** Resend (admin notifications, confirmation emails)

## Notes

- Posting requires Supabase authentication.
- If Google Sheets vars are not configured, the app returns empty results (set `ALLOW_MOCK_DATA=1` for dev mock data).
- Legacy Express dev server: `npm run dev:server`
