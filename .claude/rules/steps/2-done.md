# Steps: before you say done

Find the exact commands in CLAUDE.md or `package.json`. The names below are the usual ones. Use the repository's own where they differ.

1. Build: `pnpm build`. It must end with no errors.
2. Test: `pnpm test`. All must pass. Read how many ran. Zero tests is not a pass. If a test fails, fix the cause. Do not skip, delete or weaken the test.
3. Use it as its user would:
   - A command line tool: run the main command and read the output.
   - A web page: open it, click through the change, take a screenshot and read the screenshot. Check the console for errors. Check it at 390px wide.
   - An MCP server: call one of its tools and read the answer.
   - A package: `npm pack --dry-run`, and read the file list.
   - A document: open it, read it from the top and try its links.
4. Try one unusual input, such as an empty value or a very long one.
5. Go back to your list from the start. Mark each item done or not done, with the proof next to it.
6. Read `git diff`. Every changed line must belong to the request. Undo only your own stray changes.
7. A bug you find in this work blocks shipping. Fix it, then repeat from step 1.
8. If you pushed: run `gh run list --limit 3` and wait for the run to end. If it is red, fix it before new work.
9. If a step cannot run here, say which one and why. Do not write that it passed.

A good result line: "Export works: I clicked it on the local page and got a file with the date in its name. Not tested on a phone."

A bad result line: "Export should now work."
