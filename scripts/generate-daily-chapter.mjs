import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildContent } from './build-content.mjs';
import {
  getTodayInTimezone,
  loadEnvFile,
  readAllChapters,
  serializeFrontmatter,
} from './lib/content-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {
    mock: false,
    force: false,
    dryRun: false,
    date: null,
    hint: process.env.CHAPTER_HINT || '',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--mock' || token === '--demo') {
      args.mock = true;
    } else if (token === '--force') {
      args.force = true;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    } else if (token === '--date' && argv[i + 1]) {
      args.date = argv[++i];
    } else if ((token === '--prompt' || token === '--hint') && argv[i + 1]) {
      args.hint = argv[++i];
    }
  }
  return args;
}

function buildPrompts(config, chapters, nextChapterNum, targetDate, hint) {
  const { novel, chronicle = [] } = config;
  const recentChapters = chapters.slice(-2);

  const systemPrompt = [
    '你是一位擅長繁體中文（台灣文學書面語）的專業長篇小說家，正在執筆一部每日連載的溫潤紙本風網路小說。',
    '請嚴格遵守作品的世界觀、人物性格、既有伏筆與文風要求，不可吃書、不可突然轉換文風或破壞敘事連貫性。',
    '所有標點符號必須使用標準繁體中文全形標點（如「」、——、……、，、。），不可使用簡體字或英文半形引號。',
    '請只輸出純 JSON 物件，不要加上任何解說文字或 Markdown 說明。',
  ].join('\n');

  const chronicleText = chronicle
    .map((item) => `第 ${item.chapter} 章（${item.date}）《${item.title}》：${item.summary}`)
    .join('\n');

  const recentText = recentChapters
    .map(
      (ch) =>
        `=== 第 ${ch.chapter} 章《${ch.title}》（${ch.publishDate}）全文 ===\n${ch.content}`
    )
    .join('\n\n');

  const outlineHint =
    novel.upcomingOutline && novel.upcomingOutline.length > 0
      ? novel.upcomingOutline[0]
      : '順應前章尾聲自然推進主線或展開一段溫暖動人的單元訪客故事。';

  const userPrompt = `請為連載小說《${novel.title}》撰寫第 ${nextChapterNum} 章（預計推送日期：${targetDate}）。

【作品設定】
書名：${novel.title}（${novel.subtitle}）
類型：${(novel.genre || []).join('、')}
簡介：${novel.synopsis}
世界觀：${novel.worldBuilding}

【文風與節奏】
語言：${novel.writingStyle?.language}
調性：${novel.writingStyle?.tone}
節奏：${novel.writingStyle?.pacing}
寫作原則：
${(novel.writingStyle?.rules || []).map((r, i) => `${i + 1}. ${r}`).join('\n')}

【主要角色與當前狀態】
${(novel.characters || [])
  .map((c) => `- ${c.name}（${c.role}，${c.age}）：${c.traits}｜近況：${c.currentState}`)
  .join('\n')}

【進行中的伏筆與主線】
${(novel.activePlotThreads || []).map((t, i) => `${i + 1}. ${t}`).join('\n')}

【歷次章節大事記】
${chronicleText || '（無）'}

【近期兩章完整原文（請確保銜接自然）】
${recentText || '（尚無前章）'}

【本章創作指引】
建議劇情方向：${outlineHint}
${hint ? `作者特別指定靈感：${hint}` : ''}

請回傳嚴格符合以下結構的 JSON 物件：
{
  "title": "本章標題（4 至 10 字，富文學韻味）",
  "subtitle": "本章副標題（10 至 22 字）",
  "epigraph": "一句適合置於章首的溫潤短句題記",
  "summary": "70 至 120 字的本章劇情摘要，供後續章節延續記憶",
  "mood": "以中點分隔的兩個氛圍詞，例如「山霧・舊鐘」",
  "tags": ["標籤1", "標籤2", "標籤3"],
  "content": "完整小說正文，約 1500 至 2200 字。請以空行分段，可適當使用 *** 作為場景轉場，重要書信或引文可用 > 引用語法。",
  "characterUpdates": [
    { "name": "本章有狀態變化的角色名", "currentState": "更新後的簡短近況描述" }
  ],
  "updatedPlotThreads": [
    "更新後仍待揭曉的伏筆清單（保留尚未解開的，移除已解開的，新增本章埋下的伏筆）"
  ]
}`;

  return { systemPrompt, userPrompt };
}

function parseJsonResponse(rawText) {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('AI 回傳內容無法解析為有效 JSON。');
  }
}

async function generateWithGemini({ systemPrompt, userPrompt }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new Error(
      '尚未設定有效的 GEMINI_API_KEY。請在 .env 或環境變數中填入金鑰，或使用 --mock 參數測試排程流程。'
    );
  }

  const model = process.env.AI_MODEL || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.85,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Gemini API 呼叫失敗 (${res.status}): ${errBody}`);
  }

  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini API 未回傳文字內容，請檢查模型配額或內容安全設定。');
  }

  return { parsed: parseJsonResponse(text), providerLabel: `gemini:${model}` };
}

async function generateWithOpenAI({ systemPrompt, userPrompt }) {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = process.env.AI_MODEL || 'gpt-4.1-mini';

  if (!apiKey || apiKey === 'your_openai_api_key_here') {
    throw new Error(
      '尚未設定有效的 OPENAI_API_KEY。請在 .env 或環境變數中填入金鑰，或使用 --mock 參數測試排程流程。'
    );
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.85,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`OpenAI 相容 API 呼叫失敗 (${res.status}): ${errBody}`);
  }

  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('OpenAI 相容 API 未回傳文字內容。');
  }

  return { parsed: parseJsonResponse(text), providerLabel: `openai:${model}` };
}

function generateMockChapter(nextChapterNum, targetDate, hint) {
  const hintNote = hint ? `（依作者指定靈感「${hint}」延展）` : '';
  return {
    providerLabel: 'mock-demo',
    parsed: {
      title: '舊時刻表上的七點零七分',
      subtitle: '青嵐輕便鐵道最後一班霧中列車的去向',
      epigraph: '每一張未曾剪角的車票，都替某段猶豫保留了登車的權利。',
      summary: `沈硯之與林知微在白露書店舊檔櫃裡找到民國六十年代青嵐輕便鐵道時刻表，確認「七點零七分」正是當年停駛前夕的末班山城小火車發車時刻，並迎來一位握著受潮硬紙車票的年邁老站長。${hintNote}`,
      mood: '舊紙・鐵道霧',
      tags: ['青嵐驛站', '懷錶之謎', '老站長'],
      content: `銀殼懷錶內側那行細小的刻字，在晨光裡泛著微冷的銀灰。\n\n「癸亥秋分，贈沈兄鶴鳴存照，柒-〇七。」林知微輕輕念出聲，眉頭微蹙，「我祖父和你的祖父，原來三十年前就是舊識？可這只錶為什麼會留在我的鐘錶行裡，而編號又偏偏寫在你的《未寄錄》上？」\n\n沈硯之沒有立刻作答。他轉身走向書架最深處的「山部」，從貼著泛黃標籤的牛皮檔案夾裡，抽出一張折痕發白的《青嵐輕便鐵道沿線時刻表》。紙面早已因為山區長年潮氣而泛出茶色，但鉛字印就的數字依舊清晰可辨。\n\n他的指尖順著最末一欄緩緩滑下，停在了一個幾乎快被摺痕磨去的位置。\n\n「妳看這裡。」沈硯之把時刻表平鋪在櫃檯上。\n\n「青嵐驛發車，往山腳松溪站——每日末班，晚間七時零七分。」林知微低聲讀完，眼底掠過一絲震動，「可青嵐輕便鐵道不是三十年前就廢線了嗎？」\n\n「正好是癸亥年秋分大火之後。」沈硯之望向窗外白茫茫的石階，「許阿婆說過，那場火燒毀了半座舊車站貨倉。從那以後，七點零七分的末班車就再也沒有開出過山谷。」\n\n***\n\n午後霧氣稍歇時，店門口的黃銅風鈴再度響起。這回推門的是一位穿著深灰呢帽、柱著黑檀手杖的老先生。他步伐雖緩，脊背卻挺得筆直，像是當過多年鐵道員的人。\n\n墨團從櫃檯跳上木凳，朝老人輕輕「喵」了一聲。\n\n老先生摘下帽子，客氣地朝沈硯之點頭：「請問，這裡是沈鶴鳴老先生的書店嗎？我姓陳，從前在青嵐驛當站長。昨晚夢見老沈跟我說，我遺落了三十年的那張硬紙票，好像還在這裡等著補蓋站印。」\n\n說罷，他從懷裡小心翼翼取出一個油紙包。油紙展開後，裡頭靜靜躺著一張邊角已被燻黑受潮的厚紙火車票，票面上依稀還能辨認出「青嵐—松溪」與一個幾乎模糊的日期戳記。\n\n櫃檯角落那盞原本沉寂的第七盞銅燈，就在油紙展開的瞬間，悄無聲息地再度漾起了一圈溫潤而清澈的微藍火光。\n\n沈硯之與林知微對視一眼，兩人皆從彼此眼裡看見了同一件事——這張票背後的祕密，才正要翻開下一頁。`,
      characterUpdates: [
        {
          name: '沈硯之',
          currentState: '查出七點零七分為青嵐輕便鐵道舊末班車時刻，並接待了前來尋求修補燻黑車票的老站長陳伯。',
        },
        {
          name: '林知微',
          currentState: '得知自己祖父與沈鶴鳴為三十年前故交，決定留下協助沈硯之調查懷錶與舊車站大火的關聯。',
        },
      ],
      updatedPlotThreads: [
        '老站長陳伯帶來的燻黑硬紙車票背後似乎藏有夾層字跡，等待沈硯之以托裱技法修復。',
        '林知微祖父為何在癸亥秋分贈與沈鶴鳴這只停在七點零七分的「柒-〇七」銀殼懷錶？',
        '許清霜尚未完整說出的「癸亥年秋分大火」真相。',
        '書店閣樓那只以雙魚銅鎖封住的樟木箱，鑰匙究竟在何處？',
      ],
    },
  };
}

function validateGeneratedPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('生成結果不是有效的物件格式。');
  }
  if (!payload.title || typeof payload.title !== 'string') {
    throw new Error('生成結果缺少章節標題 (title)。');
  }
  if (!payload.content || typeof payload.content !== 'string' || payload.content.trim().length < 200) {
    throw new Error('生成結果的正文內容過短或無效 (content)。');
  }
  if (!payload.summary || typeof payload.summary !== 'string') {
    payload.summary = payload.content.replace(/\s+/g, ' ').slice(0, 95) + '……';
  }
  if (!Array.isArray(payload.tags)) {
    payload.tags = ['每日連載'];
  }
}

async function main() {
  loadEnvFile(ROOT_DIR);
  const args = parseArgs(process.argv.slice(2));

  const novelConfigPath = path.join(ROOT_DIR, 'content', 'novel.json');
  const chaptersDir = path.join(ROOT_DIR, 'content', 'chapters');

  const config = JSON.parse(fs.readFileSync(novelConfigPath, 'utf8'));
  const timezone = process.env.PUBLISH_TIMEZONE || config.schedule?.timezone || 'Asia/Taipei';
  const targetDate = args.date || getTodayInTimezone(timezone);

  const existingChapters = readAllChapters(chaptersDir);
  const alreadyPublishedForDate = existingChapters.find((ch) => ch.publishDate === targetDate);

  if (alreadyPublishedForDate && !args.force) {
    console.log(
      `[generate:daily] 日期 ${targetDate} 已有第 ${alreadyPublishedForDate.chapter} 章《${alreadyPublishedForDate.title}》，略過重複生成（若要強制新增請加上 --force）。`
    );
    buildContent();
    return;
  }

  const nextChapterNum =
    existingChapters.length > 0
      ? Math.max(...existingChapters.map((c) => c.chapter)) + 1
      : 1;

  console.log(
    `[generate:daily] 準備生成《${config.novel.title}》第 ${nextChapterNum} 章（推送日期：${targetDate}）……`
  );

  let result;
  if (args.mock) {
    console.log('[generate:daily] 使用 --mock 離線示範模式生成測試章節。');
    result = generateMockChapter(nextChapterNum, targetDate, args.hint);
  } else {
    const prompts = buildPrompts(config, existingChapters, nextChapterNum, targetDate, args.hint);
    const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();

    if (provider === 'openai') {
      result = await generateWithOpenAI(prompts);
    } else if (provider === 'gemini') {
      result = await generateWithGemini(prompts);
    } else {
      throw new Error(`不支援的 AI_PROVIDER：${provider}（請使用 gemini 或 openai）`);
    }
  }

  const { parsed, providerLabel } = result;
  validateGeneratedPayload(parsed);

  const paddedNum = String(nextChapterNum).padStart(3, '0');
  const fileName = `${paddedNum}-${targetDate}.md`;
  const filePath = path.join(chaptersDir, fileName);

  const frontmatter = serializeFrontmatter({
    chapter: nextChapterNum,
    title: parsed.title.trim(),
    subtitle: (parsed.subtitle || '').trim(),
    publishDate: targetDate,
    epigraph: (parsed.epigraph || '').trim(),
    summary: parsed.summary.trim(),
    tags: parsed.tags.slice(0, 4).map((t) => String(t).trim()).filter(Boolean),
    mood: (parsed.mood || '每日連載').trim(),
    generatedBy: providerLabel,
  });

  const markdownFile = `${frontmatter}\n\n${parsed.content.trim()}\n`;

  if (args.dryRun) {
    console.log('\n--- DRY RUN PREVIEW ---\n');
    console.log(markdownFile);
    return;
  }

  fs.mkdirSync(chaptersDir, { recursive: true });
  fs.writeFileSync(filePath, markdownFile, 'utf8');

  // Update Story Bible chronicle, character states, and plot threads for tomorrow's continuity
  config.chronicle = Array.isArray(config.chronicle) ? config.chronicle : [];
  config.chronicle.push({
    chapter: nextChapterNum,
    date: targetDate,
    title: parsed.title.trim(),
    summary: parsed.summary.trim(),
  });

  if (Array.isArray(parsed.characterUpdates) && Array.isArray(config.novel.characters)) {
    for (const update of parsed.characterUpdates) {
      if (!update?.name || !update?.currentState) continue;
      const existingChar = config.novel.characters.find((c) => c.name === update.name);
      if (existingChar) {
        existingChar.currentState = String(update.currentState).trim();
      }
    }
  }

  if (Array.isArray(parsed.updatedPlotThreads) && parsed.updatedPlotThreads.length > 0) {
    config.novel.activePlotThreads = parsed.updatedPlotThreads
      .map((t) => String(t).trim())
      .filter(Boolean)
      .slice(0, 8);
  }

  if (Array.isArray(config.novel.upcomingOutline) && config.novel.upcomingOutline.length > 0 && !args.hint) {
    config.novel.upcomingOutline.shift();
  }

  config.lastGeneratedAt = new Date().toISOString();

  fs.writeFileSync(novelConfigPath, JSON.stringify(config, null, 2) + '\n', 'utf8');

  console.log(`[generate:daily] 已寫入新章節：content/chapters/${fileName}`);
  console.log(`[generate:daily] 已更新世界觀記憶檔：content/novel.json`);

  // Rebuild static bundle data and RSS feed immediately
  buildContent();
}

main().catch((err) => {
  console.error(`[generate:daily] 執行失敗：${err.message}`);
  process.exit(1);
});
