---
name: playwright-cli
description: Drives a test browser from the shell - open, click, fill, screenshot, read the console. Use when testing a web page or checking how it looks.
allowed-tools: Bash(playwright-cli:*)
---

# Browser testing with playwright-cli

Use this, not a browser MCP server. Test in WebKit or Playwright's own Chromium, never in the user's own Chrome, and close the browser when you finish. Never load cookies or a saved login from their accounts here.

## The usual run

```bash
playwright-cli -s=check open http://localhost:3000 --browser=webkit
playwright-cli -s=check snapshot                 # lists elements with refs such as e15
playwright-cli -s=check click e15
playwright-cli -s=check fill e5 "text"
playwright-cli -s=check console                  # look for errors
playwright-cli -s=check resize 390 844
playwright-cli -s=check screenshot --filename=phone.png
playwright-cli -s=check resize 1280 900
playwright-cli -s=check screenshot --filename=desktop.png
playwright-cli -s=check close
```

Refs come from the newest snapshot. Take a new one after the page changes. Open each screenshot and look at it. A screenshot nobody read proves nothing.

Look for: broken layout, sideways scroll, unreadable text, the wrong fonts or colours, buttons that do nothing, a missing loading or error state.

## More commands

Add `-s=<name>` to each one, as above.

```bash
playwright-cli goto <url>            # also: go-back, go-forward, reload
playwright-cli type "text"           # also: press Enter, keydown Shift, keyup Shift
playwright-cli hover e4              # also: dblclick e7, drag e2 e8, select e9 "value"
playwright-cli check e12             # also: uncheck e12, upload ./file.pdf
playwright-cli dialog-accept         # also: dialog-dismiss
playwright-cli mousewheel 0 100      # also: mousemove 150 300, mousedown, mouseup
playwright-cli eval "document.title" # also: eval "el => el.textContent" e5
playwright-cli run-code "async page => await page.context().grantPermissions(['geolocation'])"
playwright-cli tab-list              # also: tab-new <url>, tab-select 0, tab-close 2
playwright-cli network               # also: console warning
playwright-cli route "https://api.example.com/**" --body='{"mock": true}'   # also: route-list, unroute
playwright-cli tracing-start         # also: tracing-stop, video-start, video-stop video.webm
playwright-cli pdf --filename=page.pdf
playwright-cli list
```

Stored state is for a test account in our own apps only. Never commit a saved state file.

```bash
playwright-cli state-save auth.json  # also: state-load auth.json
playwright-cli cookie-list           # also: cookie-get, cookie-set, cookie-delete, cookie-clear
playwright-cli localstorage-list     # also: -get, -set, -delete, -clear; sessionstorage-* is the same
playwright-cli delete-data
```

`-s=<name>` keeps your browser apart from other chats' browsers. `close-all` and `kill-all` also stop theirs, so close your own by name.

`open` also takes `--persistent`, `--profile=/path` (never the user's Chrome profile), `--config=file.json` and `--browser=firefox`.

If the command is missing: `npm install -g @playwright/cli`. The older package named `playwright-cli` is retired. `playwright-cli --help` decides if a command here has changed.
