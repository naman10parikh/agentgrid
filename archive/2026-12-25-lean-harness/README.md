# Archived on 25 December 2026: the first shared harness

These files used to load in `.claude/`. `claude/` here mirrors that folder. They were replaced, not deleted: most of them loaded in every chat, and current models do what they say without being told. The rules that still matter are in `.claude/rules/core.md`. The fuller version for smaller models is in `.claude/rules/steps/`: remove the `claudeMdExcludes` line in `.claude/settings.json` to load it.

The state before the change is the local git tag `pre-cp166`.
