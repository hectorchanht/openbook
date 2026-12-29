---
created: 2026-12-29
title: Add CLAUDE.md and .gitignore
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 8, 9)
files:
  - CLAUDE.md
  - .gitignore
---

## Problem
Repo rules are spread over file headers, and `.claude/` worktrees show as untracked.

## Solution
Write a short CLAUDE.md: the shared blocks and how to sync each, plus the check commands. Ignore `.claude/worktrees/`.

## Done when
`git status` is clean with a worktree present.
