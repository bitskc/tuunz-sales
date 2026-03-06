# Tuunz Platform — Implementation Spec

> Detailed enough for Haiku-class agents to implement each task independently.
> Each task lists exact files, changes, and verification steps.

---

## Overview

Tuunz is a two-product platform: **Garage Sales** (`sales.tuunz.com`) and **Events** (`events.tuunz.com`), served from one codebase deployed on Netlify. Both use Google Sheets as the data store, Supabase for auth and user data, and React + Tailwind for the frontend.

The `development` branch has 3 commits ahead of `main` containing the events frontend (card/table/map views, post, my events, edit modal). This spec covers everything needed to ship events as a polished product and clean up the codebase.

---

## P0 — Must-fix before shipping events

### Task 1: Merge `development` → `main`

**What:** The events frontend code is on `development` but not `main`.

**Steps:**
1. `git checkout main`
2. `git merge development`
3. `git push origin main`

**Verify:** All event routes (`/events`, `/events/table`, `/events/map`, `/events/post`, `/events/my-events`) work on the deployed site.

---

### Task 2: Host-aware navigation

**Problem:** `events.tuunz.com` shows the full sales nav (Map, Cards, List, Saved, Route, My Sales, Post a Sale) with events buried under a separator. The mobile bottom nav is entirely sales-focused. The header copy says "Search local garage sales..." on both hosts.

**Files to modify:**
- `src/components/Layout.tsx`

**Changes:**

1. At the top of the `Layout` component, add:
```ts
const isEventsHost = window.location.hostname.startsWith('events');
```

2. **Desktop nav** (`<nav className="hidden sm:flex ...">`, lines 61–153):
   - When `isEventsHost`:
     - Show: `Events` (→ `/events`, with `end` prop), `List` (→ `/events/table`), `Map` (→ `/events/map`), then if user: `My Events` (→ `/events/my-events`), then `Post Event` button (→ `/events/post`, indigo style), then a small text link `Garage Sales →` (→ `https://sales.tuunz.com`), then Login/Logout
     - Hide: Map/Cards/List/Saved/Route/My Sales/Post a Sale/Newsletter
   - When NOT `isEventsHost` (sales host):
     - Keep existing sales nav as-is
     - Add `end` prop to the `/events` NavLink (line 94) so it doesn't stay active on subroutes
     - Add desktop links for `/events/table` and `/events/map` (currently missing — these routes exist but have no desktop nav links)

3. **Mobile bottom nav** (`<nav className="sm:hidden ...">`, lines 187–311):
   - When `isEventsHost`:
     - Bottom tabs: `Events` (→ `/events`), `Map` (→ `/events/map`), `Post` (→ `/events/post`), `More`
     - More menu: `List View` (→ `/events/table`), `My Events` (→ `/events/my-events`, if user), `Newsletter`, `Garage Sales →` (external link)
   - When NOT `isEventsHost`:
     - Keep existing sales mobile nav
     - Add `/events` to the `morePaths` array (line 47) so the More tab highlights when on events routes

4. **Header copy** (line 173–175):
   - When `isEventsHost`: "Discover local events, post your own, and help your community find what's happening on **tuunz.com**."
   - When NOT `isEventsHost`: keep current sales copy

5. **Logo link** (line 56):
   - When `isEventsHost`: link to `/events` (same origin) instead of `https://tuunz.com`
   - When NOT `isEventsHost`: keep `https://tuunz.com`

**Verify:**
- On `events.tuunz.com`: nav shows only events items, header copy is events-specific, logo goes to `/events`
- On `sales.tuunz.com`: nav is unchanged from current behavior
- Mobile: bottom nav matches the host context
- The `/events` NavLink is not active on `/events/table` or `/events/map`

---

### Task 3: Fix sales backend sheet selection (fragile `sheetsByIndex[0]`)

**Problem:** `netlify/functions/sales.ts` uses `doc.sheetsByIndex[0]` to find the sales sheet. If someone reorders tabs in the Google Sheet, it could point at the wrong tab (e.g., the events tab). The events function already uses `doc.sheetsByTitle['events']` which is safe.

**Files to modify:**
- `netlify/functions/sales.ts`

**Changes:**

1. Add a constant near the top (after `EXPECTED_HEADERS`):
```ts
const SHEET_TITLE = 'sales';
```

2. In `initGoogleSheets()` (around line 70–83), replace:
```ts
const sheet = doc.sheetsByIndex[0];
await sheet.loadHeaderRow();
```
with the pattern from `events.ts`:
```ts
let sheet = doc.sheetsByTitle[SHEET_TITLE];
if (!sheet) {
  sheet = await doc.addSheet({ title: SHEET_TITLE, headerValues: EXPECTED_HEADERS });
} else {
  await sheet.loadHeaderRow();
  const currentHeaders = sheet.headerValues;
  const hasCorrectHeaders = EXPECTED_HEADERS.every((h) => currentHeaders.includes(h));
  if (!hasCorrectHeaders) {
    await sheet.setHeaderRow(EXPECTED_HEADERS);
  }
}
```

3. Add a helper function:
```ts
function getSalesSheet(doc: GoogleSpreadsheet) {
  return doc.sheetsByTitle[SHEET_TITLE];
}
```

4. Replace every `doc.sheetsByIndex[0]` in the file with `getSalesSheet(doc)`. These occur in:
   - `getSales()` function (around line 176)
   - POST handler (around line 322)
   - PUT handler (around line 395)
   - DELETE handler (around line 450)
   - `isRateLimited()` (around line 288)
   - `checkDuplicate()` if present

**Verify:** Deploy and confirm GET/POST/PUT/DELETE for sales still work. Confirm the sheet tab is named "sales" in Google Sheets.

**IMPORTANT:** The existing Google Sheet likely has the sales data on a tab called "Sheet1" or similar. Before deploying, either:
- Rename the existing tab to "sales" in Google Sheets, OR
- Set `SHEET_TITLE` to match the existing tab name (e.g., `'Sheet1'`)

---

### Task 4: Stop serving mock data in production

**Problem:** Both `sales.ts` and `events.ts` return fake mock data when Google Sheets initialization or fetching fails. In production, this means users could see phantom listings.

**Files to modify:**
- `netlify/functions/sales.ts`
- `netlify/functions/events.ts`

**Changes in both files:**

1. In `getSales()` / `getEvents()`:
   - Where it currently returns `createMockSales()` / `createMockEvents()` on init failure, instead:
     - Check for `process.env.ALLOW_MOCK_DATA === '1'`
     - If not set, return an empty array `[]`
   - Example for `getSales()`:
```ts
async function getSales(): Promise<GarageSale[]> {
  const sheetDoc = await initGoogleSheets();
  if (!sheetDoc) {
    if (process.env.ALLOW_MOCK_DATA === '1') return createMockSales();
    console.error('Google Sheets unavailable and mock data disabled');
    return [];
  }
  // ... rest unchanged
}
```
   - Apply same pattern to the catch block that currently falls back to mock data.

2. Do the same in `getEvents()` and its catch block.

**Verify:** Without `ALLOW_MOCK_DATA=1` env var, pages show "No garage sales found" / "No events found" empty states instead of fake data when Sheets is down. With the env var set (local dev), mock data still works.

---

### Task 5: Update stale docs and env types

**Files to modify:**
- `README.md`
- `src/vite-env.d.ts`

**Changes to `README.md`:**
Replace the entire contents with:
```md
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
```

**Changes to `src/vite-env.d.ts`:**
Replace contents with:
```ts
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

**Verify:** No TypeScript errors. README accurately describes the current stack.

---

## P1 — DRY cleanup & events polish

### Task 6: Extract shared event utilities into `src/utils/events.ts`

**Problem:** `formatDateRange`, `formatTime`, `timeDisplay`, `isEventUpcoming`, and `eventMatchesFilters` are duplicated across 4 event page files.

**Create file:** `src/utils/events.ts`

```ts
import { endOfDay, isBefore, isAfter, isValid, parseISO } from 'date-fns';
import { Event, EventFilters } from '../types';

export function formatEventDateRange(
  event: Event,
  options?: { weekday?: boolean; fallback?: string }
): string {
  const { weekday = false, fallback = 'TBD' } = options ?? {};
  if (!event.startDate) return fallback;
  const start = parseISO(event.startDate);
  if (!isValid(start)) return fallback;
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', {
      ...(weekday ? { weekday: 'short' } : {}),
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  if (!event.endDate || event.endDate === event.startDate) return fmt(start);
  const end = parseISO(event.endDate);
  if (!isValid(end)) return fmt(start);
  return `${fmt(start)} – ${fmt(end)}`;
}

export function formatEventTime(t: string): string {
  const [h, m] = t.split(':').map(Number);
  const ampm = h < 12 ? 'AM' : 'PM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function eventTimeDisplay(event: Event, fallback = 'Time TBD'): string {
  if (event.startTime && event.endTime)
    return `${formatEventTime(event.startTime)} – ${formatEventTime(event.endTime)}`;
  if (event.startTime) return formatEventTime(event.startTime);
  return fallback;
}

export function isEventUpcoming(event: Event, now: Date = new Date()): boolean {
  const endDate = event.endDate || event.startDate;
  const parsed = parseISO(endDate);
  return isValid(parsed) ? endOfDay(parsed) >= now : true;
}

export function eventMatchesFilters(event: Event, filters: EventFilters): boolean {
  const { search, city, zip, category, startDate, endDate } = filters;
  const haystack = [event.title, event.description, event.address].join(' ').toLowerCase();
  if (search && !haystack.includes(search.toLowerCase())) return false;
  if (city && !event.address.toLowerCase().includes(city.toLowerCase())) return false;
  if (zip && !(event.zip || event.address).toLowerCase().includes(zip.toLowerCase())) return false;
  if (category && event.category !== category) return false;
  if (startDate) {
    const es = parseISO(event.startDate);
    const fs = parseISO(startDate);
    if (isValid(es) && isValid(fs) && isBefore(es, fs)) return false;
  }
  if (endDate) {
    const ee = parseISO(event.endDate || event.startDate);
    const fe = parseISO(endDate);
    if (isValid(ee) && isValid(fe) && isAfter(ee, fe)) return false;
  }
  return true;
}
```

**Files to modify:**
- `src/pages/EventCardPage.tsx` — Remove local `formatDateRange`, `formatTime`, `timeDisplay`, `isEventUpcoming`, `eventMatchesFilters` (lines 8–56). Import from `../utils/events`. Replace calls: `formatDateRange(event)` → `formatEventDateRange(event, { weekday: true, fallback: 'Date TBD' })`, `timeDisplay(event)` → `eventTimeDisplay(event)`, etc.
- `src/pages/EventTablePage.tsx` — Same removal (lines 11–59). Import from `../utils/events`. This page uses no weekday in dates, so call `formatEventDateRange(event)` without weekday option.
- `src/pages/EventMapPage.tsx` — Same removal (lines 18–66). Import from `../utils/events`.
- `src/pages/MyEventsPage.tsx` — Remove local `formatDateRange`, `formatTime`, `timeDisplay`, `isEventUpcoming` (lines 9–37). Import from `../utils/events`.

**Also:** Remove `import { extractZip } from '../utils/sales'` from `EventCardPage.tsx` and `EventTablePage.tsx`. Move `extractZip` to a new file `src/utils/location.ts`:

**Create file:** `src/utils/location.ts`
```ts
export function extractZip(address: string): string {
  const match = address.match(/\b(\d{5})(?:-\d{4})?\b/);
  return match ? match[1] : '';
}
```

**Then update imports:**
- `src/utils/sales.ts` — Remove `extractZip` definition (lines 40–43). Add `export { extractZip } from './location';` for backward compat, OR update all sales imports.
- `src/pages/EventCardPage.tsx` — Change to `import { extractZip } from '../utils/location'`
- `src/pages/EventTablePage.tsx` — Same change

**Verify:** All event pages render identically to before. No TypeScript errors.

---

### Task 7: Extract Leaflet icon fix into `src/utils/leaflet.ts`

**Problem:** The Leaflet default icon fix is copy-pasted in 4 files.

**Create file:** `src/utils/leaflet.ts`
```ts
import L from 'leaflet';

let configured = false;

export function ensureLeafletIcons() {
  if (configured) return;
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  });
  configured = true;
}
```

**Files to modify** — In each file, remove the inline icon fix block and add `import { ensureLeafletIcons } from '../utils/leaflet'; ensureLeafletIcons();` at module top level:
- `src/pages/MapPage.tsx` (lines 12–17)
- `src/pages/EventMapPage.tsx` (lines 10–16)
- `src/pages/RoutePage.tsx` (lines 29–35)
- `src/pages/CollectionPage.tsx` (lines 14–20)

**Verify:** All 4 map pages still show markers with correct icons.

---

### Task 8: Add date filters to EventMapPage

**Problem:** EventCardPage and EventTablePage have date range filters, but EventMapPage does not, despite the filter logic supporting it.

**File to modify:** `src/pages/EventMapPage.tsx`

**Changes:** In the filter bar section (inside the `<div className="grid ...">` that has search/city/ZIP/category inputs), add a row with start/end date inputs:
```tsx
<div className="flex gap-2">
  <input
    type="date"
    value={filters.startDate || ''}
    onChange={(e) => setFilter('startDate', e.target.value)}
    className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
  />
  <input
    type="date"
    value={filters.endDate || ''}
    onChange={(e) => setFilter('endDate', e.target.value)}
    className="w-full pl-3 pr-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-transparent text-sm"
  />
</div>
```

**Verify:** EventMapPage filters by date range the same way EventCardPage does.

---

### Task 9: Fix EditEventModal — allow editing past events and add photo support

**File to modify:** `src/components/EditEventModal.tsx`

**Change 1 — Allow past dates in edit:**
The modal currently sets `min={todayStr}` on date inputs (around lines 189, 198), which prevents editing past events even though MyEventsPage says "including past ones". Remove the `min` attribute from the startDate input. Keep `min={startDate || ''}` on endDate so end can't be before start.

**Change 2 — Add photo management:**
Model this on `src/components/EditListingModal.tsx` which already supports image editing for sales.

In `EditEventModal.tsx`:
1. Add state for images:
```ts
const [existingImages, setExistingImages] = useState<string[]>(event.images ?? []);
const [newFiles, setNewFiles] = useState<File[]>([]);
const [newPreviews, setNewPreviews] = useState<string[]>([]);
```

2. Add imports: `import { resizeImage } from '../utils/resizeImage'` and `import { supabase } from '../supabase'`

3. Add a photo section in the form (before the submit button) showing existing image thumbnails with remove buttons, and a file input for adding new photos.

4. On save, upload new files to Supabase Storage (path: `events/{eventId}/{filename}`), combine with remaining existing URLs, and include in the PUT request body as `images`.

5. Clean up preview URLs in a useEffect return: `newPreviews.forEach(URL.revokeObjectURL)`.

**Verify:** Users can add/remove photos when editing an event. Existing photos display correctly. New photos upload to Supabase Storage.

---

### Task 10: Move collection sharing helpers out of CollectionPage

**Problem:** `buildCollectionUrl` and `shareCollection` are defined in a page component but imported by other pages.

**Files to modify:**
- `src/pages/CollectionPage.tsx` — Remove the `buildCollectionUrl` and `shareCollection` exports (lines 32–62)
- `src/utils/share.ts` — Add these two functions here
- `src/pages/SavedPage.tsx` — Update import from `'../pages/CollectionPage'` → `'../utils/share'`
- `src/pages/RoutePage.tsx` — Update import from `'../pages/CollectionPage'` → `'../utils/share'`

**Verify:** Collection sharing still works from SavedPage and RoutePage. No circular imports.

---

## P2 — Events feature parity

### Task 11: Event detail page with sharing

**Problem:** Sales have `/sale/:id` with a detail view and sharing. Events have no equivalent.

**Create file:** `src/pages/EventPage.tsx`

Model on `src/pages/SalePage.tsx`. The page should:
1. Extract the event `id` from the URL param
2. Fetch all events from `/.netlify/functions/events` and find the matching one
3. Display: title, description, images (if any), category badge, address, date range, time, cost, website link, directions button, share button
4. SEO: `setPageSeo(event.title, event.description, `/events/${event.id}`)`
5. 404 state if event not found

**Add to `src/utils/share.ts`:**
```ts
export async function shareEvent(event: Event): Promise<boolean> {
  const url = `${window.location.origin}/events/${event.id}`;
  const text = `${event.title} — ${formatEventDateRange(event)}, ${eventTimeDisplay(event)}\n${event.address}`;
  // ... same native share / clipboard pattern as shareSale
}
```

**File to modify:** `src/App.tsx` — Add route:
```tsx
<Route path="events/:id" element={<EventPage />} />
```

**Files to modify for linking:**
- `src/pages/EventCardPage.tsx` — Make event title a `<Link to={`/events/${event.id}`}>` (import from react-router-dom)
- `src/pages/EventTablePage.tsx` — Same for title cell
- `src/pages/EventMapPage.tsx` — Add "View Details" link in map popup
- `src/pages/MyEventsPage.tsx` — Add "View" link on each card

**Verify:** `/events/mock-event-1` shows the event detail page. Share button works. Back navigation works.

---

### Task 12: Saved events

**Problem:** Sales have saved sales (Supabase-backed, cross-device). Events have no save feature.

**Supabase setup required:** Create a `saved_events` table:
```sql
CREATE TABLE saved_events (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  event_id text NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, event_id)
);
ALTER TABLE saved_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own saved events"
  ON saved_events FOR ALL USING (auth.uid() = user_id);
```

**Create file:** `src/hooks/useSavedEvents.ts`
Copy `src/hooks/useSavedSales.ts` and change:
- Table name: `saved_sales` → `saved_events`
- Column name: `sale_id` → `event_id`
- All variable names accordingly
- **FIX from sales:** In the delete query, add `.eq('user_id', user.id)` alongside `.eq('event_id', eventId)` so RLS isn't the only guard

**Create file:** `src/pages/SavedEventsPage.tsx`
Model on `src/pages/SavedPage.tsx`:
- Fetch from `/.netlify/functions/events`
- Filter by `savedIds`
- Display as cards with heart toggle, directions, and category badge
- Show sign-in prompt if not logged in
- Show empty state with guidance if no saved events

**File to modify:** `src/App.tsx` — Add route:
```tsx
<Route path="events/saved" element={<SavedEventsPage />} />
```

**File to modify:** `src/components/Layout.tsx` — Add "Saved" nav link in events host nav (for logged-in users)

**Files to modify for save buttons:**
- `src/pages/EventCardPage.tsx` — Add heart icon button on each card (same pattern as `CardPage.tsx`)
- `src/pages/EventTablePage.tsx` — Add heart column
- `src/pages/EventMapPage.tsx` — Add save button in popup
- `src/pages/EventPage.tsx` — Add save button on detail page

**Verify:** Logged-in users can save/unsave events. Saved events appear on `/events/saved`. Saves persist across devices.

**Also fix in `src/hooks/useSavedSales.ts`:** Add `.eq('user_id', user.id)` to the delete query (line 43–46) so it matches:
```ts
const { error } = await supabase
  .from('saved_sales')
  .delete()
  .eq('sale_id', saleId)
  .eq('user_id', user.id);
```

---

### Task 13: Fix internal SPA links that use `<a>` instead of `<Link>`

**Problem:** Several pages use `<a href="...">` for internal navigation, causing full page reloads.

**Files to check and fix:**
- `src/pages/MyEventsPage.tsx` — Any internal links (e.g., "Post an event" link)
- `src/pages/MyListingsPage.tsx` — Any internal links (e.g., "Post a sale" link)
- `src/pages/RoutePage.tsx` — Any internal links

In each case, replace `<a href="/path">` with `<Link to="/path">` from `react-router-dom`.

**Verify:** Clicking these links navigates without a full page reload.

---

## P3 — Future events features (do after P2)

### Task 14: Event collections / shareable sets
- Create `src/pages/EventCollectionPage.tsx` modeled on `CollectionPage.tsx`
- Add `buildEventCollectionUrl` / `shareEventCollection` to `share.ts`
- Route: `events/collection`
- Expose from SavedEventsPage

### Task 15: Event route planner
- Create `src/pages/EventRoutePage.tsx` modeled on `RoutePage.tsx`
- Route: `events/route`
- Depends on saved events existing

### Task 16: Live status for events (evaluate need first)
- Only if organizers request real-time status (happening now / canceled / sold out)
- Would need `liveStatus` field on Event type and PATCH endpoint in `events.ts`

---

## Updated ROADMAP.md

Replace `ROADMAP.md` with:

```md
# Tuunz Platform — Roadmap

## Completed
- [x] Garage sales: map, card, and list views with filtering
- [x] Supabase auth (magic link)
- [x] Saved addresses (Supabase-backed, cross-device)
- [x] Saved sales with route planner
- [x] Shareable sale links and collections
- [x] Live Pulse status for sales
- [x] Approval workflow with admin email notifications
- [x] ZIP code grouping
- [x] Events: card, table, and map views with categories
- [x] Event posting with image upload
- [x] My Events with edit and delete

## In Progress
- [ ] Host-aware navigation (events.tuunz.com vs sales.tuunz.com)
- [ ] DRY cleanup (shared event/leaflet/location utilities)
- [ ] Backend hardening (sheet tab naming, mock data gating)

## Planned — Events
- [ ] Event detail page with sharing
- [ ] Saved events (Supabase-backed)
- [ ] Photo editing in event edit modal
- [ ] Event collections (shareable sets)
- [ ] Event route planner

## Planned — Garage Sales
- [ ] AI auto-fill from photos (Gemini)
- [ ] Recurring sales (auto-relist)
- [ ] Notification alerts (new sales in area)
- [ ] Seller ratings & reviews
- [ ] Bulk image upload with drag-and-drop reorder

## Planned — Platform
- [ ] Unified search across sales and events
- [ ] Progressive Web App (offline + install prompt)
```

---

## Implementation Order

| Priority | Task | Effort | Dependencies |
|----------|------|--------|-------------|
| P0 | 1. Merge dev → main | XS | None |
| P0 | 2. Host-aware nav | M | Task 1 |
| P0 | 3. Sales sheet tab naming | M | None |
| P0 | 4. Gate mock data | S | None |
| P0 | 5. Update docs/types | S | None |
| P1 | 6. Extract event utils | M | None |
| P1 | 7. Extract leaflet fix | S | None |
| P1 | 8. EventMap date filters | S | Task 6 |
| P1 | 9. EditEventModal fixes | M | None |
| P1 | 10. Move collection helpers | S | None |
| P2 | 11. Event detail + sharing | M | Task 6 |
| P2 | 12. Saved events | L | Task 11 |
| P2 | 13. Fix SPA links | S | None |
| P3 | 14. Event collections | M | Task 12 |
| P3 | 15. Event route planner | L | Task 12 |

Tasks 3, 4, 5, 6, 7, 10, 13 can all be done in parallel.
Tasks within the same priority level are listed in recommended order when they have dependencies.
