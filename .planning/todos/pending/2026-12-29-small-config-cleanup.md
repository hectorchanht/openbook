---
created: 2026-12-29
title: Clean up small stale config
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 10, 11)
files:
  - dawn-publish.json
  - _routes.json
  - index.html
  - scripts/dawn-chrome.mjs
  - .github/workflows/dawn-chrome.yml
---

## Problem
`/dawn-chrome.json` is public, `footStudio` is unused, one comment names the wrong CI, and one workflow pins Node 20.

## Solution
List `dawn-chrome.json` under `private` and run `dawn-publish.mjs sync`. Remove `footStudio`, fix the comment, move to Node 24. The comment and workflow may come from a shared template; fix them there if so.

## Done when
`/dawn-chrome.json` answers 404 live; all checks pass.
