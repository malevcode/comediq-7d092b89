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
