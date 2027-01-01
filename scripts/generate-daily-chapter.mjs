import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildContent } from './build-content.mjs';
import {
  discoverBooks,
  getTodayInTimezone,
  getWeekdayForDateString,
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
    book: process.env.TARGET_BOOK && process.env.TARGET_BOOK !== 'all' ? process.env.TARGET_BOOK : null,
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
    } else if (token === '--book' && argv[i + 1]) {
      const val = argv[++i];
      args.book = val === 'all' ? null : val;
    } else if ((token === '--prompt' || token === '--hint') && argv[i + 1]) {
      args.hint = argv[++i];
    }
  }
  return args;
}

function getVolumePacingContext(novel, nextChapterNum) {
  const planned = novel.plannedLength;
  if (!planned || !planned.totalChapters) return '';

  const total = Number(planned.totalChapters);
  const progressPct = Math.min(100, Math.round((nextChapterNum / total) * 100));
  const volumes = Array.isArray(planned.volumes) ? planned.volumes : [];
  const currentVol = volumes.find(
    (v) => nextChapterNum >= v.startChapter && nextChapterNum <= v.endChapter
  );
  const nextVol = currentVol
    ? volumes.find((v) => v.volume === currentVol.volume + 1)
    : null;

  const lines = [
    '\n【全書篇幅與分卷節奏控制（請嚴格掌握進度，不可無故拖戲或提早收尾）】',
    `全書預計總篇幅：${total} 章（本章為第 ${nextChapterNum} / ${total} 章，全書進度約 ${progressPct}%）`,
  ];

  if (currentVol) {
    const remainingInVol = currentVol.endChapter - nextChapterNum;
    lines.push(
      `當前所屬卷次：第 ${currentVol.volume} 卷〈${currentVol.title}〉（第 ${currentVol.startChapter}–${currentVol.endChapter} 章，距本卷收官尚餘 ${remainingInVol} 章）`
    );
    lines.push(`本卷核心主線：${currentVol.arc}`);

    if (nextChapterNum === total) {
      lines.push(
        '【終章提醒】本章為全書大結局最終章！請圓滿收束所有核心伏筆、呼應開篇意象，並為主要人物寫下溫潤而有餘韻的歸宿。'
      );
    } else if (remainingInVol === 0) {
      lines.push(
        `【卷末高潮提醒】本章為第 ${currentVol.volume} 卷最終章！請將本卷主線推至階段高潮與收束，並在結尾自然引出下一卷〈${nextVol?.title || '新卷'}〉的序幕懸念。`
      );
    } else if (remainingInVol <= 3) {
      lines.push(
        `【接近卷末】距離第 ${currentVol.volume} 卷收官僅餘 ${remainingInVol} 章，請收斂支線並加快推進本卷核心高潮。`
      );
    }

    if (nextVol) {
      lines.push(`下一卷預告：第 ${nextVol.volume} 卷〈${nextVol.title}〉——${nextVol.arc}`);
    }
  }

  return lines.join('\n') + '\n';
}

function buildPrompts(config, chapters, nextChapterNum, targetDate, hint) {
  const { novel, chronicle = [] } = config;
  const recentChapters = chapters.slice(-2);

  const systemPrompt = [
    '你是一位擅長繁體中文（台灣文學書面語）的專業長篇小說家，正在執筆一部每日連載的網路小說。',
    '請嚴格遵守本作的世界觀、時代考據、人物性格、既有伏筆與文風要求，不可吃書、不可混入其他作品設定。',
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
      : '順應前章尾聲自然推進主線並埋下下一章伏筆。';

  const factionSection = novel.factionStrategy
    ? `\n【主角陣營與自立路線（務必長期貫徹）】
定位：${novel.factionStrategy.alignment}
外交原則：${novel.factionStrategy.diplomacy}
階段藍圖：
${(novel.factionStrategy.roadmap || []).map((step, i) => `${i + 1}. ${step}`).join('\n')}\n`
    : '';

  const historicalSection = novel.historicalReference
    ? `\n【時代歷史考據與量化鐵律（嚴格遵守，絕不可違背史實器物與兵力上限）】
時代背景：${novel.historicalReference.eraOverview}
地理與州郡：
${(novel.historicalReference.geographyAndRegions || []).map((x) => `- ${x}`).join('\n')}
人口與社會階層：
${(novel.historicalReference.demographicsAndSociety || []).map((x) => `- ${x}`).join('\n')}
官制與禁軍結構：
${(novel.historicalReference.institutionsAndMilitary || []).map((x) => `- ${x}`).join('\n')}
真實兵力、裝備與後勤：
${(novel.historicalReference.militaryAndLogisticsRules || []).map((x) => `- ${x}`).join('\n')}
貨幣與日常生活禁忌：
${(novel.historicalReference.economyAndDailyLife || []).map((x) => `- ${x}`).join('\n')}
正史人物嚴格紅線（絕對禁止演義虛構角色）：
${(novel.historicalReference.historicalCastRules || []).map((x) => `- ${x}`).join('\n')}
優先引用的正史遺珠人物名錄（出自《三國志》含裴注、《後漢書》、《資治通鑑》，凡地理與年份契合時優先讓這些真實有影響力的人物自然登場）：
${(novel.historicalReference.historicalFiguresPool || [])
  .map((f) => `- ${f.name}（${f.origin}｜${f.category}｜出處：${f.source}）：${f.realImpact}｜切入方向：${f.storyHook}`)
  .join('\n')}
歷史必然性與事件時序原則（務必遵守）：
${(novel.historicalReference.historicalInevitability || []).map((x) => `- ${x}`).join('\n')}
必經之歷史大事件坐標（不可輕易迴避抹除，但可配合劇情因果改動發生年代或先後順序）：
${(novel.historicalReference.timelineAnchors || []).map((x) => `- ${x}`).join('\n')}\n`
    : '';

  const pacingSection = getVolumePacingContext(novel, nextChapterNum);

  const userPrompt = `請為連載小說《${novel.title}》撰寫第 ${nextChapterNum} 章（預計推送日期：${targetDate}）。

【作品設定】
書名：${novel.title}（${novel.subtitle}）
類型：${(novel.genre || []).join('、')}
簡介：${novel.synopsis}
世界觀：${novel.worldBuilding}
${pacingSection}${factionSection}${historicalSection}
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
  "epigraph": "一句適合置於章首的短句題記",
  "summary": "70 至 120 字的本章劇情摘要，供後續章節延續記憶",
  "mood": "以中點分隔的兩個氛圍詞，例如「寒夜・交鋒」",
  "tags": ["標籤1", "標籤2", "標籤3"],
  "content": "完整小說正文，約 1600 至 2300 字。請以空行分段，可適當使用 *** 作為場景轉場，重要書信或文書引文可用 > 引用語法。",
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

function generateMockChapter(bookId, nextChapterNum, hint) {
  const hintNote = hint ? `（依指定靈感「${hint}」延展）` : '';

  if (bookId === 'altar-hero') {
    return {
      providerLabel: 'mock-demo',
      parsed: {
        title: '神明在考驗握力，魔王捏碎了酒杯',
        subtitle: '扛著兩噸祭壇北上探親的勇者，與在黑曜王座上徹底破防的青梅',
        epigraph: '為了讓妳安心念書，我連神殿地基都扛來了——等等，妳怎麼坐在魔王椅上？',
        summary: `王都晨曦神殿拔劍大典上，熱血青年雷恩為防魔潮危及赴北方念書的青梅艾莉絲，莊嚴握劍卻因三百年鏽死而將兩噸花崗岩祭壇整座扛上肩啟程；遠在魔界黑曜王座上透過水晶球目睹實況的第七代魔王艾莉絲當場認出雷恩，捏碎酒杯急令全魔界死守自己「乖巧青梅」的秘密。${hintNote}`,
        mood: '莊嚴・爆笑',
        tags: ['拔劍大典', '魔王青梅', '兩噸石座'],
        content: `王都晨曦神殿的鐘聲響徹雲霄，十二道彩繪玻璃將正午陽光折射成神聖金柱，筆直落在中央那柄沉睡了三百年的傳說聖劍「晨曦之誓」上。\n\n國王端坐高台，三千名白袍聖職者屏息斂聲。大祭司瑟拉菲娜手捧銀色聖典，聲音清冷如雪泉：「百年魔潮將至，凡能拔出此劍者，即為天命勇者！」\n\n輪到來自偏遠灰燼鐵匠村的十八歲少年雷恩走上階梯時，他的步伐莊嚴得令人動容。他單膝跪地向聖光行禮，腦海裡閃過三年前離村赴北方念「貴族學院」的鄰家青梅艾莉絲留下的字條，雙手穩穩握住了冰涼的劍柄。\n\n「為了晨曦大陸的和平——也為了絕不讓魔軍吵到艾莉絲在北方學院專心寫功課，請回應我的決心吧，聖劍！」\n\n喀、喀喀喀——\n\n沒有清越的龍吟出鞘聲。相反，聖劍與底下重達兩噸的花崗岩祭壇之間，傳來三百年沒上油、徹底鏽死咬合的刺耳摩擦聲。\n\n> 「等等……小子住手！老夫三百年沒人抹油，早就跟石墩黏死了！你先去找壺橄欖油——」\n\n劍靈莫爾德的靈魂傳音還沒喊完，全殿三千人便聽見一聲震徹穹頂的巨響——「轟隆！」\n\n煙塵漫天之中，雷恩雙眼含淚，硬生生把重達兩噸的整塊神殿花崗岩基座連著聖劍、連著三寸地磚拔離地面，穩穩扛上了右肩！\n\n「原來如此！是神明擔心我一路太輕鬆，特地賜下整座祭壇讓我負重修行！大祭司不必送了，我這就北上討伐魔王！」\n\n大祭司瑟拉菲娜手中的銀色聖典「啪嗒」落地，聽見身後國王顫聲下令：「立刻追上去，把我們神殿地基給我搶回來！」\n\n***\n\n同一時刻，千里之外的魔界黑曜王殿。\n\n雷鳴滾滾，第七代滅世魔王「深淵女帝・伊麗莎白」披著三米長暗黑斗篷，端坐於萬骨王座之上，指尖輕晃高腳銀杯，正準備對麾下四天王宣讀自己昨晚熬夜改了七遍的威嚴開戰宣言。\n\n「報——陛下！王都傳來最新偵查影像，人類新任天命勇者已於方才誕生！」魔界第一大將軍巴爾托斯單膝跪地，恭敬點亮殿中的傳影水晶球。\n\n水晶球光影一轉，赫然映出一名滿臉熱血正氣、肩頭扛著兩噸花崗岩神殿地基狂奔出王都城門，嘴裡還對著路邊衛兵大喊「請問往北方女子貴族學院走哪條官道比較近」的鐵匠村少年。\n\n大殿內死寂了足足五秒。\n\n「咔嚓！」\n\n威震魔界的第七代滅世魔王面具底下的紅瞳驟然縮成針尖，手中精雕銀杯瞬間被硬生生捏成一團廢鐵。她優雅的左腳不受控制地輕輕跺了一下地磚，原本低沉冷酷的魔帝聲線硬生生破音了半個八度：\n\n「……雷、雷恩？！那個笨蛋怎麼成了勇者，還把神殿地板整塊拆下來扛著跑來找我？！」\n\n巴爾托斯愣住：「陛下，您認識那位人類勇者？末將這就率三萬暗黑鐵騎前去將他斬於馬下——」\n\n「斬你個頭！誰敢碰他一根汗毛，本王就把誰調去掃熔岩廁所！」艾莉絲猛地從王座彈起身，暗黑披風獵獵翻飛，發出了繼位三年來最急迫、最莊嚴、卻也最離譜的最高魔界軍令：\n\n「傳令四天王！不惜一切代價拖住他，絕不能讓他發現本王就是魔王！立刻在魔界邊境給我連夜蓋一間像樣的『北方女子貴族學院』——順便把本王壓箱底那件粗布連衣裙找出來！」`,
        characterUpdates: [
          {
            name: '雷恩',
            currentState: '為了保護赴北方求學的青梅艾莉絲，扛著兩噸神殿花崗岩祭壇與鏽死聖劍熱血離開王都，直奔北方。',
          },
          {
            name: '艾莉絲（魔王名號：深淵女帝・伊麗莎白）',
            currentState: '於水晶球中驚見青梅雷恩成了扛石座勇者，當場捏碎銀杯下令全魔界展開「死守乖巧青梅人設」緊急作戰。',
          },
        ],
        updatedPlotThreads: [
          '魔王艾莉絲勒令四天王連夜在魔界邊境趕工建造假「北方女子貴族學院」，全員演技危機迫在眉睫。',
          '大祭司瑟拉菲娜攜帶鐵鑿與潤滑油急追雷恩出城，誓要敲回王都神殿地基。',
          '極度遵守禮儀的暗殺者格林已帶著火漆《正式暗殺預約通知書》埋伏在出城官道前方。',
          '劍靈莫爾德刻意隱瞞了三百年前初代勇者與初代魔王相愛罷工的黑歷史。',
        ],
      },
    };
  }

  if (bookId === 'hanmo-bianju') {
    return {
      providerLabel: 'mock-demo',
      parsed: {
        title: '孤燈三策與西園腰牌',
        subtitle: '不引狼入室的代價，是在黎明前先奪宮禁之匙',
        epigraph: '棋局未終之際，最險的往往不是敵手強橫，而是盟友各有算計。',
        summary: `陸衡在孤燈下向曹操條陳「奪門鑰、控糧籌、斷外召」三策，令曹操大為驚異；曹操臨去前留下一枚西園玄鐵腰牌，並提醒靈帝大行將近、袁紹已悄然派出快馬出函谷關。${hintNote}`,
        mood: '寒燈・權謀',
        tags: ['曹操問策', '西園八校尉', '函谷密使'],
        content: `炭盆裡一聲輕響，火星驟然濺起又迅速湮滅。\n\n曹操聽見「北宮門鑰」與「西園糧籌」八字，方才那股似笑非笑的試探神色一掃而空，取而代之的是一種獵鷹俯瞰山川般的專注。\n\n「說下去。」他聲音極沉。\n\n陸衡不疾不徐地在低案上鋪開那張半舊的雒陽坊市草圖，以指尖輕點南宮與北宮之間的複道：「校尉明鑑，十常侍之所以能挾制內廷，所憑無非兩端——一為深宮禁鑰，二為天子近侍之名。然而宦官手無強兵，真正握在內廷手裡的，僅有蹇碩所統西園上軍罷了。京師北軍五營滿編不過四五千精卒，大將軍若能穩住北軍，實無須藉中軍校尉袁本初之議遠召西涼外兵。」\n\n「只需待明日大行詔書一發，大將軍以大喪戒嚴之名，聯同尚書台盧公封鎖南北宮門鑰，同時由西園諸校尉暫停內庫芻糧轉撥，不出三日，蹇碩孤立無援，十常侍自會不戰而潰。既免京師流血，更絕了董仲穎藉清君側吞併京軍之隙。」\n\n曹操靜靜盯著圖上陸衡指尖所落之處，良久，忽然仰首低笑起來，笑聲在狹小陋室裡顯得格外暢快。\n\n「好一個『鎖宮斷糧、不召外兵』！陸子衡啊陸子衡，你算得清北軍虛實，也算得準糧籌要害。可你漏算了一樣東西。」\n\n「校尉是指——大將軍與袁氏之心？」陸衡抬眼直視他。\n\n曹操眼中精光一閃，緩緩頷首：「何遂高優柔，只怕太后幾滴眼淚便軟了心腸；而袁本初志在四世三公之威望，他要的是驚天動地的大勢，豈肯像你這般靜悄悄收拾殘局？」\n\n***\n\n四更鼓響時，曹操起身整了整深青斗篷，走到木門前卻又回頭，將一枚沉甸甸的玄鐵小牌拋落在陸衡案頭。\n\n「西園典軍司的通行牌。明日北宮大喪，風浪必起。若何進當真走進死局，雒陽城留不住你這個書佐時，拿著這塊牌子來見我。」\n\n木門輕掩，夜風吹散了殘留的淡淡寒意。陸衡拾起那枚尚帶餘溫的玄鐵腰牌，心中卻比方才更清醒——曹操愛才卻生性多疑，若投其帳下，終究只能作一枚隨勢取捨的謀臣；唯有趁這枚腰牌在手，趕在董卓入京前搶救工匠圖冊、北渡孟津回到河內太行南麓，方能替自己與亂世蒼生，親手立起一片不受制於人的根基。`,
        characterUpdates: [
          {
            name: '陸衡（字子衡）',
            currentState: '以三步制衡之策贏得曹操賞識並獲贈西園通行腰牌，決定設法阻止函谷關密使或提前布局應變。',
          },
          {
            name: '曹操（字孟德）',
            currentState: '確認陸衡非池中之物，暗中留牌招攬，同時冷眼靜觀何進與袁紹在大喪之日的下一步動向。',
          },
        ],
        updatedPlotThreads: [
          '袁紹密使恐已提前奔赴河東召董卓，陸衡需在靈帝大喪期間與沈青梧、盧植設法攔截或爭取時間。',
          '曹操贈與的西園典軍司玄鐵腰牌將成為陸衡出入禁軍與後續破局的關鍵憑信。',
          '陸衡桐木匣中的西漢錯金虎符殘片尚藏隱祕銘文，來歷未明。',
          '南市潛伏的涼州斥候動向漸頻，洛陽大谷關防務危機一觸即發。',
        ],
      },
    };
  }

  return {
    providerLabel: 'mock-demo',
    parsed: {
      title: '舊時刻表上的七點零七分',
      subtitle: '青嵐輕便鐵道最後一班霧中列車的去向',
      epigraph: '每一張未曾剪角的車票，都替某段猶豫保留了登車的權利。',
      summary: `沈硯之與林知微在白露書店舊檔櫃裡找到民國六十年代青嵐輕便鐵道時刻表，確認「七點零七分」正是當年停駛前夕的末班山城小火車發車時刻，並迎來一位握著受潮硬紙車票的年邁老站長。${hintNote}`,
      mood: '舊紙・鐵道霧',
      tags: ['青嵐驛站', '懷錶之謎', '老站長'],
      content: `銀殼懷錶內側那行細小的刻字，在晨光裡泛著微冷的銀灰。\n\n「癸亥秋分，贈沈兄鶴鳴存照，柒-〇七。」林知微輕輕念出聲，眉頭微蹙，「我祖父和你的祖父，原來三十年前就是舊識？可這只錶為什麼會留在我的鐘錶行裡，而編號又偏偏寫在你的《未寄錄》上？」\n\n沈硯之沒有立刻作答。他轉身走向書架最深處的「山部」，從貼著泛黃標籤的牛皮檔案夾裡，抽出一張折痕發白的《青嵐輕便鐵道沿線時刻表》。紙面早已因為山區長年潮氣而泛出茶色，但鉛字印就的數字依舊清晰可辨。\n\n「妳看這裡。」沈硯之把時刻表平鋪在櫃檯上。\n\n「青嵐驛發車，往山腳松溪站——每日末班，晚間七時零七分。」林知微低聲讀完，眼底掠過一絲震動，「可青嵐輕便鐵道不是三十年前就廢線了嗎？」\n\n「正好是癸亥年秋分大火之後。」沈硯之望向窗外白茫茫的石階，「許阿婆說過，那場火燒毀了半座舊車站貨倉。從那以後，七點零七分的末班車就再也沒有開出過山谷。」\n\n***\n\n午後霧氣稍歇時，店門口的黃銅風鈴再度響起。這回推門的是一位穿著深灰呢帽、柱著黑檀手杖的老先生。他步伐雖緩，脊背卻挺得筆直，像是當過多年鐵道員的人。\n\n墨團從櫃檯跳上木凳，朝老人輕輕「喵」了一聲。\n\n老先生摘下帽子，客氣地朝沈硯之點頭：「請問，這裡是沈鶴鳴老先生的書店嗎？我姓陳，從前在青嵐驛當站長。昨晚夢見老沈跟我說，我遺落了三十年的那張硬紙票，好像還在這裡等著補蓋站印。」\n\n說罷，他從懷裡小心翼翼取出一個油紙包。油紙展開後，裡頭靜靜躺著一張邊角已被燻黑受潮的厚紙火車票，票面上依稀還能辨認出「青嵐—松溪」與一個幾乎模糊的日期戳記。\n\n櫃檯角落那盞原本沉寂的第七盞銅燈，就在油紙展開的瞬間，悄無聲息地再度漾起了一圈溫潤而清澈的微藍火光。`,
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

async function processSingleBook(bookEntry, args, targetDate) {
  const { id, config, configPath, chaptersDir } = bookEntry;
  const bookTitle = config.novel.title;
  const schedule = config.schedule || {};

  // Check if book auto-generation is enabled (unless forced on explicit book)
  if (schedule.enabled === false && !args.force) {
    console.log(`[generate:daily] 《${bookTitle}》已停用自動更新（schedule.enabled=false），略過。`);
    return false;
  }

  // Support automatic future launch handoff (e.g. second-half-of-year 180-chapter book)
  if (schedule.startDate && targetDate < schedule.startDate && !args.force) {
    console.log(
      `[generate:daily] 《${bookTitle}》尚未到預定啟刊日（${schedule.startDate}），維持待接檔狀態。`
    );
    return false;
  }

  // Check weekday schedule (0=Sun..6=Sat) unless forced
  const weekday = getWeekdayForDateString(targetDate);
  if (
    Array.isArray(schedule.daysOfWeek) &&
    schedule.daysOfWeek.length > 0 &&
    !schedule.daysOfWeek.includes(weekday) &&
    !args.force
  ) {
    console.log(
      `[generate:daily] 《${bookTitle}》於 ${targetDate}（週${'日一二三四五六'[weekday]}）非排程更新日，略過。`
    );
    return false;
  }

  const existingChapters = readAllChapters(chaptersDir, { bookId: id, bookTitle });
  const alreadyPublishedForDate = existingChapters.find((ch) => ch.publishDate === targetDate);

  if (alreadyPublishedForDate && !args.force) {
    console.log(
      `[generate:daily] 《${bookTitle}》於 ${targetDate} 已有第 ${alreadyPublishedForDate.chapter} 章《${alreadyPublishedForDate.title}》，略過重複生成。`
    );
    return false;
  }

  const nextChapterNum =
    existingChapters.length > 0
      ? Math.max(...existingChapters.map((c) => c.chapter)) + 1
      : 1;

  const plannedTotal = Number(config.novel?.plannedLength?.totalChapters) || 0;
  if (plannedTotal > 0 && nextChapterNum > plannedTotal && !args.force) {
    console.log(
      `[generate:daily] 《${bookTitle}》已達預計總章數（${plannedTotal} 章），自動標記已完結並停止排程。`
    );
    config.novel.status = '已完結';
    config.schedule = { ...(config.schedule || {}), enabled: false };
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
    return false;
  }

  console.log(
    `[generate:daily] 準備生成《${bookTitle}》(${id}) 第 ${nextChapterNum} 章（推送日期：${targetDate}）……`
  );

  let result;
  if (args.mock) {
    console.log(`[generate:daily] 《${bookTitle}》使用 --mock 離線示範模式生成測試章節。`);
    result = generateMockChapter(id, nextChapterNum, args.hint);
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
    console.log(`\n--- DRY RUN PREVIEW: 《${bookTitle}》(${id}) ---\n`);
    console.log(markdownFile);
    return true;
  }

  fs.mkdirSync(chaptersDir, { recursive: true });
  fs.writeFileSync(filePath, markdownFile, 'utf8');

  // Update this book's independent Story Bible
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

  if (nextChapterNum === 1 && config.novel.status && config.novel.status.includes('啟刊')) {
    config.novel.status = '每日連載中';
  }

  if (plannedTotal > 0 && nextChapterNum >= plannedTotal) {
    config.novel.status = '已完結';
    config.schedule = { ...(config.schedule || {}), enabled: false };
    console.log(
      `[generate:daily] 恭喜！《${bookTitle}》已完成最終第 ${nextChapterNum} 章，已自動標記為「已完結」並停用排程。`
    );
  }

  config.lastGeneratedAt = new Date().toISOString();
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');

  console.log(`[generate:daily] 已寫入：content/books/${id}/chapters/${fileName}`);
  console.log(`[generate:daily] 已更新獨立記憶檔：content/books/${id}/novel.json`);
  return true;
}

async function main() {
  loadEnvFile(ROOT_DIR);
  const args = parseArgs(process.argv.slice(2));

  const siteConfig = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'content', 'site.json'), 'utf8')
  );
  const timezone = process.env.PUBLISH_TIMEZONE || siteConfig.schedule?.timezone || 'Asia/Taipei';
  const targetDate = args.date || getTodayInTimezone(timezone);

  const allBooks = discoverBooks(ROOT_DIR);
  if (allBooks.length === 0) {
    throw new Error('在 content/books/ 下找不到任何書籍設定檔（novel.json）。');
  }

  const targetBooks = args.book
    ? allBooks.filter((b) => b.id === args.book)
    : allBooks;

  if (targetBooks.length === 0) {
    const validIds = allBooks.map((b) => b.id).join(', ');
    throw new Error(`找不到指定書籍 ID「${args.book}」。可用 ID：${validIds}`);
  }

  let generatedCount = 0;
  for (const bookEntry of targetBooks) {
    const didGenerate = await processSingleBook(bookEntry, args, targetDate);
    if (didGenerate) generatedCount += 1;
  }

  if (!args.dryRun) {
    buildContent();
    console.log(`[generate:daily] 排程完成，本次共生成 ${generatedCount} 篇新章節。`);
  }
}

main().catch((err) => {
  console.error(`[generate:daily] 執行失敗：${err.message}`);
  process.exit(1);
});
