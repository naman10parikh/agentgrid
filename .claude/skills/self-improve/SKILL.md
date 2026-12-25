---
name: self-improve
description: Turns a repeated mistake or correction into one small rule, skill, test or hook change. Use when asked to learn from past sessions or to write a skill.
---

# Self-improve

The aim is fewer mistakes with less text. Too many rules can make a stronger model worse.

1. Find the pattern. One explicit correction from the maintainer is enough. Otherwise look for the same mistake at least twice, in `memory/LEARNINGS.md`, the prompts and recent commits.
2. Pick the smallest fix, in this order:
   - A test or a hook, if a machine can check it. A hook change is proposed, not switched on by itself.
   - An existing rule or skill, edited in place.
   - A rule with `paths:`, if it matters only for some files.
   - A new skill, if it is a job with several steps that comes back often and that we get wrong without it.
   - This repository's CLAUDE.md, if every task here needs it.
   - `core.md`, only if every chat in every repository needs it. It is the same file everywhere.
3. For each line you add, look for one to archive, outside `.claude/`. Never cut a limit on data, money, privacy, accounts or trust to save space.
4. Prove it. Run one real past task with the change and without it. Keep the change only if the result is better. Say what you ran.
5. His own correction goes in the same day. A change that was your idea goes on a branch, and a person merges it.

## Writing a rule or a skill

- Rules read one field, `paths:`. Any other field is ignored without an error. A rule without it loads in every chat.
- Skill descriptions say what it does, then "Use when ...", in under 200 characters. Do not reuse the name of a built-in command.
- Agents use `tools:`. Without it an agent gets every tool.
- Name only files that exist here. Leave out prices, versions, model names and counts.
- A skill that records a house choice lasts. A skill that teaches the model an ability may stop being needed, so test it again after a model change.
- Give a smaller model numbered steps in `.claude/rules/steps/`. They add detail to `core.md` and never contradict it.
