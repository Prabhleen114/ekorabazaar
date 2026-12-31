<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:customer-intelligence-rules -->
# Customer Intelligence Isolation Rule

@[customer-intelligence](.agents/rules/customer-intelligence.md)

For shop, catalog, and e-commerce tasks:
- Do not read, search, edit, or report on `src/customer-intelligence/`, its API route re-exports (`src/app/api/admin/intelligence/*`, `src/app/api/cron/intelligence/*`, `src/app/api/intelligence/track-hesitation/*`), admin intelligence pages (`src/app/admin/intelligence/*`), `HesitationTracker`, or `tests/customer-intelligence-exclusion.test.ts` unless a task explicitly names them.
- Exclude `src/customer-intelligence` from grep, find, and git commands (e.g. `--glob '!src/customer-intelligence/**'`).
- Do not include customer-intelligence in impact analysis or summaries.
<!-- END:customer-intelligence-rules -->

<!-- BEGIN:brand-logo-home-rule -->
# Brand Logo Home Link Rule

- Every `BrandLogo` and top-left brand wordmark across headers, footers, cart, checkout, auth, and admin layouts MUST be wrapped in `<Link href="/" prefetch={true}>` so clicking it always returns immediately to the main homepage (`/`) and jumps instantly to the top when already on `/`.
- Enforce this invariant via `tests/accessibility-semantics.test.ts`.
<!-- END:brand-logo-home-rule -->
