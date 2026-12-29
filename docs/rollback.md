# Roll the site back

Use this when avbydave.com is broken after a release.

1. **Find what is live.** Open [source.json](https://avbydave.com/source.json) and note `sourceCommit`.
2. **Find the bad commit.** `git log --oneline <last good commit>..<sourceCommit>` lists what went out since.
3. **Revert it on `main`.** `git pull --ff-only origin main`, then `git revert <bad commit>`. For a merge commit, use `git revert -m 1 <merge commit>`.
4. **Bump the offline version.** If the bad commit changed a page the offline cache holds, change `version` in `js/sbd-registry.js` to a new value and run `node scripts/sync_av_workspace.js`. Without this, a device that already cached the bad page can keep it. Never reuse an earlier version value.
5. **Rebuild if needed.** If console source changed, run `npm run build:av-suite` and commit `av/`. Rebuild a conflicted bundle; do not merge it by hand.
6. **Check and push.** `npm run verify`, `npm run build`, then push `main`. The full checks run before the deploy, about 10 to 25 minutes.
7. **Confirm.** `source.json` shows the revert commit, and the broken page works in a private window.

## What does not work

- Re-running an old deploy. A run that a newer commit has overtaken skips publishing and still shows green ([CI checks](ci-checks.md)).
- Force pushing `main`. Other agents work on it.

## Saved shows

A rollback changes pages, not what people saved in their browsers. Before reverting a change to a saved format, check that the older code can still open files written by the newer code. If it cannot, fix forward instead.
