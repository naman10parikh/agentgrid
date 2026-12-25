---
paths:
  - "**/*.ts"
  - "**/*.tsx"
---

# TypeScript

- Strict types: no `any`, no `as unknown`, no non-null assertion unless a check above it proves it safe.
- Prefer `interface` over `type` for object shapes
- Validate input where it enters. Use Zod if `package.json` already has it. Do not add a package only for this.
- Error handling: use Result<T, E> pattern, never try-catch-swallow. Every catch block must `console.warn("[module] context:", err.message)` or comment `// Intentionally silent: [reason]`.
- Handle every promise rejection. No fire-and-forget calls.
- Keep new files under 400 lines, or under a lower limit in CONTRIBUTING.md. Do not split a longer file as part of a bug fix.
- `const` over `let`. No `var`.
- Named exports, except where the framework needs a default export (Next.js pages and layouts, config files).
- NEVER use `new Map()` for cross-request state in Vercel API routes (`app/api/`). Each request may hit a cold Lambda with empty state. Use external stores (Supabase, Upstash) or pass IDs from client.
- Versions come from `package.json`, not from memory.
