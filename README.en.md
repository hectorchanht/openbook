# OpenBook

**[繁體中文](README.md) | [English](README.en.md)**

Dawn Studio founding project: a book taken apart into evidence cards, a story, a short game and reminders that lead readers back to the original.

Live: https://openbook.dawnstudio.app/

Status: book № 1 is live, [The Secret](https://openbook.dawnstudio.app/the-secret) (2026-12-31). Next: its English audio edition, then book № 2, Jung's Red Book.

## The links to OpenMetaphysics

`/the-secret#halls` sends the reader to three hall lessons, and each of those lessons links back to its card. OpenMetaphysics owns the titles and questions: `halls.js` reads them live from https://openmetaphysics.dawnstudio.app/lessons.json . This repo keeps only the lesson ids, plain links and our own line on why each one fits, so the section still works when that file is down. `.github/workflows/halls-contract.yml` reads the real file every day and goes red when a lesson is gone, moved or unreadable. To add a lesson, add an `<li data-lesson="...">` to the page.
