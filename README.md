<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/c246062c-2569-4783-b3d1-1bdc4f4ff3a3

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies:
   `npm install`
2. Set local env vars in `.env.local`:
   - `GEMINI_API_KEY`
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL` (optional)
   - `GOOGLE_PRIVATE_KEY` (optional)
   - `GOOGLE_SPREADSHEET_ID` (optional)
3. Run with Netlify Functions:
   `npm run dev`

## Notes

- Posting requires Netlify Identity in deployed environments.
- If Google Sheets vars are not configured, the app uses active mock data plus in-memory posts.
- Legacy Express dev server is still available via:
  `npm run dev:server`
