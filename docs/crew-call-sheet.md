# Crew call sheet

Show Ops, view "Call sheet" (Q-025, December 29, 2026).

- Crew records may carry four optional fields: `role`, `call`, `release` and `contact`.
  Times are 24 hour `HH:MM` at the venue. Files without them load unchanged, and an
  old call time typed in Details stays there and prints under Notes.
- A copied Crew Call fills those fields. A time it cannot read stays in Details.
- The sheet lists everyone not Released, earliest call first, with the show name, date
  and, when the show is linked to a Front Office job, the venue. Operating notes do not
  print. It needs a show name and a date.
- The calendar file (`.ics`) holds one event per timed call, for everyone or one person.
  It carries no time zone, so each calendar reads the times as local to its own setting.
  A release at or before the call is the next day; without a release the event marks the
  call only. Contacts are left out, because the file is made to be passed on.

`show-ops/callsheet.mjs` owns the order, the time parsing and the file.
Checks: `show-ops/callsheet.test.mjs` and `scripts/probe_show_ops_console.mjs`
(through `npm run test:av-retained-browser`).
