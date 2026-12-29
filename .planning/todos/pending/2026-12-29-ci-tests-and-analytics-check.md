---
created: 2026-12-29
title: Run node --test and the analytics copy check in CI
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 2, 3)
files:
  - .github/workflows/
---

## Problem
No workflow runs the tests or compares the analytics copy with its source.

## Solution
Add a workflow on push and pull request that runs `node --test` and `check-inline.mjs`. Do the module update first, or the check starts red.

## Done when
A push with a broken test or an edited module fails CI.
