---
paths:
  - "docs/**/*.md"
  - "brain/**/*.md"
  - "CONTEXT.md"
  - "CLAUDE.md"
---

# Notes and docs

- Never remove existing content from vision docs — only enhance, clarify, restructure
- Write in clear, non-technical language where possible (the user's test: "can a non-technical person understand the TLDR?")
- Use concrete examples, not abstractions
- Every claim should be backed by evidence (research, benchmarks, precedent)
- Search for a file on the topic before making one. Name every file. No `Untitled`.
- CLAUDE.md stays under 200 lines. Move detail to a rule with `paths:` or a skill. A rule without `paths:` loads in every chat.
- CONTEXT.md holds the current state, with a dated entry for each change.
