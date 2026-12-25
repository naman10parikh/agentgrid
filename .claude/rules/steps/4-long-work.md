# Steps: long work

1. Keep `.claude/handoff.md` current as you go: the goal, each item and its state, decisions, files changed, the next step.
2. Update it after each finished item, not only at the end.
3. After the chat is shortened, read that file and run `git status` before you do anything else. Trust the files over your memory of the chat.
4. Finish one item, with its check, before you count it. Work on items side by side only when they touch different files.
5. Before you report, compare the handoff file with the request. Anything missing is still to do. Then use the `status-update` skill.

## Where a new note goes

- A mistake that could happen again: one dated line in `memory/LEARNINGS.md`, if the repository has it. Say what broke, the cause, and how to avoid it.
- The current state: CONTEXT.md, if the repository has it.
- A rule from the maintainer: the file that already covers the topic.
- Something that waits on the maintainer: the review list their own CLAUDE.md names, or the end of your report.

If none of these files exists, put the note in your report. Do not make a new folder for it.
