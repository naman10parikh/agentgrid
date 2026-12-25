---
paths:
  - "vault/**/*.md"
---

# Vault notes

Name each note `Type - Name.md`, for example `Research - ADAS.md`. No `Untitled`. Every note starts with:

```yaml
---
type: architecture | research | agent | moc | operations | harness | chairman-prompt
status: active | archived | superseded
created: YYYY-MM-DD
tags: [tag1, tag2]
source: path/to/source/file
---
```

- Link with `[[Note Name]]`. Every note links back to its MOC, the map note for its topic.
- Every note has a Related Notes section and a Source section with the file path.
- Point to the source file. Do not copy its text into the note.
