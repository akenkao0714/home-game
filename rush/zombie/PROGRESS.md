# 「殭屍來了！」工作進度

換人或額度用完後，從這裡接著做。先讀 [DESIGN.md](DESIGN.md)，再看 `git log` 和 `git status`。
分支：`feature/claude/20270101-zombie-rush`（從 `develop` 的 `ca85ee2` 開出）。

## 目前狀態（2027-01-02）

10 關都是「守住防線」玩法，規則、畫面、介面、音效都已接好，使用者正在試玩。**尚未合併 `develop`**，要使用者同意。

- 規則欄位與事件見 [API.md](API.md)。
- 使用者試玩後已改：提示大幅刪減、操作說明只留畫面外一列、R 圖示換成金色大槍、三種進化分散到第 3、6、8 關、第 1、2 關調簡單。
- 還沒做：封面 `rush/zombie.png` 仍是舊玩法畫面，等玩法定案再換。精緻版畫面等玩法確定好玩再做。
- 測試會佔 CPU：使用者在用電腦時，一次只跑一個並用低優先權。
- 沒有真人試玩；難度是用機器人估的，機器人反應比小朋友快，真人會覺得比較難。
- 手機觸控按鈕有做，但沒有在實機測過。

調難度：`node qa/zombie.cjs table`（加關卡數字只看那一關），主要改 `LEVELS` 的 `hp`、`v`、`size`、`bossHp`。已知的平衡重點：塔的傷害成長（`FORT_GROW`）和散射張角（`SPAN`）放大後，站著不動也會過關。

## 檔案分工

- `core.js`：純規則，不碰畫面，可在 Node 執行。事件放在 `s.events`，由畫面和音效取用。
- `view.js`：每一格依狀態重畫；方塊都用 InstancedMesh 一次送出，殭屍再多也不會卡。
- `three.js`：由 `three.entry.txt` 打包，不手改。three 0.170.0 與 esbuild 0.24.0，在暫存資料夾安裝後執行：
  `esbuild entry.js --bundle --minify --format=iife --global-name=THREE --legal-comments=none --charset=ascii`
