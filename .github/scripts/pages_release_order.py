"""Keep an older run from publishing over a newer release of avbydave.com.

Deploys wait in one queue, but a slow run can reach it after a newer run has
already published. This check runs inside that queue, just before the publish
step. The run is stale only when a newer commit on main really was published:
newer commits that failed their checks, or never ran them, do not hold it back.
"""

import json
import os
import subprocess
import time
import urllib.error
import urllib.request

DEPLOY_JOB = "deploy"
PUBLISH_STEP = "Deploy to GitHub Pages"
PAGE = 100


def git(*args):
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout


def newer_commits(sha, run=git):
    """Commits on main after sha. Raises when sha is not on main at all."""
    run("fetch", "--quiet", "origin", "main")
    run("merge-base", "--is-ancestor", sha, "FETCH_HEAD")
    return set(run("rev-list", sha + "..FETCH_HEAD").split())


def published(jobs):
    """True when any attempt of the run finished its publish step."""
    return any(step["name"] == PUBLISH_STEP and step["conclusion"] == "success"
               for job in jobs if job["name"] == DEPLOY_JOB
               for step in job.get("steps") or [])


def newer_release(newer, runs, jobs_for):
    """The newer run that already published, or None when this run may publish."""
    if not newer:
        return None
    for run in runs():
        if run["head_sha"] in newer and run["event"] != "pull_request" and published(jobs_for(run["id"])):
            return run
    return None


def get_json(url, token, opener=urllib.request.urlopen, pause=time.sleep):
    request = urllib.request.Request(url, headers={
        "Authorization": "Bearer " + token,
        "Accept": "application/vnd.github+json",
    })
    for attempt in range(3):
        try:
            with opener(request, timeout=10) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
            error.close()
        except (urllib.error.URLError, TimeoutError):
            if attempt == 2:
                raise
        pause(2 * (attempt + 1))


def pages(url, key, fetch):
    page = 1
    while True:
        batch = fetch(url + "&per_page=" + str(PAGE) + "&page=" + str(page))[key]
        yield from batch
        if len(batch) < PAGE:
            return
        page += 1


def main():
    sha, token = os.environ["GITHUB_SHA"], os.environ["GH_TOKEN"]
    actions = os.environ["GITHUB_API_URL"] + "/repos/" + os.environ["GITHUB_REPOSITORY"] + "/actions"

    def fetch(url):
        return get_json(url, token)

    newer = newer_release(
        newer_commits(sha),
        lambda: pages(actions + "/workflows/pages.yml/runs?branch=main", "workflow_runs", fetch),
        lambda run_id: list(pages(actions + "/runs/" + str(run_id) + "/jobs?filter=all", "jobs", fetch)))
    if newer:
        print("::notice title=Deploy skipped::" + sha[:12] + " is older than " + newer["head_sha"][:12]
              + ", which is already live.")
    else:
        print("No newer release is live; " + sha[:12] + " may publish.")
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
        output.write("current=" + ("false" if newer else "true") + "\n")


if __name__ == "__main__":
    main()
