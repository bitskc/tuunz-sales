# Tuunz — Garage Sales & Events

Find and post local garage sales and community events. Uses Google Sheets as a CMS because that's where the people who run garage sales already work.

**Live at [sales.tuunz.com](https://sales.tuunz.com)** · Also at [events.tuunz.com](https://events.tuunz.com)

## Screenshots

<table>
  <tr>
    <td width="33%" align="center"><b>Map view</b></td>
    <td width="33%" align="center"><b>Card view</b></td>
    <td width="33%" align="center"><b>List view</b></td>
  </tr>
  <tr>
    <td><img src="screenshot-map.png" alt="Tuunz map view — garage sales plotted on a map" width="280"></td>
    <td><img src="screenshot-cards.png" alt="Tuunz card view — photo cards for each sale" width="280"></td>
    <td><img src="screenshot-list.png" alt="Tuunz list view — sortable list of sales" width="280"></td>
  </tr>
</table>

<p align="center">
  <img src="screenshot-mobile.png" alt="Tuunz on mobile" width="200">
</p>

## Why this exists

Garage sale listings live on Facebook Marketplace, Craigslist, and yard signs. None of those give you a map. None let you search by neighborhood. And the people posting them — mostly older folks clearing out attics — aren't going to learn a new app.

So Tuunz meets them where they are: Google Sheets. Organizers post sales to a shared spreadsheet. The app reads it, geocodes the addresses, and plots them on a map. No new tool to learn, no app to install, no data entry into "the system." The spreadsheet *is* the system.

## What it does

- **Map view** — garage sales plotted by location, tap for details
- **Card view** — photo, title, date, address for each listing
- **List view** — sortable, searchable, filterable
- **Event listings** — separate site for community events with categories and sharing
- **Save listings** — bookmark sales you want to visit (requires auth)
- **Magic link auth** — Supabase Auth, no passwords
- **Email notifications** — Resend integration for admin alerts and confirmations

## How it's built

- **React + Tailwind CSS + Vite** — frontend
- **Google Sheets** — the CMS, via `google-spreadsheet` library
- **Supabase** — auth (magic link), Postgres for user data (saved sales, saved addresses), Storage for images
- **Netlify** — static site + serverless functions
- **Resend** — admin notifications, confirmation emails

The Google Sheets integration is the whole point — it's a CMS that non-technical people already know how to use. The app reads the sheet, geocodes addresses, and serves the data. If Sheets vars aren't configured, it falls back to mock data for development (`ALLOW_MOCK_DATA=1`).

## Run it locally

```bash
npm install
cp .env.example .env.local   # Supabase + Google Sheets + Resend keys
npm run dev                   # Netlify Dev server
```

## License

Proprietary. All rights reserved.
