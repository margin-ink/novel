# 拾墨書屋｜AI 每日自動續寫與定時推送網路小說網站

以溫潤紙本藏書質感打造的靜態網路小說平台，內建 **世界觀記憶檔（Story Bible）＋ AI 每日續寫引擎＋日期排程解鎖＋RSS 訂閱源**。可在本機預覽，亦可零成本部署至 **GitHub Pages** 或 **Vercel**，於每天早上 `08:00`（台灣時間）自動生成並推送一篇連貫的新章節。

## 核心特色

- **溫潤紙本閱讀介面**：支援「日間宣紙／護眼古卷／深夜書房」三種紙色主題、字級（17–23px）、行距、明體／黑體與首行縮排調整，自動保存閱讀進度、已讀紀錄與書籤。
- **今日推送首頁與倒數計時**：首頁自動偵測當日最新章節呈現「今日推送」特輯與開篇試閱，並即時倒數距離明日 `08:00` 新章推送的時間。
- **防吃書的 AI 續寫記憶系統**：每次續寫時自動讀取 `content/novel.json`（世界觀、人物近況、進行中伏筆、歷次章節大事記）與最近兩章全文；寫完後同步更新角色近況與伏筆紀錄，讓長篇連載脈絡連貫。
- **日期排程防護**：未來日期的章節不會在建置時提前外洩內文，僅於目錄顯示待解鎖排程狀態，時間一到自動公開。
- **支援多款 AI 供應商**：原生支援 **Google Gemini API** 與 **OpenAI 相容 API**（OpenAI、DeepSeek、OpenRouter、本機 Ollama 等），並附 `--mock` 離線測試模式。

## 快速開始（本機預覽）

```bash
npm install
npm run dev
```

啟動後瀏覽器開啟終端機顯示的本機網址（預設 `http://localhost:5173`）即可閱讀《白露書店的第七盞燈》前五章。

## 設定 AI 每日自動續寫

1. 複製 `.env.example` 為 `.env`：
   ```bash
   cp .env.example .env
   ```
2. 填入您的 API 金鑰（以 Google Gemini 為例）：
   ```env
   AI_PROVIDER=gemini
   GEMINI_API_KEY=您的_GEMINI_API_KEY
   AI_MODEL=gemini-2.5-flash
   ```
   若改用 OpenAI / DeepSeek / OpenRouter，只需設定 `AI_PROVIDER=openai`、`OPENAI_API_KEY` 與 `OPENAI_BASE_URL`。

3. 手動執行一次每日推送（若今日已有章節，會自動防重複；可加 `--force` 或指定 `--date`）：
   ```bash
   # 依今日日期生成新章並重新編譯網站資料
   npm run generate:daily

   # 指定日期預先生成明日章節
   npm run generate:daily -- --date 2027-01-02

   # 臨時給 AI 本章劇情提示方向
   npm run generate:daily -- --force --prompt "讓老站長揭開舊車票夾層裡的秘密"

   # 免 API 金鑰，離線演練整套新增章節與更新記憶流程
   npm run generate:demo
   ```

## 自訂您自己的小說題材

只要編輯 `content/novel.json`（修改書名、簡介、世界觀、人物、文風規則與大綱）並替換 `content/chapters/` 裡的起始章節，就能立刻變成屬於您的每日連載小說站。

## 免費部署與每日 08:00 全自動推送

### 方式一：GitHub Pages（最省心，免額外平台）
1. 將本專案推送到您的 GitHub Repository（`main` 分支）。
2. 前往 Repository 的 **Settings → Pages**，將 Source 設為 **GitHub Actions**。
3. 前往 **Settings → Secrets and variables → Actions**：
   - 在 **Secrets** 新增 `GEMINI_API_KEY`（或 `OPENAI_API_KEY`）。
   - 若使用 OpenAI 相容服務，可在 **Variables** 設定 `AI_PROVIDER=openai`、`AI_MODEL`、`OPENAI_BASE_URL`。
4. 內建的 `.github/workflows/daily-publish.yml` 將於 **每日台灣時間 08:00** 自動生成新章、Commit 回 Repo 並部署更新網頁；您也能隨時至 **Actions** 頁手動點選 **Run workflow** 立即加更一章！

### 方式二：Vercel（搭配 GitHub Actions 自動推播）
1. 將 GitHub Repository 匯入 [Vercel](https://vercel.com/)（專案已含 `vercel.json`，自動執行 `npm run build` 並發布 `dist`）。
2. 同樣於 GitHub Secrets 設定金鑰，每日 08:00 GitHub Actions 生成新章並 Push 至 `main` 後，Vercel 即會於數十秒內自動建置上線。
