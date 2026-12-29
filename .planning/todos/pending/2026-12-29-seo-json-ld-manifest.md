---
created: 2026-12-29
title: Add JSON-LD and a web manifest
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 7)
files:
  - index.html
---

## Problem
The standing SEO rule asks for JSON-LD and PWA basics; the page has neither.

## Solution
Add JSON-LD that matches the visible copy (no release is live yet). Add a manifest and run `dawn-publish.mjs sync` so it is on the allowlist.

## Done when
The JSON-LD passes a validator; the manifest answers 200 live.
