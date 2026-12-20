# Advance questions to Front Office

Front Office owns the advance for a job. Show Ops still generates advance
questions from the gig template, and since 2026-12-20 (reconciliation B2) it
hands them over instead of keeping a second list.

- In Show Ops, Generate advance questions has **Download as Show Advance**. It
  writes a `system-by-dave.show-advance.v1` file: one request per question,
  status `needed`, priority `medium`, with the show name and date in `meta`.
- In Front Office, **Import Show Advance** copies that file into a new job. The
  operator chooses the client and venue; nothing binds by name. The same file
  is refused a second time by the existing duplicate guard.
- Sections: Power, Network and Labor map to the same Front Office sections.
  Rigging and Access have no section there and go to `venue`; the original
  topic stays in each request's `details`.
- Show Ops writes nothing to Front Office storage. The file is the handoff.

Code: `apps/show-ops/src/advanceFile.ts`. Checks:
`apps/show-ops/src/advanceFile.test.ts` and `scripts/av_gig_templates.test.mjs`.
