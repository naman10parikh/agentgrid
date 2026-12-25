---
name: ship-verify
description: Ships a change and proves it is live. Use when pushing, deploying, publishing a package, or before saying something is live.
---

# Ship and verify

How this repository ships is in its CLAUDE.md. If it says another repository owns deploys, stop at the push and name the owner.

1. Build and test pass here. For a package, read the file list of `npm pack --dry-run` too.
2. Ship the way CLAUDE.md says. In many repositories a push to main is a deploy. Let tools read their token from the environment. Never type a token into a command.
3. Find the run with `gh run list --limit 3` and follow it to its end with `gh run watch <id>`. No hook does this for you.
4. If the run is red, fix it before any new work.
5. Check the real thing. A localhost screenshot is not proof.
   - A site: open the live address, go through the main flow, take a screenshot and read it. Check a phone width and the console. If people sign in, use a test account on the live address.
   - An API: call its health address and one real route.
   - A package: install the published version in an empty folder and run it.
6. Report the live address or version, what you saw, and what you did not check.

Do not wait for approval to go on with other work. Only the maintainer may call a version stable.
