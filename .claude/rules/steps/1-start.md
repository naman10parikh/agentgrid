# Steps: before you edit

These steps add detail to `core.md`. If they seem to differ, `core.md` wins.

1. Read the request twice. Write a numbered list with one line for each separate thing it asks for. A long voice note can hold many.
2. For each one, write how you will know it is done. Use something you can run or see.
3. Read CLAUDE.md for the commands. Read the files you will change, whole. Then read the files that call them.
4. Search for an existing function, file or note before you make a new one.
5. Search the saved notes for the topic: `memory/LEARNINGS.md` if it exists, or the `recall` skill.
6. If the change is more than about 50 lines, write a plan of at most six lines. Name one thing that could go wrong and how you will notice.
7. Two readings are possible? Pick the likelier one, say which you picked, and go on.

Example. Request: "The export button is broken, and also fix every dead link in the docs."

- Item 1: the button works. Check: click it and a file downloads.
- Item 2: every dead link in `docs/`. Check: list all the links, open each one, and report how many you checked and how many you fixed. Five of twelve is not done.
- Not asked: restyling the button. Leave it. Mention it at the end if it matters.

## Which tool for which job

- A stuck error: the `troubleshoot` skill.
- A web page to test: the `playwright-cli` skill.
- A push, deploy or package release: the `ship-verify` skill.
- A red GitHub Actions run: the `ci-failure` skill.
- A hard choice that is costly to undo: the `deep-think` skill.
- Work that ends unfinished: the `handoff` skill.
- Several reads or searches that do not depend on each other: send them in one message.
- A step that needs the result of another step: wait for that result first.
- A sub-agent: only for a large, separate piece of work. Give it the full task, the files and the limits, because it cannot see this chat. Check what it returns.
