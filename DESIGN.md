# Design System — Tuunz

## Product Context
- **What this is:** A garage sales & community events platform that meets non-technical users where they are (Google Sheets as CMS, no app to install).
- **Who it's for:** Mostly older, non-technical folks running garage sales, plus community event organizers. People who tape flyers to telephone poles, not people who use SaaS dashboards.
- **Space/industry:** Local community listings, neighborhood discovery. Peers: Craigslist, Facebook Marketplace, Eventbrite, Nextdoor. None of them feel like a neighborhood.
- **Project type:** Web app (React SPA) with two subdomains: sales.tuunz.com and events.tuunz.com

## Aesthetic Direction
- **Direction:** Organic/Natural — warm paper, ink, map, and the physical energy of a Saturday morning garage sale.
- **Decoration level:** Intentional — subtle paper texture in backgrounds, hand-drawn accents on status labels, map pins that look like they were placed by a person. No decorative blobs, no glassmorphism.
- **Mood:** "The neighborhood, not the internet." Every screen should feel local, physical, community-grounded. Warm, approachable, low-friction. The opposite of a SaaS dashboard.
- **Reference sites:** Craigslist (community corkboard utility), Etsy (warm marketplace typography), Airbnb (map-first discovery). None of these individually — Tuunz occupies the space between them.

## Typography
- **Display/Hero:** Fraunces — warm serif with optical sizing. Headlines feel hand-set, not corporate. Pairs with the hand-drawn TUUNZ! logo without competing. Use `font-variation-settings: 'opsz' 144` for large sizes, `'opsz' 36` for card titles.
- **Body:** Atkinson Hyperlegible — designed for low-vision readers. Critical for the older target audience. Friendly, readable, not sterile. Used for navigation, cards, forms, map labels, buttons, and table views.
- **UI/Labels:** Same as body (Atkinson Hyperlegible). No separate UI font.
- **Accent:** Caveat — handwritten, used ONLY for 1-2 word status labels ("open now," "today," "free pile") and map notes. Never for body text or sentences.
- **Data/Tables:** Atkinson Hyperlegible with `font-variant-numeric: tabular-nums` for dates, times, and counts.
- **Code:** Not applicable for this product.
- **Loading:** Google Fonts CDN. Preconnect to `fonts.googleapis.com` and `fonts.gstatic.com`.
  ```html
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700;9..144,900&family=Atkinson+Hyperlegible:wght@400;700&family=Caveat:wght@400;700&display=swap" rel="stylesheet">
  ```
- **Scale:**
  - xs: 12px / 0.75rem — map attribution, tiny labels
  - sm: 14px / 0.875rem — nav links, card meta, form inputs
  - base: 16px / 1rem — body text, card descriptions
  - lg: 18px / 1.125rem — card titles, section subtitles
  - xl: 24px / 1.5rem — section titles
  - 2xl: 36px / 2.25rem — page headlines
  - 3xl: 42px / 2.625rem — hero headlines
  - handwritten: 20-28px (Caveat) — status labels, map notes

## Color
- **Approach:** Restrained — one accent (terracotta) + warm neutrals. Color is rare and meaningful. Status colors feel physical: forest green paint, amber tag, warm gray tape.
- **Primary:** `#C2410C` (terracotta) — primary actions, active states, links. Earthy and warm, not tech-blue.
- **Secondary:** `#9A3412` (accent-strong) — hover/pressed states for primary buttons.
- **Neutrals (warm, not cool):**
  - `#F8F1E3` — background (warm cream, paper in sunlight)
  - `#FFFFFF` — surface (clean white cards, listings pop against cream)
  - `#FFFCF5` — surface-raised (slightly warm white for raised elements)
  - `#2A2520` — text (warm near-black, not zinc)
  - `#7A6F62` — text-muted (warm gray)
  - `#A89B8C` — text-soft (lightest warm gray, placeholders)
  - `#E7DCC8` — line (warm border)
- **Semantic:**
  - Success/Open: `#15803D` (forest green) — bg soft: `#D1FAE5`
  - Warning/Busy: `#CA8A04` (amber) — bg soft: `#FEF3C7`
  - Closed: `#8B8275` (warm gray) — bg soft: `#E7DCC8`
  - Error: `#C2410C` (same as accent — errors are urgent actions)
- **Dark mode:** Redesign surfaces, not just invert. Reduce saturation 10-20%.
  - `--background: #1F1B16` (warm dark brown, not zinc-900)
  - `--surface: #2A2520`
  - `--surface-raised: #332D27`
  - `--text: #F5EFE3`
  - `--text-muted: #A89B8C`
  - `--accent: #F97316` (slightly brighter terracotta for dark bg contrast)

## Spacing
- **Base unit:** 8px
- **Density:** Comfortable — generous breathing room. This is a browsing product, not a data dashboard.
- **Scale:** 2xs(2) xs(4) sm(8) md(16) lg(24) xl(32) 2xl(48) 3xl(64)
- **Card internal padding:** 24px (lg)
- **Map controls:** 40px touch targets (larger than default Leaflet for older users)
- **Form input padding:** 10px 14px (generous for touch)

## Layout
- **Approach:** Map-first poster — the map IS the product, not a widget inside a page. Cards and list views are overlays/alternatives, not separate destinations. First viewport answers "what's near me right now?" before anything else.
- **Grid:** Map view is full-bleed. Card view: 3 columns desktop, 2 tablet, 1 mobile. List view: single column, max-width 800px.
- **Max content width:** 1200px for card/list views. Map view has no max width — it's full-bleed.
- **Border radius:** sm: 6px (badges, small elements) / md: 8px (buttons, inputs) / lg: 12px (cards) / xl: 16px (mockup frames, large containers) / full: 9999px (pills, status dots)
- **Pinned flyer cards:** Slight rotation (-1deg to 1deg) to feel pinned, not placed. Subtle shadow.

## Motion
- **Approach:** Intentional — motion aids comprehension and adds personality, but never decorates.
- **Easing:** enter(ease-out) exit(ease-in) move(ease-in-out)
- **Duration:** micro(100ms) short(200ms) medium(300ms) — keep it snappy, this is a utility product
- **Specific animations:**
  - Map pins: subtle drop-in with bounce when sales open (200ms)
  - Status changes: animate like flipping a sign (300ms crossfade)
  - Card hover: shadow elevation (200ms)
  - Pinned card: slight rotation on mount, settles to rest (300ms)
  - Live Pulse markers: pulse-ring animation (1.8s ease-out infinite) — already implemented
- **No:** scroll-driven parallax, decorative animation, loading spinners that don't communicate progress

## Decisions Log
| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-08-31 | Initial design system created | Created by /design-consultation. Memorable thing: "The neighborhood, not the internet." Three voices synthesized: Codex (hand-lettered noticeboard), Claude subagent (Saturday morning map), main agent (warm paper + terracotta). |
| 2026-08-31 | Fraunces for display | Warm serif with optical sizing. Pairs with hand-drawn logo. Not quirky (regular, not Soft Wonky) — clarity for older users. |
| 2026-08-31 | Atkinson Hyperlegible for body | Unanimous across all three design voices. Designed for low-vision readers. Critical for target audience. |
| 2026-08-31 | Caveat for handwritten accents | More natural than Patrick Hand. Used only for 1-2 word status labels. Feels like someone wrote it on a sign. |
| 2026-08-31 | Terracotta accent (#C2410C) | Earthy, warm, unexpected. Instant differentiation from every blue tech product. "Neighborhood" not "brand." |
| 2026-08-31 | Warm cream background (#F8F1E3) | Every competitor uses white or light gray. Cream signals "this isn't another tech platform." White card surfaces maintain photo contrast. |
| 2026-08-31 | Map-first poster layout | The map IS the product. Combines Codex's poster framing with map-as-product emphasis. First viewport answers "what's near me right now?" |
