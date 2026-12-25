---
name: start
description: Picks up where the last session stopped and does the next step. Use when the user types /start.
disable-model-invocation: true
---

# Start

1. Read `.claude/handoff.md` and `CONTEXT.md`, whichever exist.
2. Run `git status`, `git log --oneline -5` and `git stash list`.
3. Read the maintainer's answers for this repository, if their own CLAUDE.md names a review list. Act on each one, then mark it done there.
4. Say in a few lines: where things stand, what is not committed, what waits on the maintainer, the next step. Then do the next step.

If a new request came with it, that comes first. Take out every item, and note what the older work still needs so that nothing is left half done.

Open other files only when the task needs them.
