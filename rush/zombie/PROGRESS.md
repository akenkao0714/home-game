# 「殭屍來了！」工作進度

換人或額度用完後，從這裡接著做。先讀 [DESIGN.md](DESIGN.md)，再看 `git log` 和 `git status`。
分支：`feature/claude/20270101-zombie-rush`（從 `develop` 的 `ca85ee2` 開出）。

## 步驟

- [x] 設計定案、three.js 打包成 `three.js`
- [x] `core.js` 規則與 10 關，機器人測試 `qa/zombie.cjs`
- [x] `view.js` 3D 畫面
- [x] `audio.js` 音效與音樂
- [x] `game.js` 輸入、介面、設定、存檔；接進首頁（`index.html`、`arcade.js`、`style.css`）
- [x] 首頁封面 `rush/zombie.png`
- [x] 真實瀏覽器測試與截圖檢查
- [x] 打包、全部測試、README、change_log、日報、push

## 目前狀態（2027-01-01）

第一版完成，全部自動測試通過，等使用者試玩。**尚未合併 `develop`**，要使用者同意。

使用者第一次試玩後（同日）：改成只往前方射擊加 5 度修正、殭屍更快更多，已完成。

還沒確認或可以再做：
- **等使用者決定**：開場先放防禦塔再開始關卡。使用者問過看法，AI 已提出建議，還沒說要做。
- 沒有真人試玩；難度、手感、音量是用機器人和程式估的。機器人反應比小朋友快，真人會覺得比較難。
- 調難度：改 `core.js` 的 `LEVELS`（`n` 數量、`hp` 血量倍數），再跑 `node qa/zombie.cjs table`。
- 手機觸控按鈕有做，但沒有在實機測過。
- 寶箱殭屍、連擊挑戰、護送補給車：使用者看過想法，第一版不做，試玩後再決定。

## 檔案分工

- `core.js`：純規則，不碰畫面，可在 Node 執行。事件放在 `s.events`，由畫面和音效取用。
- `view.js`：每一格依狀態重畫；方塊都用 InstancedMesh 一次送出，殭屍再多也不會卡。
- `three.js`：由 `three.entry.txt` 打包，不手改。three 0.170.0 與 esbuild 0.24.0，在暫存資料夾安裝後執行：
  `esbuild entry.js --bundle --minify --format=iife --global-name=THREE --legal-comments=none --charset=ascii`

## 紀錄

- 2027-01-01：示意圖原型在聊天暫存區，不在版本庫。
