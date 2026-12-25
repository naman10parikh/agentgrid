---
name: ci-failure
description: Finds why a GitHub Actions run failed and names the fix. Use when CI is red or a run ID is given.
---

# CI failure

1. Pick the run. Use the ID that was given, or the newest failure: `gh run list --status=failure --limit=5`.
2. Read the failed steps: `gh run view <run_id> --log-failed`.
3. Find the first error. Later ones often follow from it.
4. Search `memory/LEARNINGS.md` for the error, if the file exists.
5. Name the kind of cause:
   - Code: give the file and line.
   - Missing setting: compare the names in `.env.example` with `gh secret list`. Compare names only. Never print a value.
   - Package: check the lock file against `package.json`.
   - Flaky test: show that the same commit passes and fails. If you cannot, treat it as a real failure. A rerun is not a fix.
6. If the task is to get CI green, make the fix and watch the new run to its end. Do not turn off or loosen a check to make it pass.

Report: the workflow and run ID, the failed step, the key error line, the cause, the fix, and whether the new run is green.
