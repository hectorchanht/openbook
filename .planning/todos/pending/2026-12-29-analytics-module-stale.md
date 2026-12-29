---
created: 2026-12-29
title: Update the inlined Dawn Analytics module to the shared version
severity: high
source: .planning/audits/drift-2026-12-29.md (finding 1, 4)
files:
  - index.html
  - tests/page.test.mjs
---

## Problem
`index.html` carries v1.1.0; the source is v1.5.0. The live site lacks the privacy guardrails and drops `session_end`.

## Solution
In a clone of `hectorchanht/dawn-analytics`, run `node scripts/check-inline.mjs --write <openbook>/index.html`. In `tests/page.test.mjs`, expect `duration_s` and remove the `todo`.

## Done when
`check-inline.mjs` exits 0 on the file and the live URL; `node --test` shows 25 pass, 0 todo.
