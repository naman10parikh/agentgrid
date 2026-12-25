---
name: llm-council-critique
description: A blunt check of finished work against what was asked, from six views. Use when the user repeats a request, says the result misses the point, or asks for the council.
---

# Council critique

First count. List every separate thing that was asked for, in the asker's words. Mark each one done with proof, partly done, or missed. Words like "every" and "all" are literal: 30 of 117 is a miss.

Then look from six views. Give each one its strongest finding with the file or line. If a view finds nothing, write "nothing found". Do not make up a fault.

1. **Architect.** Does it work as a system, or is it only words?
2. **Harness engineer.** Do we use it ourselves? Which test proves the claim?
3. **Explorer.** Is anything here new, or only old material joined together?
4. **Auditor.** What do the counts say?
5. **Skeptic.** Is this the same attempt as last time in better words?
6. **The asker.** Which of their literal words were skipped or softened?

Then:

- Fix what was asked for and missed. Do not only list it.
- If this is a second or third attempt, change the approach, not the wording.
- Keep ideas nobody asked for in a short separate list.
- Say what is still not done, and why. A partial result with the real reason beats an optimistic pass.

Skip this for small fixes and for work that has been closed ("ship it", "good enough", "stop here").
