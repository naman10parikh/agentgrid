---
name: troubleshoot
description: A way out of a stuck error - saved lessons, official docs, web search, then a new approach. Use when the same error has come back twice.
---

# Troubleshoot

Work down the list. Stop when the cause is clear.

1. Write the exact error and the command that shows it. Make the failing case as small as you can.
2. Search `memory/LEARNINGS.md` and the brain or docs folder for the error text.
3. Read the official docs for the version in use. The version is in the lock file or `package.json`.
4. Search the web for the exact error with the library name. Firecrawl first. Prefer the project's own issue tracker.
5. Read how the same thing is done elsewhere in this code.
6. Try a different approach: another API, another library, or a simpler design.
7. Still blocked: record the command, the error, what you tried and what would unblock it. Then work on something that does not depend on it.

After the fix:

- If it could happen again, add one dated line to `memory/LEARNINGS.md` if it exists: what broke, the real cause, and how to prevent it. A small typo needs no write-up.
- If a test would catch it, add the test. If a hook would, propose the hook.
