# 墨緣書屋裝置同步

同步服務使用 Cloudflare Worker 和 D1。網站讀者從「隨身書架 → 裝置同步」建立書架，再在另一台裝置輸入配對碼。配對碼等同這份紀錄的存取憑證，僅應交給自己的裝置。

## 部署

1. 於專案根目錄執行 `npx wrangler d1 create margin-ink-reading`。將取得的資料庫 ID 填入 `sync/wrangler.toml` 的 `database_id`。
2. 檢查 `SYNC_ORIGINS` 是否包含正式網站 origin。GitHub Pages 的 origin 是 `https://margin-ink.github.io`，不含 `/novel`。
3. 執行 `npx wrangler d1 execute margin-ink-reading --remote --file sync/schema.sql --config sync/wrangler.toml`，接著執行 `npx wrangler deploy --config sync/wrangler.toml`。
4. 可先將 Worker 的 HTTPS 網址填入同步面板直接使用。若希望預填網址，在 GitHub Actions 的 repository variables 設定 `VITE_SYNC_ENDPOINT`，再重新建置 GitHub Pages。

## 同步規則

- 首次配對保留雲端已有的續讀位置，合併各裝置的已讀章節、書籤與收藏。
- 已配對的裝置回到前景或恢復連線時會嘗試同步。兩台裝置修改同一章的續讀位置時，後送達的變更會成為最新位置。
- 閱讀進度、書籤、佳句與段落書籤會同步。排版設定與離線下載由各裝置各自管理。
- 解除連線會讓這台裝置停止同步。原本的配對碼在其他裝置仍有效。

資料以 HTTPS 傳輸。D1 使用配對碼的雜湊作為索引。維運者可按實際需求設定流量限制與資料保留規則。
