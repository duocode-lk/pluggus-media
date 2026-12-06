# Design notes

The approved look is `prototype.html` in this folder (open it in a browser). Port it faithfully; these notes summarise its system.

## Idea
The compass from the logo: Pluggus points people and brands in the right direction. The hero shows a large orange compass with a gently swaying needle and live job cards around it.

## Colour
| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--navy` | #161b5e | #161b5e | Hero, dark bands, primary dark buttons, selected tabs |
| `--blue` | #1f5fbf | #1f5fbf | Gradient end, focus ring on inputs, part-time tags |
| `--orange` | #f26b1f | #f26b1f | Primary buttons, step numbers, accents (one per area) |
| `--orange-ink` | #c2490a | #ff9a5c | Orange text links on light grounds |
| `--peach` | #fff1e6 | #2d1c18 | Soft orange fills |
| `--ice` | #eaf2fd | #132257 | Soft blue fills |
| `--bg` | #ffffff | #0a0e28 | Page |
| `--soft` | #f4f6fc | #10153a | Alternate sections, filter panel |
| `--card` | #ffffff | #141a45 | Cards and panels |
| `--ink` | #0f1336 | #eef1ff | Text |
| `--mut` | #555b7c | #a9b0d6 | Secondary text |
| `--line` | #e2e6f2 | #262d60 | Borders |

Hero gradient: `linear-gradient(140deg,#121650,#161b5e 45%,#1d3f9e)` with a soft blue radial glow at the top right.

## Type
- Headings: Poppins 700 (hero 800), letter-spacing −0.02em, line-height 1.08. Hero 42–74 px, section titles 30–46 px, card titles 20 px.
- Text: DM Sans 400/500/700, 16.5 px body, 18–19 px leads, nothing under 13 px.

## Shape and spacing
- Radius: buttons fully rounded; inputs 14 px; cards 22–26 px; panels 28 px.
- Sections: 56–112 px vertical padding; content max width 1200 px; side gutter at least 16 px.
- Shadow: `0 1px 2px #0f13360d, 0 8px 24px -12px #0f133633` on hover and floating cards only.

## Components
Sticky blurred header with active-section highlight and a mobile menu below 1020 px · hero job finder (white bar, 4 fields → 2 rows on phones) · quick filter chips · audience cards overlapping the hero · tabbed "how it works" · bento services grid (one large navy card) · job cards (type tag colour by type, pay top right, location and duration facts, Apply + WhatsApp buttons) · sticky filter sidebar → stacked on tablets · pill checkboxes · segmented control · numbered vertical flow · dotted event route · navy footer with white logo pill.

Job type tag colours: Part-time blue on ice, Permanent green, Promotion orange on peach, Event violet.

## Behaviour
- One motion only: the compass needle sway. Card hover lifts 2–3 px. All motion off under `prefers-reduced-motion`.
- 44 px minimum touch targets, visible focus (3 px orange outline), 16 px inputs.
- Must read well in light and dark mode and at 390, 768 and 1280 px.

## Admin dashboard
Same tokens and fonts, calmer: white cards on `--soft`, navy sidebar on desktop, bottom tab bar on phones. Tables use the stacked layout on phones. Attendance buttons are large, colour-coded (Present green, Late amber, Left early amber, Absent with notice grey, No-show red) and usable with one thumb.
