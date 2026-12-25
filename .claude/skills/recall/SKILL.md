---
name: recall
description: Searches this repository's saved notes and lessons. Use when asked what we already know or decided, or before repeating past research.
---

# Recall

1. If `scripts/memory-search.sh` exists, run `bash scripts/memory-search.sh "two or three key words" --limit 5`. Its header says which folders it searches; they differ between repositories.
2. Search the places it leaves out: `memory/`, `brain/`, `docs/`, `vault/`, `CONTEXT.md` and `archive/`, whichever exist.
3. No result? Try one broader word and one other name for the same thing.
4. Open the best files and read the passage. Do not answer from the search snippet.

Answer with what we know, the file and line, and its date. If two notes disagree, the maintainer's newest words win; say that they disagree. If nothing is found, say so.

## When LEARNINGS.md is too long

Past about 500 lines, move entries older than 30 days to `memory/archive/learnings-YYYY-MM.md`. Keep every entry. Report the line counts before and after.
