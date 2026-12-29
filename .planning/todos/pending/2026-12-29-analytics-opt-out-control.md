---
created: 2026-12-29
title: Give visitors a working analytics opt-out
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 5)
files:
  - index.html
  - dawn-chrome.json
---

## Problem
The page claims an opt-out that does not exist, and the one on dawnstudio.app/privacy does not reach this subdomain.

## Solution
This affects every Dawn subdomain, so prefer a shared fix (in the chrome footer or the analytics module) over a local one.

## Done when
Opting out from this site stops events here, also after a reload.
