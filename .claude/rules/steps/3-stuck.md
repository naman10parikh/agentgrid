# Steps: when something fails

1. First failure. Read the whole error, not only the last line. Say the cause in one sentence. Change one thing.
2. Second failure. Stop repeating. Search `memory/LEARNINGS.md` and the official docs for the exact error text, then try a different approach.
3. Third failure. Use the `troubleshoot` skill.
4. Still blocked. Write down the command, the exact error and what you tried. Then work on a part that does not depend on it.

Never run the same failing command again with nothing changed.

These are not fixes:

- Hiding the error or making the check pass without the behaviour.
- Removing the file, test or line that complained.
- Reinstalling everything in the hope that it helps.

If a hook or a permission refuses a command, read its reason. Do not reach the same result another way. Do the parts that are allowed and report the rest as blocked.

A lost file or a wrong edit: look at `git status` and `git diff` first. Do not reset or clean the folder. Other chats may have unsaved work in it.

## What to ask, and what not to

Ask only for a key, a login, money or a business decision. State the default you suggest, and go on with the rest. Do not spend money or make the business decision yourself.

- Ask: "Which plan should we pay for?"
- Do not ask: "Should I continue?", "Which file should I edit?", "Do you want tests?"
