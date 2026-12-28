import io
from pathlib import Path
import re
import subprocess
import unittest
from unittest import mock
import urllib.error

import pages_release_order as order


def run(sha, run_id, event="push"):
    return {"head_sha": sha, "id": run_id, "event": event}


def deploy_job(conclusion, name="deploy"):
    return {"name": name, "steps": [{"name": "Deploy to GitHub Pages", "conclusion": conclusion}]}


class ReleaseOrder(unittest.TestCase):
    def decide(self, newer, runs, jobs):
        return order.newer_release(newer, lambda: runs, jobs.__getitem__)

    def test_newest_commit_publishes_without_asking_github(self):
        runs = mock.Mock()
        self.assertIsNone(order.newer_release(set(), runs, None))
        runs.assert_not_called()

    def test_older_run_that_finishes_late_does_not_publish(self):
        newer = run("new", 2)
        self.assertEqual(self.decide({"new"}, [newer, run("old", 1)], {2: [deploy_job("success")]}), newer)

    def test_newer_commit_that_never_went_live_does_not_hold_back_this_one(self):
        # Failed checks skip the deploy job; a [skip ci] commit has no run at all.
        for jobs in ([{"name": "deploy", "steps": []}], [{"name": "deploy", "steps": None}], [deploy_job("failure")],
                     [deploy_job("skipped")], [deploy_job(None)], [deploy_job("success", "contract")]):
            with self.subTest(jobs=jobs):
                self.assertIsNone(self.decide({"new", "skip-ci"}, [run("new", 2)], {2: jobs}))

    def test_earlier_attempt_that_published_counts(self):
        jobs = {2: [deploy_job("failure"), deploy_job("success")]}
        self.assertEqual(self.decide({"new"}, [run("new", 2)], jobs)["id"], 2)

    def test_older_releases_reruns_of_this_commit_and_pull_requests_are_ignored(self):
        runs = [run("this", 3), run("old", 1), run("new", 4, "pull_request")]
        self.assertIsNone(self.decide({"new"}, runs, {}))

    def test_commit_missing_from_main_fails(self):
        def git(*args):
            if args[0] == "merge-base":
                raise subprocess.CalledProcessError(1, "git")
            return ""
        with self.assertRaises(subprocess.CalledProcessError):
            order.newer_commits("gone", git)

    def test_newer_commits_come_from_current_main(self):
        git = mock.Mock(side_effect=["", "", "b\nc\n"])
        self.assertEqual(order.newer_commits("a", git), {"b", "c"})
        self.assertEqual(git.call_args_list[0], mock.call("fetch", "--quiet", "origin", "main"))
        self.assertEqual(git.call_args_list[2], mock.call("rev-list", "a..FETCH_HEAD"))

    def test_every_page_of_runs_is_read(self):
        fetch = mock.Mock(side_effect=[{"runs": [1] * 100}, {"runs": [2]}])
        self.assertEqual(len(list(order.pages("u?x=1", "runs", fetch))), 101)
        self.assertTrue(fetch.call_args_list[1].args[0].endswith("page=2"))

    def test_github_outage_is_retried_then_fails_instead_of_publishing(self):
        opener = mock.Mock(side_effect=urllib.error.URLError("down"))
        with self.assertRaises(urllib.error.URLError):
            order.get_json("https://api.github.com/x", "fixture", opener, lambda _: None)
        self.assertEqual(opener.call_count, 3)
        opener = mock.Mock(side_effect=[urllib.error.URLError("down"), io.StringIO('{"ok": 1}')])
        self.assertEqual(order.get_json("https://api.github.com/x", "fixture", opener, lambda _: None), {"ok": 1})


class WorkflowQueue(unittest.TestCase):
    def setUp(self):
        self.source = (Path(__file__).parents[1] / "workflows/pages.yml").read_text()
        self.checks, self.deploy = self.source.split("\n  deploy:\n", 1)

    def test_checks_share_no_queue_with_deploys(self):
        # A workflow-level or check-job group lets a pull request cancel a waiting deploy.
        self.assertIsNone(re.search(r"^\s*concurrency:", self.checks, re.M))

    def test_deploys_wait_in_order_and_are_not_cancelled(self):
        self.assertIn("    concurrency:\n      group: pages-deploy\n      cancel-in-progress: false\n      queue: max\n", self.deploy)
        self.assertEqual(len(re.findall(r"^\s*concurrency:", self.source, re.M)), 1)

    def test_publish_step_needs_the_release_order_check(self):
        check, publish = self.deploy.split("      - name: Deploy to GitHub Pages\n", 1)
        self.assertIn("        id: order\n", check)
        self.assertIn("run: python3 .github/scripts/pages_release_order.py", check)
        self.assertIn("if: steps.stage.outputs.ready == 'true' && steps.order.outputs.current == 'true'\n", publish)
        self.assertEqual(self.source.count("uses: actions/deploy-pages@"), 1)

    def test_names_the_guard_looks_for_exist(self):
        self.assertIn("\n  " + order.DEPLOY_JOB + ":\n", self.source)
        self.assertIn("- name: " + order.PUBLISH_STEP + "\n", self.deploy)
        self.assertNotIn("\n    name:", self.deploy.split("    steps:\n", 1)[0].split("    environment:\n")[0])


if __name__ == "__main__":
    unittest.main()
