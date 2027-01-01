# 墨緣書屋｜多書 AI 每日自動續寫與定時推送網路小說館

以溫潤紙本藏書質感打造的**多書連載網路小說平台**，支援同時連載多部不同題材的小說，每部作品皆具備獨立世界觀記憶檔（Story Bible）、獨立章節目錄、自訂更新星期與專屬 RSS 訂閱源。

目前館藏採**年度三書・雙槽無縫接檔計畫**，每日 `08:00`（台灣時間）穩定雙更：
1. **《中平六年：不投曹袁，我於太行自立》**（`hanmo-bianju`，全年長篇 **360 章／6 卷**）—— 漢末三國考據微架空・獨立自立權謀史劇
2. **《白露書店：點亮第七盞燈的未寄之信》**（`seventh-lamp-of-bailu`，上半年中篇 **180 章／6 卷**）—— 山城書肆・溫潤奇幻・日常懸疑
3. **《聖劍鏽死：討伐的魔王竟是我家青梅》**（`altar-hero`，下半年接檔 **180 章／6 卷**，`2027-06-26` 自動啟刊）—— 純原住民異世界反套路勇者・魔王青梅荒誕熱血喜劇

> **全館書名版式規範**：統一採「**4 字主名＋全形冒號（：）＋11 字副鉤子（總長 16 字）**」，確保直排雙行書封題籤與書架排版維持一致的裝幀比例。

## 核心特色

- **多書書架與今日雙更首頁**：首頁並排呈現當日所有推送新章與直排書封書架；每本書的閱讀進度、已讀紀錄與書籤各自獨立儲存。
- **溫潤紙本閱讀介面**：支援「日間宣紙／護眼古卷／深夜書房」三種紙色主題、字級（17–23px）、行距、明體／黑體與首行縮排調整。
- **獨立記憶防吃書機制**：每本書置於 `content/books/<bookId>/`，各自維護 `novel.json`（世界觀、角色近況、伏筆與大事記）與 `chapters/*.md`，AI 續寫時完全隔離上下文。
- **彈性每書排程**：可在各書 `novel.json` 的 `schedule.daysOfWeek` 自訂更新星期（`0=週日 … 6=週六`，預設每日雙更），亦可設 `enabled: false` 保留已完結作品於書架而不繼續生成。
- **全館與分書 RSS**：自動產生全館總源 `public/rss.xml` 與各書獨立訂閱源（`public/rss-<bookId>.xml`）。

## 內容目錄結構

```text
content/
├── site.json                                # 全站基本設定
└── books/
    ├── seventh-lamp-of-bailu/               # 第一本：《白露書店的第七盞燈》
    │   ├── novel.json
    │   └── chapters/*.md
    └── hanmo-bianju/                        # 第二本：《漢末未定青史錄》
        ├── novel.json
        └── chapters/*.md
```

## 長篇防吃書與自動化品管機制

完整研究與預防設計見 [docs/SERIALIZATION_RISK_PREVENTION_REPORT.md](./docs/SERIALIZATION_RISK_PREVENTION_REPORT.md)，系統設定檔位於 `content/editorial-guardrails.json`：
- **SCORE 硬事實帳本（`worldState`）＋ 新角色自動入檔**：每章自動追蹤紀年、地點、兵力糧草與關鍵物品，防長篇吃書。
- **雙層劇情起伏節奏引擎**：結合各卷 `beats` 起伏節點與前兩章張力值（1–5），杜絕連續流水帳或疲乏硬炸。
- **DOC 細綱自動續編＋卷級壓縮**：細綱低於 2 章自動預排未來 5 章起伏；每完一卷壓縮卷級總結。
- **EQ-Bench 去 AI 味與分書紅線自動稽核**：落盤前掃描字數、高頻套語、說教結尾、三國演義禁詞與穿越詞，違規自動觸發單輪精準修訂；本機亦可隨時執行 `npm run audit:chapters` 稽核全館既有章節。
- **提前 7 日存稿緩衝**：每日 `08:00` 排程自動補齊未來 7 日存稿（日期未到嚴格鎖定絕不外洩），兼顧零斷更與審稿餘裕。

## 本機預覽與多書指令

```bash
npm install
npm run dev
```

設定 `.env`（複製自 `.env.example`，支援 **Google Gemini** 與 **OpenAI 相容 API**）後即可使用以下指令：

```bash
# 依各書排程，自動生成今日應更新的所有書籍新章
npm run generate:daily

# 單獨指定為《漢末未定青史錄》生成並給予劇情靈感
npm run generate:daily -- --book hanmo-bianju --force --prompt "曹操亮出西園腰牌，夜議奪取北宮門鑰"

# 預先生成明日章節（日期未到前編譯時會自動隱藏內文）
npm run generate:daily -- --date 2027-01-02

# 免 API 金鑰，離線測試雙書或單書生成流程
npm run generate:demo
npm run generate:demo -- --book hanmo-bianju
```

## 新增第三本書的方式

只要在 `content/books/` 下新建資料夾（例如 `content/books/my-new-novel/`），放入 `novel.json` 與 `chapters/001-xxxx.md`，執行 `npm run build` 就會自動出現在首頁書架、全館目錄、世界觀分頁與每日排程之中。

## GitHub Pages 免費自動排程部署

1. 在 GitHub Repository **Settings → Pages** 將 Source 設為 **GitHub Actions**。
2. 在 **Settings → Secrets and variables → Actions** 新增 `GEMINI_API_KEY`（或 `OPENAI_API_KEY` 並設定 `AI_PROVIDER=openai`）。
3. 內建的 `.github/workflows/daily-publish.yml` 將於**每日台灣時間 08:00** 自動更新所有當日排程書籍並重新部署網站；手動執行 **Run workflow** 時可從下拉選單選擇 `all` 或單獨指定某一本書。
