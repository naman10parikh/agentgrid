---
name: recover
description: Shows recent changes and offers ways back after something went wrong. Use when the user types /recover.
disable-model-invocation: true
---

# Recover

Look first. Change nothing until the user picks.

1. Show recent commits with `git log --oneline -10`.
2. Show uncommitted changes with `git status`, `git diff --stat` and `git stash list`. Other chats may own some of them, so say which files you did not touch.
3. If the built-in `/rewind` could undo it, say so. Say what each choice would lose.
4. Ask user: "What went wrong? Options: (a) revert last commit, (b) stash changes, (c) ccundo to specific point, (d) just re-read context and continue"
5. Do only the option the user picks. If `ccundo` is not installed, say that `/rewind` does the job of (c).
6. Re-read CONTEXT.md if it exists, then carry on from the last good state.
