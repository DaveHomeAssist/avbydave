# Show Board timeline

**Date:** December 20, 2026

The AOM show board (systembydave.com/aom-show-board.html) was a one-off page for one
conference. Its timeline now lives in the AV by Dave console as part of Show Ops, so
it works for any show. The AOM page is unchanged.

## Where it is

`/av/?app=show-ops`, view **Show board**, with two panels:

- **Timeline**: rooms down the side, sessions across the day on a shared hour axis.
  Day tabs, add day (optionally copying the room list), add room, tap a room to add
  sessions or edit it, tap a session to mark it checked or cancelled or change its
  times. Pinch windows are shaded, and when the day's date is today a red line marks
  the time. A room whose name matches a Rooms record shows its readiness.
- **Turns**: live now and next turns (on today's day), pinch windows, the turn stack
  and Copy summary (the same text format the AOM page copies).

The **Project** panel has **Show board schedule**: paste a schedule (room name on its
own line, its times below, a blank line between rooms) or load an AOM board JSON
file. Both show a preview first, and land as unsaved edits.

## Data

The board is the optional `schedule` field of the Show Ops document
(`sbd.showOps.document.v1`, schema `system-by-dave.show-ops.v1`). Documents without
it load unchanged. Shape and rules are in `show-ops/timeline.mjs`:

- `schedule = { activeDay, turnWindow, days[] }`, `turnWindow` 5 to 240 minutes (default 30)
- `day = { id, label, date ('' or YYYY-MM-DD), rooms[] }`, up to 31 days
- `room = { id, name, group, note, sessions[] }`, up to 100 rooms a day
- `session = { id, start, end (HH:MM, end after start), title, cancelled, checked }`, up to 60 a room

Turns, pinch windows (two or more rooms turning within `turnWindow`, overlapping) and
the axis are computed, never stored. Save stays explicit, like every Show Ops edit.

## Checks

`node --test show-ops/timeline.test.mjs` (in `npm run test:show-ops`) and
`node scripts/probe_show_board.mjs` (in `npm run test:show-ops-browser`).
The phone viewport probe is `node scripts/probe_show_board_viewport.cjs`.
