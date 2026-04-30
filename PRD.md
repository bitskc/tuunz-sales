# Product Requirements Document
## Tuunz Sales Reliability, Security, Performance, and Accessibility Improvements

## 1. Summary

This PRD defines the next improvement pass for the Tuunz Sales and Events app. The goal is to make direct links, public listing pages, submission flows, and error states faster, safer, more accessible, and more resilient without changing the core product experience.

The app currently uses:

- React, TypeScript, Vite, Tailwind CSS, and React Router for the frontend.
- Netlify Functions for sales, events, and geocoding APIs.
- Google Sheets as the listing datastore.
- Supabase Auth for user identity.
- Netlify hosting for `sales.tuunz.com` and `events.tuunz.com`.

The highest-value fixes are public API response hardening, public endpoint caching, event-detail route optimization, consistent date filtering, direct email links, route/error resilience, and accessibility remediation for affected flows.

This document describes planned work. Some requirements intentionally describe behavior that is not implemented yet.

## 2. Product Goals

1. Public pages load quickly enough that users do not perceive the app as broken or stalled.
2. Public APIs expose only fields needed for public display.
3. Direct links from email and shared URLs behave consistently for sales and events.
4. Submission and edit endpoints reject malformed or unsafe data before it reaches Google Sheets.
5. Unknown routes and unavailable detail links show useful explanations instead of a blank screen.
6. Improvements preserve the current React/Tailwind visual language: zinc neutrals, indigo event accents, rounded bordered white cards, existing button treatments, and no new component library.
7. Affected user flows should meet WCAG 2.2 AA expectations for keyboard access, focus management, labels, error messaging, and modal semantics.

## 3. Non-Goals

1. Migrating from Google Sheets to a database is out of scope for this pass.
2. Full pagination of public map/list views is out of scope unless dataset size makes it necessary later.
3. Large-scale component refactors, including fully decomposing `PostPage.tsx`, are out of scope for this pass.
4. Adding a new design system is out of scope.
5. Changing the manual sale/event approval workflow is out of scope.

## 4. Current Data Access Model

The implementation must preserve the existing access classes:

- Public endpoints: unauthenticated list/detail reads for approved and displayable sales/events.
- Owner endpoints: authenticated `mine=true` reads for the current user's own sales/events.
- Admin endpoints: authenticated `admin=true` reads and approval actions gated by `ADMIN_USER_IDS`.
- Sales admin check: `admin_check=true` currently exists for sales.
- Mutations: authenticated create/update/delete/status actions.

Caching, response field filtering, and rate limiting must vary by access class. Public responses can be cached and must be sanitized. Owner/admin responses must not use public cache headers and may include internal fields when authorized.

## 5. Current-State Findings and Requirements

### 5.1 Public APIs Expose Owner and Workflow Fields

**Severity:** High

**Current behavior:**

`getSales()` in `netlify/functions/sales.ts` removes `approvalNotes`, but still returns `email`, `userId`, and `approved` from `rowToSale()`.

`getEvents()` in `netlify/functions/events.ts` has the same issue.

**Why this matters:**

Public users need display fields. They do not need submitter email addresses, Supabase user IDs, approval notes, or internal approval flags. Returning these fields increases privacy risk and leaks workflow implementation details.

**Requirement:**

Create explicit public serializers for sale and event responses.

**Public sale fields allowed:**

- `id`
- `title`
- `description`
- `address`
- `lat`
- `lng`
- `startDate`
- `endDate`
- `startTime`
- `endTime`
- `createdAt`
- `images`
- `zip`
- `liveStatus`

**Public event fields allowed:**

- `id`
- `title`
- `description`
- `address`
- `lat`
- `lng`
- `startDate`
- `endDate`
- `startTime`
- `endTime`
- `category`
- `websiteUrl`
- `cost`
- `createdAt`
- `images`
- `zip`

**Acceptance criteria:**

- `GET /.netlify/functions/sales` excludes `email`, `userId`, `approvalNotes`, and `approved`.
- `GET /.netlify/functions/sales?id=<id>` excludes `email`, `userId`, `approvalNotes`, and `approved`.
- `GET /.netlify/functions/events` excludes `email`, `userId`, `approvalNotes`, and `approved`.
- `GET /.netlify/functions/events?id=<id>` excludes `email`, `userId`, `approvalNotes`, and `approved`.
- Admin endpoints may continue returning internal fields only after admin authorization.
- Owner-only `mine=true` endpoints may continue returning fields needed by the owner after authentication.

### 5.2 Public Sales Are Date-Filtered, Public Events Are Not

**Severity:** High

**Current behavior:**

Sales filter to approved listings whose `endDate` or `startDate` has not passed. Events only filter `approved === 'y'`.

**Business date rule:**

Displayable-date filtering uses the `America/Chicago` calendar date. Listings/events ending today remain visible through the end of the local day. If `endDate` is blank, use `startDate`. If both normalize to blank/invalid, exclude from public responses.

**Requirement:**

Apply the same displayable-date filtering to public events that sales use, using the business date rule above.

**Acceptance criteria:**

- Public events include only approved events where `normalized(endDate || startDate) >= todayInAmericaChicago`.
- Public sales continue using the same date rule.
- Admin event endpoints continue showing all events.
- Owner event endpoints continue showing the owner's events regardless of approval or date.
- Events and sales ending today remain visible.
- Invalid or blank public dates are excluded from public responses.

### 5.3 Event Detail Page Fetches All Events

**Severity:** High

**Current behavior:**

`SalePage.tsx` uses `GET /.netlify/functions/sales?id=<id>`, but `EventPage.tsx` still fetches `GET /.netlify/functions/events` and filters client-side.

**Why this matters:**

Direct event links transfer the full public event payload to render one event. A single-event endpoint improves frontend data flow and user-perceived performance. Because Google Sheets does not provide indexed SQL-style lookup through the current library usage, this requirement does not guarantee fewer origin rows are scanned server-side unless caching or a future datastore/index is added.

**Requirement:**

Add a public single-event endpoint, update `EventPage.tsx` to use it, and include direct event links in confirmation emails.

**Acceptance criteria:**

- `GET /.netlify/functions/events?id=<id>` returns exactly one public event when approved and displayable.
- `GET /.netlify/functions/events?id=<id>` returns `404` for missing, unapproved, expired, or invalid-date events.
- `EventPage.tsx` requests `/.netlify/functions/events?id=<id>` instead of the full list.
- `EventPage.tsx` uses `AbortController` cleanup and does not set loading/error state after abort.
- The event detail API response excludes `email`, `userId`, `approvalNotes`, and `approved`.
- Event confirmation emails include `https://events.tuunz.com/events/<event-id>` with copy indicating the link works once approved.

### 5.4 Approval, Expired, and Not-Found Detail States Need Clear UX

**Severity:** High

**Current behavior:**

Pending, denied, expired, and missing detail links can collapse into generic failure or not-found copy.

**Why this matters:**

Users receive links before approval. If a listing is pending or expired, the app should explain the state without suggesting the app is broken.

**Requirement:**

Improve detail-route error copy and post-submit/confirmation messaging.

**Acceptance criteria:**

- Post-submit confirmation UI clearly says submitted listings/events are pending review before public display.
- Confirmation emails clearly say direct links work once approved.
- Detail pages distinguish network/server load failure from unavailable public content where status allows it.
- `404` from a detail endpoint displays friendly copy such as “This listing is not currently available. It may still be pending review, expired, or no longer public.”
- Network/server failures display retry-oriented copy.

### 5.5 Public API Responses Are Not Cached

**Severity:** High

**Current behavior:**

Public sales and events endpoints call Google Sheets on each origin request. There are no explicit public CDN cache headers.

**Why this matters:**

Google Sheets is slow relative to a normal database. Public list pages and direct links can feel stalled. Manual approval happens outside the app in Google Sheets, so TTL-based freshness is required. Because stale-while-revalidate can serve older cached content while the CDN refreshes, the user-facing freshness target is eventual visibility shortly after the 60-second fresh window, not a strict 60-second guarantee.

**Requirement:**

Add explicit Netlify-compatible HTTP caching for public GET responses.

**Public success response headers:**

```txt
Cache-Control: public, max-age=60, stale-while-revalidate=300
Netlify-CDN-Cache-Control: public, max-age=60, stale-while-revalidate=300
```

**Authenticated/private/error response headers:**

```txt
Cache-Control: no-store
```

**Acceptance criteria:**

- Public `GET /.netlify/functions/sales` 200 responses include the public success cache headers.
- Public `GET /.netlify/functions/sales?id=<id>` 200 responses include the public success cache headers.
- Public `GET /.netlify/functions/events` 200 responses include the public success cache headers.
- Public `GET /.netlify/functions/events?id=<id>` 200 responses include the public success cache headers.
- Public `404` responses use `Cache-Control: no-store`.
- Admin and owner endpoints use `Cache-Control: no-store`.
- Mutation responses use `Cache-Control: no-store`.
- Manual Google Sheet approval updates should usually appear after the 60-second fresh cache window, but stale responses may be served for up to an additional 300 seconds while revalidation occurs.

### 5.6 Input Validation Is Too Loose

**Severity:** High

**Current behavior:**

Sales and events validate presence of required fields and basic date order, but they do not consistently validate maximum lengths, coordinate ranges, URL protocols, category values, or image counts.

**Why this matters:**

Malformed or unsafe values can be stored in Google Sheets and later rendered in the app or email HTML. React escapes text content, but URL fields and email HTML require explicit validation and escaping.

**Validation constants:**

- `MAX_TITLE_LENGTH = 120`
- `MAX_DESCRIPTION_LENGTH = 3000`
- `MAX_ADDRESS_LENGTH = 300`
- `MAX_COST_LENGTH = 100`
- `MAX_WEBSITE_URL_LENGTH = 1000`
- `MAX_IMAGE_URL_LENGTH = 1000`
- `MAX_IMAGES = 4`, matching the current upload UI
- `MAX_REQUEST_BODY_LENGTH = 1_000_000` bytes

**Requirement:**

Add shared validation helpers inside the relevant Netlify functions or a shared server utility.

**Acceptance criteria:**

- Sales POST and PUT enforce title, description, address, dates, coordinates, and images validation.
- Events POST and PUT enforce title, description, address, dates, coordinates, category, website URL, cost, and images validation.
- `lat` must be a finite number between `-90` and `90`.
- `lng` must be a finite number between `-180` and `180`.
- Image URLs must use `http:` or `https:`.
- Event website URLs must use `http:` or `https:`.
- Event category must be empty or one of `EVENT_CATEGORIES`.
- Images are limited to `4`.
- Request body larger than `1_000_000` bytes returns `413`.
- Validation errors return `400` with safe, user-readable messages.
- Server errors do not return raw exception messages to public clients.
- Client-facing form errors use accessible messaging with `role="alert"` or `aria-live`, and invalid fields use `aria-invalid` plus descriptive helper/error text where practical.

### 5.7 Email HTML Escaping Is Incomplete for Image URLs

**Severity:** Medium

**Current behavior:**

Email templates escape text fields, but admin notification image URLs are interpolated directly into `<img src="...">` strings.

**Requirement:**

Validate image URLs on input and escape URLs before inserting them into email HTML.

**Acceptance criteria:**

- Admin notification image URLs are protocol-validated before storage.
- Admin notification image URLs are escaped before HTML interpolation.
- Invalid image URLs are rejected at submission/update time.

### 5.8 Unknown Routes Can Render a Blank Page

**Severity:** Medium

**Current behavior:**

`src/App.tsx` has no catch-all route under the layout. `netlify/edge-functions/host-router.ts` redirects cross-host app paths before the SPA renders, so unknown event-host non-event paths may redirect to the sales host by design.

**Requirement:**

Add a branded 404 page and route fallback that works with the existing host-router behavior.

**Acceptance criteria:**

- Unknown sales app routes render a 404 page inside `Layout`.
- Unknown `/events/*` routes render an event-oriented 404 page inside `Layout`.
- Non-event paths on `events.tuunz.com` may continue redirecting to `sales.tuunz.com` per the existing edge function.
- 404 UI uses the existing zinc/white card style, rounded bordered cards, and current button/link treatments.
- 404 UI preserves mobile navigation spacing.
- Sales 404 primary CTA links to `/table`.
- Events 404 primary CTA links to `/events`.
- 404 page has an `h1`, useful document title, keyboard-visible links/buttons, and programmatic focus on route load or page heading/main content.

### 5.9 Remaining Public Fetch Effects Need Cleanup

**Severity:** Medium

**Scope:**

This pass covers public browsing/detail pages:

- `TablePage.tsx`
- `CardPage.tsx`
- `MapPage.tsx`
- `EventTablePage.tsx`
- `EventCardPage.tsx`
- `EventMapPage.tsx`
- `EventPage.tsx`
- `SalePage.tsx` cleanup should be corrected so aborted requests do not run final state updates.

Owner/admin/saved pages may be addressed in a later pass unless they are touched by this work.

**Requirement:**

Add `AbortController` cleanup to scoped frontend fetch effects.

**Acceptance criteria:**

- Scoped fetch effects abort on unmount.
- Aborted fetches do not display error messages.
- Aborted fetches do not update loading state after abort.
- Existing loading/error UI remains visually consistent: current `SkeletonLoader` patterns where already used, existing spinner style for maps/details, and existing red bordered retry cards for fetch failures.

### 5.10 Geocode Endpoint Abuse Risk

**Severity:** Medium

**Current behavior:**

`/.netlify/functions/geocode` is a public unauthenticated proxy to a geocoding provider. This can be abused more easily than cached sales/events reads.

**Requirement:**

Add basic geocode input validation and load protection.

**Acceptance criteria:**

- Geocode query is required and trimmed.
- Geocode query has a maximum length of `300` characters.
- Empty or overlong queries return `400`.
- Geocode responses include short-lived cache headers where safe.
- UI geocode calls remain debounced before hitting the function.
- Platform-level rate limiting is preferred; function-level throttling is acceptable only if documented as best-effort.

### 5.11 Public GET Rate Limiting Is Deferred

**Severity:** Medium

**Current behavior:**

Authenticated POST submission rate limiting exists per user. Public sales/events GET endpoints do not have rate limiting.

**Decision:**

Do not implement in-memory function-level GET rate limiting for sales/events in this pass. Serverless memory is unreliable across Netlify instances. Public caching is the primary mitigation. Revisit durable/platform-level rate limiting after observing production behavior.

**Acceptance criteria:**

- Sales/events public GET rate limiting is documented as deferred.
- Public caching is implemented first.
- If abuse persists, use Netlify/platform controls or a durable store rather than relying only on per-instance memory.

### 5.12 Frontend Accessibility Gaps

**Severity:** Medium

**Current behavior:**

Several UI patterns need accessibility hardening in affected flows:

- Clickable table rows and cards are not consistently keyboard-operable.
- Some icon-only buttons rely on `title` or lack accessible names.
- Filter inputs rely on placeholders instead of visible or programmatic labels.
- Route transitions do not consistently move focus to page content.
- Modal/dialog components need consistent semantics and focus handling.
- Error/status messages are often visual-only.

**Requirement:**

Fix accessibility issues in the flows touched by this PRD without redesigning the UI.

**Acceptance criteria:**

- Public sales cards/table rows that open details are keyboard-operable or include an explicit keyboard-accessible detail control.
- Public event cards/list rows preserve keyboard-accessible navigation.
- Icon-only controls in affected pages have accessible names via `aria-label` or visible text.
- Public filters in affected pages have labels via visible text, `aria-label`, or `aria-labelledby`.
- 404 and detail pages move focus to the page heading or main content on route load.
- Modals touched by this work include `role="dialog"`, `aria-modal="true"`, an accessible name, Escape close behavior, initial focus, and focus return where practical.
- Error and status messages introduced or touched by this work use `role="alert"` or `aria-live` where appropriate.

## 6. Deferred Engineering Cleanup

These items are valid engineering improvements but are lower priority than the privacy, performance, routing, and accessibility fixes above.

### 6.1 React Query or Shared Data Provider

The code currently does not include `@tanstack/react-query`. Adding it may be worthwhile for request deduplication and stale-while-revalidate behavior, but it is a dependency decision. If not adding React Query, use a lightweight shared hook/context for public sales and events.

### 6.2 Pagination

Pagination is not required for the current list/map product experience because users expect all displayable listings/events to appear. Revisit pagination only when dataset size creates measurable latency that caching and date filtering do not solve.

### 6.3 React.memo and useCallback Cleanup

Memoization should be applied only where profiling shows repeated expensive renders. Do not add widespread `useCallback` or `React.memo` as default cleanup.

### 6.4 PostPage Decomposition

`PostPage.tsx` is large and should eventually be decomposed for maintainability. This is not on the critical path for user-facing reliability, privacy, performance, or accessibility.

### 6.5 Google Sheets Limitations and Future Migration

Google Sheets requires full-row scans for many lookup and rate-limit operations through the current library usage. It has no transaction/isolation guarantees for concurrent edits, approval happens manually outside the app, and all owner edits reset approval. A future Supabase/Postgres migration should be documented separately if listing volume grows.

**Migration trigger criteria:** begin migration planning when either (a) the p95 origin response latency on `/.netlify/functions/sales` or `/.netlify/functions/events` exceeds **3 seconds** measured without CDN cache, or (b) the combined approved row count across sales and events exceeds **1,000 rows**, whichever comes first. Neither threshold requires an immediate cut-over — it signals that the cost of migration is lower than the cost of continued Google Sheets latency.

## 7. Recommended Implementation Plan

### Phase 1: Privacy, Direct Links, and Blank-Screen Prevention

1. Add public serializers for sales and events.
2. Remove `email`, `userId`, `approvalNotes`, and `approved` from all public responses.
3. Add event displayable-date filtering using `America/Chicago` date rules.
4. Add `GET /.netlify/functions/events?id=<id>` and update `EventPage.tsx`.
5. Add direct event links to event confirmation emails.
6. Improve pending/expired/not-found detail messaging.
7. Add 404 fallback route and page that respects host-router behavior.

### Phase 2: Performance and Resilience

1. Add public cache headers to sales and events public GET responses.
2. Add no-store headers to authenticated/private/mutation/error responses.
3. Add `AbortController` cleanup to scoped public fetch effects.
4. Correct `SalePage.tsx` abort behavior so abort does not update loading state.
5. Add safe error responses for public endpoints.
6. Measure public endpoint response timing after cache headers deploy.

### Phase 3: Input and Email Safety

1. Add sales input validation for POST and PUT.
2. Add events input validation for POST and PUT.
3. Validate and escape URLs used in email templates.
4. Add geocode query validation and cache/debounce protections.
5. Add validation tests or lightweight function-level tests where feasible.

### Phase 4: Accessibility Remediation for Touched Flows

1. Add labels/accessibility names to affected filters and icon-only controls.
2. Ensure affected card/row detail interactions are keyboard-operable.
3. Add route focus behavior for 404 and detail pages.
4. Add accessible error/status messaging for touched flows.
5. Improve dialog semantics for modals touched by the implementation.

### Phase 5: Load Protection and Data Layer Decisions

1. Evaluate whether platform-level rate limiting is available.
2. Revisit durable GET throttling if caching does not sufficiently reduce abuse/origin load.
3. Decide whether to add React Query or a shared data provider.
4. Document future Supabase database migration criteria.

## 8. Testing Requirements

### API Privacy Tests

- Confirm public sales list responses exclude `email`, `userId`, `approvalNotes`, and `approved`.
- Confirm public single-sale responses exclude `email`, `userId`, `approvalNotes`, and `approved`.
- Confirm public events list responses exclude `email`, `userId`, `approvalNotes`, and `approved`.
- Confirm public single-event responses exclude `email`, `userId`, `approvalNotes`, and `approved`.

### API Correctness Tests

- Expired sales do not appear publicly.
- Expired events do not appear publicly.
- Sales/events ending today in `America/Chicago` remain visible.
- Sales/events with invalid or blank public dates do not appear publicly.
- Unapproved sales/events do not appear publicly.
- Admin endpoints still show pending, rejected, expired, and internal fields for authorized admins.
- Owner endpoints still show the owner's own listings/events.

### API Performance and Cache Tests

- Public list endpoints include expected public cache headers on `200`.
- Public detail endpoints include expected public cache headers on `200`.
- Public `404` responses use `Cache-Control: no-store`.
- Authenticated/private responses use `Cache-Control: no-store`.
- Direct sale and event links load without fetching full public lists from the frontend.

### Input Validation Tests

- Missing required fields return `400`.
- Overlong fields return `400`.
- Request bodies over `1_000_000` bytes return `413`.
- Invalid coordinates return `400`.
- Invalid date ranges return `400`.
- Invalid image URLs return `400`.
- Invalid event website URLs return `400`.
- Invalid event categories return `400`.
- More than `4` images returns `400`.

### Frontend UX Tests

- Unknown sales routes render the sales 404 page with `/table` CTA.
- Unknown `/events/*` routes render the event 404 page with `/events` CTA.
- Direct sale and event links load expected content.
- Detail `404` states show friendly pending/expired/unavailable copy.
- Network failures show retry-oriented copy.
- Aborted requests do not show visible error states.
- Existing list, card, and map views still render on desktop and mobile.
- Existing loading/error states remain visually consistent.

### Accessibility Tests

- 404 pages have an `h1`, useful document title, host-specific CTA, and keyboard-visible controls.
- Route loads for 404/detail pages move focus to heading or main content.
- Affected filters have accessible labels.
- Affected icon-only controls have accessible names.
- Affected detail-opening rows/cards are keyboard-operable or include keyboard-accessible detail controls.
- Touched modals expose dialog semantics and basic focus behavior.
- New/touched error and status messages are announced with `role="alert"` or `aria-live` where appropriate.

### Verification Commands

- `npm run lint` must pass.
- `npm run build` must pass.
- `npm run test:run` should pass if tests are present and environment supports them.
- Netlify Dev smoke checks should be used for function behavior that is not covered by unit tests.

## 9. Success Metrics

1. Public API responses expose no owner email, Supabase user IDs, approval notes, or approval flags.
2. Public sales and events endpoints return only approved and current displayable records.
3. Direct sale and event detail routes use single-record frontend API calls.
4. Public endpoints include specified cache headers and feel materially faster after deploy.
5. Unknown routes and unavailable detail links no longer produce blank or misleading states.
6. Submission endpoints reject malformed URL, coordinate, date, category, oversized, and over-image-limit payloads.
7. Affected public browsing and detail flows are keyboard-usable and have accessible labels/error states.

## 10. Final Decisions

1. Cache TTL for public sales/events is `60` seconds with `300` seconds stale-while-revalidate.
2. Displayable-date filtering uses the `America/Chicago` calendar date.
3. Public serializers exclude `email`, `userId`, `approvalNotes`, and `approved`.
4. Maximum image count is `4`, matching the current upload UI.
5. Sales/events public GET rate limiting is deferred until after caching and platform controls are evaluated.
6. React Query is deferred indefinitely. The browser HTTP cache plus SPA route isolation (pages do not render simultaneously) already deduplicate public data fetches. Revisit only if two or more simultaneously-rendered views require the same public data.
7. A shared data provider context for sales/events is not added. It would duplicate a benefit already provided by HTTP cache and would introduce state-lifecycle complexity (invalidation, stale detection) that the current co-located `useState`/`useEffect` pattern avoids cleanly.
8. Netlify platform-level rate limiting (`[[rateLimit]]`) requires a Pro plan or higher. Stanzas are documented in `netlify.toml` comments, ready to enable on plan upgrade. In-memory function-level GET rate limiting is not implemented (unreliable across serverless instances).
