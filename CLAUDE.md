# Comediq - Claude Code Preferences

## PR Workflow

- When finishing a PR, always mark it ready for review and merge it immediately. Do not leave PRs as drafts waiting for manual merge.

## Open mic data conventions

- **Mic names put the start time first.** `5 Buddha Room Hour Mic`, never
  `The Buddha Room 5 Hour Mic`, which reads as a five hour mic. Shape is
  `<start time> <venue> <what the room calls it>`.
- **If a start time changes, the name and the end time both change with it.**
  A mic is 90 minutes unless the room specifically says it is a one hour mic.
- **Run `python scripts/ingest/report_stale_labels.py` before shipping a
  batch.** Names carry labels like `*SKIPS 9/14*` that nothing expires.
- Full detail lives in `documentation.md` under "Open mics".

## Supabase safety (standing rule)

- **Never run `DELETE`, `DROP`, `TRUNCATE`, or an unscoped `UPDATE` against
  Supabase.** Not on test rows, not to tidy up after yourself, not "just this
  once". The project is add-only.
- **To test, either** wrap the whole thing in a transaction that rolls back
  (a `do $$ ... raise exception 'TEST RESULTS ...' $$` block works), **or**
  mark the rows you make as test data (`note` containing `TEST`,
  `active = false`) and **leave them there**.
- Migrations are add-only too: no dropped columns, no renames, no edits to an
  existing function or policy. Add a new version beside the old one.

## UI work

- Read `docs/ui-guidelines.md` before changing anything people see.
- **IMPORTANT: boxes that sit next to each other must be the same size.**
  Inputs, cards, buttons and chips in the same row get the same width and
  height, and their edges line up (labels that wrap must not push one box
  lower than its neighbour; a `$` or icon goes inside the box, not beside it
  stealing width). Mismatched boxes are the fastest way to make Comediq look
  like AI slop instead of professional software, so check every row of
  boxes on a 390px phone screenshot before shipping.
- **IMPORTANT: dropdown arrows never touch the edge of the box.** Adam
  really dislikes the default look where a dropdown's arrow sits flush
  against the right border; it reads as AI slop. Every dropdown needs real
  space on the right: the arrow sits about 14px in from the edge and the box
  has about 40px of right padding so the text never runs under it. A global
  rule in `src/index.css` does this for every plain `<select>`; if you build
  a custom dropdown or use `appearance-none`, give its chevron the same
  breathing room.
