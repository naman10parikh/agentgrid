---
name: handoff
description: Saves the session to .claude/handoff.md so the next one can carry on. Use when ending with work left, switching task, low on context, or after the chat was shortened.
---

# Handoff

Write `.claude/handoff.md`, at most one page. If the old one still holds open work, carry that over first, then replace the text. A new session must be able to start from this file alone.

1. **Goal.** What was asked for, in the asker's words where they matter.
2. **State.** Each item: done with its proof, in progress, or blocked and on whom.
3. **Broken now.** The exact error, the likely cause and the command that shows it.
4. **Decisions.** What was chosen and why, and any correction that was given.
5. **Files changed.** Full paths, one line each. Say what is not committed.
6. **Next step.** The exact command or edit to start with, then the two after it.

If agents are still running, add what each one is doing and where its output goes.

Before writing, run the build and tests and record the true result, even if it is red. Update `CONTEXT.md` if the repository has one. Report anything that waits on the maintainer, and do not leave it only here.

Never put a secret, or the text of one, in this file.

## After the chat was shortened

Read `.claude/handoff.md`, check it against `git status` and `git log --oneline -5`, and carry on. If `~/.claude/CLAUDE.md` sets a limit on how often a chat may be shortened, follow it.

If a fresh session is needed and this repository has a script that starts one, check that it opens this repository, then use it. If not, give one line to paste. Never just say "please start a new chat."
