# OpenBook

**[繁體中文](README.md) | [English](README.en.md)**

Dawn Studio 創始項目：將一本書拆成證據卡、故事、小遊戲同提醒，引讀者返去原書。

網站：https://openbook.dawnstudio.app/

狀態：第 1 本已上線，[《秘密》The Secret](https://openbook.dawnstudio.app/the-secret)（2026-12-31）。下一步：英文聲音版，然後第 2 本 Jung《紅書》。

## 通往 OpenMetaphysics 的連結

`/the-secret#halls` 引讀者到三課殿堂短課，每課亦有連結返回所屬證據卡。標題及問題由 OpenMetaphysics 擁有：`halls.js` 即時讀取 https://openmetaphysics.dawnstudio.app/lessons.json 。此 repo 只存 lesson id、普通連結及我們自己寫的一句緣由，故該檔失效時，此段仍可使用。`.github/workflows/halls-contract.yml` 每日讀取真檔，若有課堂消失、搬遷或無法讀取即變紅。加入新課：在頁面加一個 `<li data-lesson="...">`。
