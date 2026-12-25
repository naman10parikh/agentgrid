---
name: deps-audit
description: Read-only check of packages - known holes, outdated, unused, duplicate, licences. Use when asked to audit or clean up dependencies.
---

# Dependency audit

Use the package manager that matches the lock file. The commands below are for pnpm.

1. Known holes: `pnpm audit`.
2. Outdated: `pnpm outdated -r`.
3. Unused: search the source for each package in `package.json`. Check config files and scripts too before calling one unused.
4. Duplicates: packages installed at more than one version, from the lock file.
5. Licences: GPL or AGPL packages that clash with this repository's own licence.
6. Size: the largest packages, and a lighter choice where one is clear.

Report in this order: holes to fix now, licences to review, packages to update, packages to remove. Give the command output behind each claim.

Do NOT modify package.json or install anything. Audit only.
