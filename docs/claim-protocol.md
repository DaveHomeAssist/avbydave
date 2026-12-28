# Cross-Agent Queue Claim Protocol (Grok Bot, Codex, Claude)

Purpose: Let any agent (Grok Bot fleet, Codex, or Claude) pick up, claim, hand off, and complete work without colliding.

## 1. Canonical Task List & Where Queues Live
- **Canonical task list (all agents):** Notion **DB | Agent Work Queue** (`https://app.notion.com/p/440255fc8f44804da0b3f9d9cfb57e5a`, `collection://440255fc-8f44-80ee-ad23-000b2c609837`). Sgt Pepper (main chat) owns all writes to `DB | Agent Work Queue` and shared agent instructions; Claude's 9:41 PM ET run is read-only.
- **Operating guideline (do not confuse with old tracker):** `33a255fc8f4480dd8a32fbff3fc150a5` is **GOV | Agent Operating Guideline (LIVE)**. Never replace links to that ID.
- **Repo projects:** `QUEUE.md` at the root of the project's GitHub repo on `main` (if the repo already uses `docs/NEXT_STEPS.md` or another queue path, keep it in place or link from `QUEUE.md` so all agents find it in one place). Always add missing projects/repos to `DB | Agent Work Queue`.
- **Non-repo / admin lanes:** `/home/box/Dave/queues/<lane>.md` on the box.
- **Agent discovery:** Include the short "How to Claim" header at the top of `QUEUE.md` (and a 2-line pointer in `AGENTS.md` / `CLAUDE.md` if the repo has one).

## 2. Task Format & Required Fields
Give every actionable task a stable ID (`Q-001`, `Q-002`, ...) and structured claim fields:

````markdown
- [ ] **Q-001** — Short task title
  - `status:` `open` | `claimed` | `blocked` | `done`
  - `claimed_by:` `none` | `<agent>:<host-or-bot>` (e.g. `grokbot:tally`, `codex:mickey`, `claude:duncan`)
  - `claimed_at:` `YYYY-MM-DDTHH:MM:SS-05:00`
  - `lease_until:` `YYYY-MM-DDTHH:MM:SS-05:00` (default +2h; maps to `Claim Expires` in Notion)
  - `branch_or_pr:` `none` | `<branch or PR URL>`
  - `done_when:` Concrete verification criteria
  - `notes:` Handoff state, blocker, or verification proof
````

- **Freshness & locks in Notion:** Set `Claim Expires` on every claim and update `Last Checked` on every check or reconciliation.
- **Hard `Done` proof rule:** No task may be marked `Done` without all three:
  1. Completion date (`Date Completed`)
  2. Result (`Post-Task Notes`)
  3. Commit or PR link (`PR URL` or `Branch or Commit`)
- **Blocked rule:** Put the exact question for Dave directly in `Blocked On` (no `Needs Dave` checkbox).

## 3. Atomic Claim Flow (Git-Backed Lock)
1. **Sync first:** `git fetch origin && git pull --rebase origin main`.
2. **Pick a task:** Choose the highest-priority `open` task whose dependencies are `done`. You may also reclaim a `claimed` task only if its `lease_until` / `Claim Expires` is expired by >15 minutes and its branch/PR has no commits in the last 30 minutes.
3. **Claim & push:** Update `status: claimed`, `claimed_by`, `claimed_at`, and `lease_until` (+2h). Commit `queue: claim Q-001 (<agent>)` and push to `main`.
4. **On push conflict:** `git pull --rebase` and inspect `QUEUE.md`. If another agent claimed `Q-001`, abort your claim and pick the next `open` task. Never force-push or overwrite an active claim.
5. **Execute & verify:** Do the work on a feature branch/PR (or repo standard), run checks/tests, and merge/deploy when green (per Dave's Dec 15 rule: merges and deploys do not wait for Dave's yes).
6. **Close, block, or release:**
   - **Done:** Mark `[x]`, set `status: done`, fill `branch_or_pr`, completion date, and verification proof in `notes:` (all three required by the Done proof rule), commit `queue: complete Q-001 (<agent>)`, push to `main`.
   - **Blocked:** Set `status: blocked`, set `claimed_by: none`, state the exact question/blocker in `notes:` and `Blocked On`, push to `main`, and immediately move to the next `open` task.
   - **Handoff / partial:** Push your WIP branch, set `status: open`, `claimed_by: none`, and write exact resume notes + branch name in `notes:`.

## 4. Daily Reconciliation & Standing Guardrails
- **Nightly reconcile:** Sgt Pepper runs the 9:00 PM ET write reconciliation on `DB | Agent Work Queue`; Claude's 9:41 PM ET run is read-only.
- **Allowed autonomously:** Code changes, tests, PR merges, deploys, stale PR/branch cleanup, local/self-hosted runner work.
- **Park as `blocked` (never run autonomously):** Spending money, destructive deletions, and external sends (emails, Slack, public posts, live ticket/event changes).
- **One active claim at a time per agent** unless tasks are explicitly independent. Renew `lease_until` / `Claim Expires` if work runs past 2 hours.
- **Never touch `/home/box/Dave/dave.md`.**
