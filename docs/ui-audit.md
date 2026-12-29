# UI audit, 2026-12-29

Local build, five pages, 390 / 820 / 1280 wide, axe (WCAG 2.2 AA) plus screenshots. Scores are a judgment, weighted per the brief.

| Page | Before | After | Main thing holding it back |
|---|---|---|---|
| Home `/` | 74 | 76 | Looks generic; floating phone nav also shows on desktop |
| Perform `/perform` | 58 | 67 | Crowded mic rows, many controls per row |
| Open mics `/open-mics` | 58 | 67 | Same list as Perform |
| Laugh `/laugh` | 62 | 68 | Large empty poster block at top (check on the live site) |
| Sign in `/auth` | 78 | 79 | Plain form |

## Fixed
- Contrast failures (day tabs were 1.99:1, mic row text 3.4 to 3.9:1).
- Unlabeled icon buttons on Laugh.
- axe target-size failures on mic rows.

## Open
- P1: floating bottom nav duplicates the top nav on desktop.
- P1: Laugh poster block renders empty locally.
- P1: mic row clutter.
- P2: many targets are still under 44px (about 360 on Perform).
- P2: homepage says 500+ mics, sign in says 300+.

## Not tested
Keyboard-only use, screen readers, signed-in pages, load speed, real devices.
