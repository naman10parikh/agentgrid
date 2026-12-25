---
paths:
  - "**/*.tsx"
  - "**/*.jsx"
---

# React

- The only React code here is the Electron app in `app/`, built with electron-vite. It has no server components and no App Router. The version is in `app/package.json`.
- State: React hooks such as `useState`, as in `app/src/renderer/src/App.tsx`. No Redux. Zustand is not installed.
- Styling: Tailwind utilities. No inline styles, no CSS modules.
- Reuse the components in `app/src/renderer/src/components/` before you make a new one.
- Dark mode uses `dark:` variants. Test light and dark if the product has both.
- Fonts load through `next/font` in Next.js. Which fonts and colours: see `design.md` in this folder.
