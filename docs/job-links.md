# Job links

One identity for a show across the console (reconciliation C1, 2026-12-20).

## Source of truth

Front Office jobs, in the saved Front Office document (`sbd.frontOffice.document.v1`).
A job has an id, a name, a client and a venue. No other application stores client
or venue identity as a record.

## The link

Seven plans may carry an optional `jobId`: Video, Audio, Lighting, Infrastructure
(Power, Network & Cable), The Shop, Show Control and Show Ops. The field is absent in every plan written
before this change, and those plans load and save unchanged.

- `apps/shared/av-console/job.ts` is the only reader. `listJobs` returns the saved
  jobs or a plain error; it never throws and never writes.
- Zod plans (Video, Audio) declare `jobId` in their schema. The others compose it at
  the console boundary with `withJob`, beside `workspace`, so each domain validator
  stays as it was.
- A plan's export file carries its `jobId`. A link to a job that is not in this
  browser is kept and shown as "Linked job was removed", with Unlink.

- Removing a job in Front Office names the saved plans linked to it first
  (`plansLinkedTo`, read-only). The plans are not changed.

## The control

Menu, Job in the console header:

- **Active job** chooses which job Link offers. It is a device preference
  (`sbd.avSuite.job.v1`), not part of any plan.
- **Link to active job** sets the open plan's `jobId`. A plan still named
  "Untitled ..." takes the job's name, and an empty venue field takes the job's
  venue. Nothing is saved until Save.
- **Unlink** removes the field.
- **Rename plan to** (the job's name) shows only while a linked plan goes by another
  name. Relinking never renames a plan by itself; this button does, and Save keeps it.
  Decided 2026-12-29 (Q-013), and easy to change.

Linking never writes to Front Office.

## Offline

Linking works offline. A link is browser data only: the job list is read from the
saved Front Office document and the `jobId` is written by the plan's own Save, so
once the console has cached itself, Link, Save and reload need no network.

## Checks

`npm run test:av-job-links-browser` checks all seven plans:

- link, save, reload, a job removed in Front Office, and unlink;
- a plan the operator already named keeps that name when linked;
- with two jobs, changing the active job never relinks a plan, and Link does;
- a linked backup restored in another browser keeps its link, with the job present,
  with the job absent ("Linked job was removed") and in a phone window;
- the same flow in phone and tablet windows (375, 680 and 900 wide);
- link, save and reload offline.

It also checks that relinking to a second job keeps the plan's name, and that the
rename button then gives it the second job's name.

The check runs in Chromium with emulated window sizes. Safari and a physical phone
are not covered by it.
