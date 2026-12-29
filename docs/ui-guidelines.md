# Comediq UI guidelines (read before any UI change)

## Brand
- Royal blue `#1E4894`, deep `#173A7A`, navy `#0C1D3D`, cream `#F4EDE1`, sky `#8FC2F5`. No green.
- No pill or circle badges with all-caps mono text. No em dashes in copy.
- One main button per screen. Bold, human looking, not templated.

## Type and space
- Display: condensed heavy uppercase for headlines only, max 6rem, `text-wrap: balance`.
- Body 16px where possible, never below 12px for anything people must read.
- Spacing steps: 4, 8, 12, 16, 24, 32, 48, 64.
- Numbers in times and prices: `tabular-nums`.

## Accessibility (WCAG 2.2 AA)
- Text contrast 4.5:1 (large text 3:1). On blue, secondary text is cream or white at 70% or more.
- Do not use `blue-600` text on the blue background (it measured 1.99:1).
- Targets at least 24px, aim for 44px on phones. Icon-only buttons need `aria-label`.

## Motion
- Press: `scale: 0.97`, 150ms (already global in `src/index.css`).
- Ease-out to enter. Menus 150 to 250ms. Exits about 20% shorter. Respect reduced motion.
- Animate transform and opacity. Ask "should this move at all?" first.

## Check before shipping
- Screenshots at 390, 820 and 1280 wide. No sideways scroll. axe with WCAG 2.2 AA tags.

## Skills and sources
- `.claude/skills/emil-design-eng`, `.claude/skills/improve-animations` (MIT, emilkowalski/skills), copied as text.
- Checklist ideas also from pbakaus/impeccable and leonxlnx/taste-skill. Those two were not installed: their packages run scripts or hooks on your machine.
- Figma: https://www.figma.com/design/8TJy2dkzRy1azwvInATwwG

## New site tokens (/new, 2026-12-29)
- Scoped under `.nq` in `src/components/new/newSite.css`: paper `#F4EDE1`, paper-2 `#EAE0CD`, ink `#0C1D3D`, muted `#46536F` (passes 4.5:1 on both papers), fonts Bricolage Grotesque (display, capped at 6rem) and Geist (body). Motion curves `--ease-out`, `--ease-in-out`, `--ease-drawer` from the emil-design-eng skill.

## Buttons (glass button system, 2026-12-29)
Shared by the website mic list (`src/components/mic/micListTheme.css`, classes `.mq-btn-primary` and `.mq-btn`), the phone app and /new. Use these exact numbers.
- **Primary (one per row or screen, e.g. Register):** background `linear-gradient(135deg, rgba(30,72,148,0.92), rgba(23,58,122,0.88))`, 1px gradient edge `rgba(255,255,255,0.55)` to `rgba(143,194,245,0.35)`, `inset 0 1px 0 rgba(255,255,255,0.35)`, shadow `0 8px 20px rgba(30,72,148,0.28)`, cream `#F4EDE1` text at 700, min height 52px, radius 14px, `backdrop-filter: blur(12px)`. Dark theme: cream glass `rgba(244,237,225,0.92)` with navy text.
- **Secondary (icon actions, header buttons):** fill `rgba(255,255,255,0.55)` light / `rgba(255,255,255,0.10)` dark, 1px edge `rgba(30,72,148,0.22)` light / `rgba(255,255,255,0.28)` dark, `blur(10px)`, min height 44px, radius 12px, navy text light / white dark. Hover a little more opaque. On or pressed: blue fill, white text (dark theme: navy fill with a sky edge, because royal vanishes on a royal card).
- **All:** press `scale: 0.97` over 150ms ease-out, a visible 3px focus ring, no motion when reduced motion is on, solid fills when `prefers-reduced-transparency: reduce`.
- **Words on every action.** No icon-only buttons: "Like 2", "Map", "Instagram" (or "IG" when tight), "Calendar". If a phone is too narrow for words beside the icon, put the word under it at 11px. Never drop the word. Gaps of 8px between buttons. Keep `aria-label`, starting with the visible words.

## Money
- Every dollar amount shows cents: "$5.00", "$10.00", "$5.90". "Free" stays "Free"; an empty cost says "Cost not listed". Small note under the price ("+ 1 drink"). Tabular numbers.
- Use `formatMoney`, `withCents` or `formatCostText` from `src/utils/micRowFormat.ts` (`formatCost` in `micFormat.ts` and the map's `MapUtils.formatCost` already call them).

## Mic list colours
- Borough strips use palette tints only (`src/utils/boroughColors.ts`, with a separate set for dark cards). No brown, orange, purple or green anywhere in the list area.
- Light / Dark / Match my device for the mic list lives in settings (site menu and /profile), not in the list.
