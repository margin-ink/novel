import React from 'react';

interface AlmanacIllustrationsProps {
  bookId: string;
}

const HanmoGeographyPlate: React.FC = () => (
  <figure className="almanac-plate">
    <div className="almanac-plate-canvas">
      <svg
        viewBox="0 0 640 400"
        role="img"
        aria-label="東漢中平六年河洛八關與河內太行形勢輿圖"
        className="almanac-svg"
      >
        {/* Antique double cartographic border */}
        <rect x="10" y="10" width="620" height="380" fill="none" stroke="var(--border-strong)" strokeWidth="1.2" />
        <rect x="16" y="16" width="608" height="368" fill="none" stroke="var(--border-hairline)" strokeWidth="0.9" />

        {/* Subtle paper wash zones */}
        <path
          d="M 18 18 L 622 18 L 622 132 Q 490 116 380 124 Q 240 132 140 108 L 18 122 Z"
          fill="var(--bg-subtle)"
          opacity="0.45"
        />

        {/* Taihang Mountain Range ridges (woodblock ink style) */}
        <g fill="none" stroke="var(--ink-secondary)" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 38 96 L 68 62 L 96 84 L 128 52 L 160 88" />
          <path d="M 68 62 L 76 88 M 128 52 L 122 86" opacity="0.55" />

          <path d="M 226 102 L 258 64 L 288 88 L 324 52 L 358 84 L 392 58 L 424 94" />
          <path d="M 258 64 L 266 90 M 324 52 L 318 88 M 392 58 L 386 88" opacity="0.55" />

          <path d="M 466 104 L 502 66 L 534 90 L 568 58 L 604 92" />
          <path d="M 502 66 L 510 94 M 568 58 L 560 90" opacity="0.55" />
        </g>

        {/* Mountain range title */}
        <text x="336" y="42" textAnchor="middle" className="svg-region-title">
          太 行 山 脈
        </text>

        {/* Mountain passes: Zhiguan & Taihang (labels placed cleanly above ridge gap) */}
        <g className="svg-pass-marker">
          <path d="M 186 78 L 204 92 M 186 92 L 204 78" stroke="var(--accent-vermilion)" strokeWidth="1.4" />
          <text x="195" y="68" textAnchor="middle" className="svg-label-accent">軹關陘</text>

          <path d="M 438 74 L 454 88 M 438 88 L 454 74" stroke="var(--accent-vermilion)" strokeWidth="1.4" />
          <text x="446" y="64" textAnchor="middle" className="svg-label-accent">太行陘</text>
        </g>

        {/* Hedong (west) & Bingzhou (north-east) directional hints */}
        <text x="86" y="136" textAnchor="middle" className="svg-label-strong">河東安邑</text>
        <text x="86" y="152" textAnchor="middle" className="svg-label-muted">（解池鹽利）</text>
        <path d="M 130 130 Q 160 116 184 96" fill="none" stroke="var(--ink-muted)" strokeWidth="1" strokeDasharray="4 3" />

        <text x="536" y="128" textAnchor="middle" className="svg-label-muted">北通并州 ↗</text>

        {/* Henei Commandery (North bank of Yellow River) */}
        <text x="318" y="124" textAnchor="middle" className="svg-region-sub">河 內 郡</text>
        <g>
          <circle cx="256" cy="146" r="3.5" fill="var(--ink-primary)" />
          <text x="256" y="164" textAnchor="middle" className="svg-label">野王</text>

          <circle cx="322" cy="148" r="4" fill="var(--accent-vermilion)" />
          <text x="322" y="166" textAnchor="middle" className="svg-label-strong">懷縣</text>

          <circle cx="406" cy="152" r="3.5" fill="var(--ink-primary)" />
          <text x="406" y="170" textAnchor="middle" className="svg-label">溫縣</text>
        </g>

        {/* Yellow River (大河 / 黃河) */}
        <path
          d="M 18 206 Q 110 184 196 198 Q 290 214 388 196 Q 496 178 622 204"
          fill="none"
          stroke="var(--lantern-glow)"
          strokeWidth="16"
          opacity="0.28"
        />
        <path
          d="M 18 200 Q 110 178 196 192 Q 290 208 388 190 Q 496 172 622 198"
          fill="none"
          stroke="var(--ink-secondary)"
          strokeWidth="1.2"
        />
        <path
          d="M 18 212 Q 110 190 196 204 Q 290 220 388 202 Q 496 184 622 210"
          fill="none"
          stroke="var(--ink-secondary)"
          strokeWidth="1.2"
        />
        {/* Classical water wave lines */}
        <path d="M 78 201 Q 92 197 106 201 M 482 193 Q 498 189 514 193 M 552 199 Q 568 195 584 199" fill="none" stroke="var(--ink-muted)" strokeWidth="0.9" />
        <text x="150" y="198" textAnchor="middle" className="svg-river-label">大 河（黃 河）</text>

        {/* River Crossings: Mengjin & Xiaopingjin (labels placed cleanly below south bank) */}
        <g>
          <line x1="316" y1="184" x2="316" y2="226" stroke="var(--accent-vermilion)" strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="316" cy="204" r="4.2" fill="var(--bg-elevated)" stroke="var(--accent-vermilion)" strokeWidth="1.8" />
          <text x="304" y="232" textAnchor="end" className="svg-label-accent">孟津渡</text>

          <line x1="402" y1="182" x2="402" y2="220" stroke="var(--accent-gold)" strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="402" cy="198" r="4" fill="var(--bg-elevated)" stroke="var(--accent-gold)" strokeWidth="1.8" />
          <text x="414" y="228" textAnchor="start" className="svg-label-strong">小平津</text>
        </g>

        {/* Beimang Hill */}
        <path d="M 284 248 Q 308 236 332 246 Q 350 238 368 250" fill="none" stroke="var(--ink-muted)" strokeWidth="1.1" />
        <text x="374" y="248" textAnchor="start" className="svg-label-muted">北邙山</text>

        {/* Main Post Road (West <-> Luoyang <-> East) */}
        <path
          d="M 52 276 L 132 276 L 216 280 L 316 280 L 424 278 L 530 274"
          fill="none"
          stroke="var(--ink-secondary)"
          strokeWidth="1.3"
          strokeDasharray="6 4"
        />

        {/* Luoyang Capital (City Wall Icon) */}
        <g transform="translate(302, 266)">
          <rect x="0" y="0" width="28" height="26" fill="var(--accent-vermilion-soft)" stroke="var(--accent-vermilion)" strokeWidth="1.8" />
          <path d="M 5 0 L 5 -4 L 11 -4 L 11 0 M 17 0 L 17 -4 L 23 -4 L 23 0" fill="none" stroke="var(--accent-vermilion)" strokeWidth="1.4" />
          <rect x="10" y="15" width="8" height="11" fill="var(--accent-vermilion)" opacity="0.25" />
        </g>
        <text x="316" y="310" textAnchor="middle" className="svg-capital-label">洛 陽</text>
        <text x="316" y="325" textAnchor="middle" className="svg-label-muted">（帝都・司隸）</text>

        {/* West Road Nodes: Hangu Pass & Mianchi */}
        <g>
          <rect x="210" y="274" width="12" height="12" transform="rotate(45 216 280)" fill="var(--bg-elevated)" stroke="var(--ink-primary)" strokeWidth="1.5" />
          <text x="216" y="305" textAnchor="middle" className="svg-label">函谷關</text>
          <text x="216" y="319" textAnchor="middle" className="svg-label-muted">約百里</text>

          <circle cx="130" cy="276" r="4" fill="var(--ink-primary)" />
          <text x="130" y="298" textAnchor="middle" className="svg-label-strong">澠池</text>
          <text x="130" y="312" textAnchor="middle" className="svg-label-muted">約百六十里</text>

          <text x="72" y="266" textAnchor="middle" className="svg-label-muted">← 往長安</text>
        </g>

        {/* South Passes: Yique & Dayu */}
        <g>
          <circle cx="268" cy="340" r="3" fill="var(--ink-secondary)" />
          <text x="268" y="356" textAnchor="middle" className="svg-label-muted">伊闕關</text>

          <circle cx="364" cy="340" r="3" fill="var(--ink-secondary)" />
          <text x="364" y="356" textAnchor="middle" className="svg-label-muted">大谷關</text>
        </g>

        {/* East Road Nodes: Xuanmen & Zhongmu */}
        <g>
          <rect x="418" y="272" width="11" height="11" transform="rotate(45 423.5 277.5)" fill="var(--bg-elevated)" stroke="var(--ink-secondary)" strokeWidth="1.3" />
          <text x="424" y="302" textAnchor="middle" className="svg-label-muted">旋門關</text>

          <circle cx="530" cy="274" r="4.2" fill="var(--accent-vermilion)" />
          <text x="530" y="297" textAnchor="middle" className="svg-label-strong">河南中牟</text>
          <text x="530" y="312" textAnchor="middle" className="svg-label-muted">約二百里・牛車五日</text>

          <text x="530" y="336" textAnchor="middle" className="svg-label-muted">南接潁川 ↓</text>
        </g>

        {/* Compass + Vermilion Seal */}
        <g transform="translate(580, 42)">
          <circle cx="0" cy="0" r="14" fill="none" stroke="var(--border-strong)" strokeWidth="1" />
          <path d="M 0 -10 L 3 2 L 0 -1 L -3 2 Z" fill="var(--accent-vermilion)" />
          <text x="0" y="10" textAnchor="middle" className="svg-tiny">北</text>
        </g>

        <g transform="translate(32, 336)">
          <rect x="0" y="0" width="32" height="32" rx="2" fill="none" stroke="var(--accent-vermilion)" strokeWidth="1.5" />
          <text x="16" y="14" textAnchor="middle" className="svg-seal-char">河</text>
          <text x="16" y="27" textAnchor="middle" className="svg-seal-char">洛</text>
        </g>

        {/* Bottom Legend */}
        <text x="340" y="376" textAnchor="middle" className="svg-caption-bar">
          一漢里 ≈ 416 公尺 ｜ 步軍日行 30–50 里 ｜ 輜重牛車 25–35 里 ｜ 輕騎急行逾百里
        </text>
      </svg>
    </div>
    <figcaption className="almanac-plate-caption">
      <strong>漢末河洛八關與河內太行形勢圖</strong>
      <span>標示帝都洛陽、黃河津渡、東西官道與北岸太行山勢之相對方位</span>
    </figcaption>
  </figure>
);

const HanmoSeasonsPlate: React.FC = () => (
  <figure className="almanac-plate">
    <div className="almanac-plate-canvas">
      <svg
        viewBox="0 0 640 400"
        role="img"
        aria-label="東漢歲時農事與行軍季候輪盤圖"
        className="almanac-svg"
      >
        <rect x="10" y="10" width="620" height="380" fill="none" stroke="var(--border-strong)" strokeWidth="1.2" />
        <rect x="16" y="16" width="608" height="368" fill="none" stroke="var(--border-hairline)" strokeWidth="0.9" />

        {/* Central Seasonal Wheel */}
        <g transform="translate(320, 196)">
          {/* Four colored quadrant arcs (r=92, strokeWidth=32) */}
          {/* Spring (Top-Left: 180° to 270°) */}
          <path d="M -92 0 A 92 92 0 0 1 0 -92" fill="none" stroke="var(--accent-gold)" strokeWidth="30" opacity="0.24" />
          {/* Summer (Top-Right: 270° to 360°) */}
          <path d="M 0 -92 A 92 92 0 0 1 92 0" fill="none" stroke="var(--lantern-glow)" strokeWidth="30" opacity="0.26" />
          {/* Autumn (Bottom-Right: 0° to 90°) */}
          <path d="M 92 0 A 92 92 0 0 1 0 92" fill="none" stroke="var(--accent-vermilion)" strokeWidth="30" opacity="0.22" />
          {/* Winter (Bottom-Left: 90° to 180°) */}
          <path d="M 0 92 A 92 92 0 0 1 -92 0" fill="none" stroke="var(--ink-secondary)" strokeWidth="30" opacity="0.2" />

          {/* Ring outlines & crosshairs */}
          <circle cx="0" cy="0" r="108" fill="none" stroke="var(--border-strong)" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="76" fill="none" stroke="var(--border-strong)" strokeWidth="1" />
          <circle cx="0" cy="0" r="46" fill="var(--bg-elevated)" stroke="var(--accent-vermilion)" strokeWidth="1.4" />
          <line x1="-108" y1="0" x2="-46" y2="0" stroke="var(--border-strong)" strokeWidth="1" />
          <line x1="46" y1="0" x2="108" y2="0" stroke="var(--border-strong)" strokeWidth="1" />
          <line x1="0" y1="-108" x2="0" y2="-46" stroke="var(--border-strong)" strokeWidth="1" />
          <line x1="0" y1="46" x2="0" y2="108" stroke="var(--border-strong)" strokeWidth="1" />

          {/* Quadrant Characters */}
          <text x="-64" y="-56" textAnchor="middle" className="svg-season-char">春</text>
          <text x="64" y="-56" textAnchor="middle" className="svg-season-char">夏</text>
          <text x="64" y="68" textAnchor="middle" className="svg-season-char">秋</text>
          <text x="-64" y="68" textAnchor="middle" className="svg-season-char">冬</text>

          {/* Center title */}
          <text x="0" y="-4" textAnchor="middle" className="svg-label-strong">歲時</text>
          <text x="0" y="16" textAnchor="middle" className="svg-label-accent">農・軍</text>
        </g>

        {/* Pointer lines from wheel to 4 callout cards */}
        <polyline points="234,124 202,94 188,94" fill="none" stroke="var(--border-strong)" strokeWidth="1" />
        <polyline points="406,124 438,94 452,94" fill="none" stroke="var(--border-strong)" strokeWidth="1" />
        <polyline points="406,268 438,298 452,298" fill="none" stroke="var(--border-strong)" strokeWidth="1" />
        <polyline points="234,268 202,298 188,298" fill="none" stroke="var(--border-strong)" strokeWidth="1" />

        {/* Top-Left: Spring */}
        <g transform="translate(30, 42)">
          <rect x="0" y="0" width="158" height="106" rx="4" fill="var(--bg-elevated)" stroke="var(--border-hairline)" strokeWidth="1" />
          <text x="12" y="24" className="svg-label-accent">春｜農曆二～四月</text>
          <text x="12" y="46" className="svg-label-strong">青黃不接・春播粟</text>
          <text x="12" y="68" className="svg-label-muted">舊糧將盡、新麥未熟</text>
          <text x="12" y="88" className="svg-label-muted">最易爆饑荒與糧價飆漲</text>
        </g>

        {/* Top-Right: Summer */}
        <g transform="translate(452, 42)">
          <rect x="0" y="0" width="158" height="106" rx="4" fill="var(--bg-elevated)" stroke="var(--border-hairline)" strokeWidth="1" />
          <text x="12" y="24" className="svg-label-accent">夏｜農曆五～八月</text>
          <text x="12" y="46" className="svg-label-strong">五月麥收・梅雨夏汛</text>
          <text x="12" y="68" className="svg-label-muted">麥收農忙忌輕率徵丁</text>
          <text x="12" y="88" className="svg-label-muted">土路泥濘、軍營易生疫</text>
        </g>

        {/* Bottom-Right: Autumn */}
        <g transform="translate(452, 244)">
          <rect x="0" y="0" width="158" height="106" rx="4" fill="var(--bg-elevated)" stroke="var(--border-hairline)" strokeWidth="1" />
          <text x="12" y="24" className="svg-label-accent">秋｜農曆八～十月</text>
          <text x="12" y="46" className="svg-label-strong">秋收新穀・大戰高發</text>
          <text x="12" y="68" className="svg-label-muted">粟菽入倉、秋高馬肥</text>
          <text x="12" y="88" className="svg-label-muted">中原會戰與胡騎南侵季</text>
        </g>

        {/* Bottom-Left: Winter */}
        <g transform="translate(30, 244)">
          <rect x="0" y="0" width="158" height="106" rx="4" fill="var(--bg-elevated)" stroke="var(--border-hairline)" strokeWidth="1" />
          <text x="12" y="24" className="svg-label-accent">冬｜農曆十一～正月</text>
          <text x="12" y="46" className="svg-label-strong">越冬宿麥・太行封雪</text>
          <text x="12" y="68" className="svg-label-muted">山陘積雪運糧草極難</text>
          <text x="12" y="88" className="svg-label-muted">寒冬休兵整訓與備農具</text>
        </g>

        <text x="320" y="376" textAnchor="middle" className="svg-caption-bar">
          冬小麥生長期 8–9 個月（秋播夏收）｜ 粟生長期 4–5 個月（春播秋收）
        </text>
      </svg>
    </div>
    <figcaption className="almanac-plate-caption">
      <strong>東漢歲時農事與行軍季候圖</strong>
      <span>農耕收成週期與天候限制直接左右漢末糧價、屯田與出兵時機</span>
    </figcaption>
  </figure>
);

const BailuTownPlate: React.FC = () => (
  <figure className="almanac-plate">
    <div className="almanac-plate-canvas">
      <svg
        viewBox="0 0 640 400"
        role="img"
        aria-label="青嵐鎮石階老街散步圖"
        className="almanac-svg"
      >
        <rect x="10" y="10" width="620" height="380" fill="none" stroke="var(--border-strong)" strokeWidth="1.2" />
        <rect x="16" y="16" width="608" height="368" fill="none" stroke="var(--border-hairline)" strokeWidth="0.9" />

        {/* Distant Misty Cedar Hills */}
        <path
          d="M 18 140 Q 110 72 220 108 Q 340 52 468 96 Q 550 64 622 106 L 622 180 L 18 180 Z"
          fill="var(--bg-subtle)"
          opacity="0.55"
        />
        <path
          d="M 18 140 Q 110 72 220 108 Q 340 52 468 96 Q 550 64 622 106"
          fill="none"
          stroke="var(--ink-muted)"
          strokeWidth="1.1"
        />

        {/* Stylized cedar trees along ridge */}
        <g stroke="var(--ink-muted)" strokeWidth="1" fill="none" opacity="0.7">
          <path d="M 88 94 L 88 76 M 82 84 L 88 76 L 94 84 M 80 90 L 88 81 L 96 90" />
          <path d="M 106 98 L 106 82 M 101 89 L 106 82 L 111 89" />
          <path d="M 548 88 L 548 70 M 542 78 L 548 70 L 554 78 M 540 85 L 548 76 L 556 85" />
          <path d="M 566 92 L 566 76 M 561 83 L 566 76 L 571 83" />
        </g>

        {/* Soft horizontal mountain mist ribbons */}
        <path d="M 48 158 Q 140 150 232 158 M 360 118 Q 440 112 520 118" fill="none" stroke="var(--border-strong)" strokeWidth="1" strokeDasharray="8 6" />

        {/* Old Narrow-Gauge Mountain Railway (upper left spur) */}
        <path d="M 38 148 Q 124 142 204 122" fill="none" stroke="var(--ink-secondary)" strokeWidth="1.2" strokeDasharray="5 4" />
        <g transform="translate(112, 114)">
          {/* Stone station lantern silhouette */}
          <path d="M 6 24 L 18 24 M 12 24 L 12 10 M 7 10 L 17 10 L 16 4 L 8 4 Z M 5 4 L 12 0 L 19 4" fill="none" stroke="var(--ink-primary)" strokeWidth="1.3" />
          <circle cx="12" cy="7" r="1.6" fill="var(--lantern-glow)" />
        </g>
        <text x="124" y="168" textAnchor="middle" className="svg-label-strong">舊輕便鐵道月台</text>
        <text x="124" y="182" textAnchor="middle" className="svg-label-muted">（山腰石燈與廢線）</text>

        {/* Winding 214 Stone Steps Path (bottom-left sweeping gently below tea house up to bookstore steps) */}
        <path
          d="M 102 332 Q 210 304 294 268 Q 382 230 462 146"
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="18"
          strokeLinecap="round"
          opacity="0.32"
        />
        <path
          d="M 102 332 Q 210 304 294 268 Q 382 230 462 146"
          fill="none"
          stroke="var(--ink-secondary)"
          strokeWidth="1.4"
          strokeDasharray="3 5"
        />
        <text x="368" y="266" textAnchor="middle" transform="rotate(-24 368 266)" className="svg-label-muted">
          青 石 階・兩 百 一 十 四 級
        </text>

        {/* Landmark 1: Bailu Bookstore (Top-Right Crest, labels cleanly right of staircase) */}
        <g transform="translate(468, 76)">
          <path d="M 4 28 L 36 8 L 68 28" fill="var(--bg-elevated)" stroke="var(--ink-primary)" strokeWidth="1.8" />
          <rect x="10" y="28" width="52" height="32" fill="var(--bg-elevated)" stroke="var(--ink-primary)" strokeWidth="1.5" />
          {/* Attic window + door */}
          <rect x="28" y="18" width="16" height="8" fill="none" stroke="var(--ink-secondary)" strokeWidth="1" />
          <rect x="29" y="42" width="14" height="18" fill="var(--accent-vermilion-soft)" stroke="var(--ink-primary)" strokeWidth="1.2" />
          {/* Six warm oil lamps + tiny blue glow inside */}
          <circle cx="17" cy="34" r="2.2" fill="var(--accent-gold)" />
          <circle cx="24" cy="34" r="2.2" fill="var(--accent-gold)" />
          <circle cx="48" cy="34" r="2.2" fill="var(--accent-gold)" />
          <circle cx="55" cy="34" r="2.2" fill="var(--accent-gold)" />
          <circle cx="36" cy="50" r="2.4" fill="var(--lantern-glow)" />
        </g>
        <text x="518" y="160" textAnchor="middle" className="svg-capital-label">白露書店</text>
        <text x="518" y="176" textAnchor="middle" className="svg-label-muted">石階盡頭・六燈古籍書肆</text>

        {/* Landmark 2: Songyan Tea House (Cleanly above the staircase with wide air margin) */}
        <g transform="translate(274, 102)">
          <path d="M 2 22 L 26 8 L 50 22" fill="var(--bg-elevated)" stroke="var(--ink-primary)" strokeWidth="1.5" />
          <rect x="8" y="22" width="36" height="24" fill="var(--bg-elevated)" stroke="var(--ink-primary)" strokeWidth="1.3" />
          {/* Rising tea smoke */}
          <path d="M 38 6 Q 42 0 38 -6 Q 35 -11 40 -16" fill="none" stroke="var(--ink-muted)" strokeWidth="1.1" />
        </g>
        <text x="300" y="166" textAnchor="middle" className="svg-label-strong">松煙茶舍</text>
        <text x="300" y="180" textAnchor="middle" className="svg-label-muted">炭火焙鐵觀音</text>

        {/* Landmark 3: Shiyu Clock Shop (Lower Stone Steps) */}
        <g transform="translate(216, 266)">
          <rect x="4" y="12" width="44" height="30" fill="var(--bg-elevated)" stroke="var(--ink-primary)" strokeWidth="1.4" />
          <path d="M 0 12 L 26 0 L 52 12" fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" />
          {/* Watch sign */}
          <circle cx="26" cy="27" r="8" fill="none" stroke="var(--accent-vermilion)" strokeWidth="1.3" />
          <path d="M 26 27 L 23 31 M 26 27 L 29 22" stroke="var(--ink-primary)" strokeWidth="1.2" strokeLinecap="round" />
        </g>
        <text x="242" y="326" textAnchor="middle" className="svg-label-strong">時雨鐘錶行</text>
        <text x="242" y="340" textAnchor="middle" className="svg-label-muted">手工調校齒輪與游絲</text>

        {/* Landmark 4: Breakfast Stall at Foot of Stairs */}
        <g transform="translate(74, 294)">
          <path d="M 4 14 L 36 14 L 32 34 L 8 34 Z" fill="var(--bg-elevated)" stroke="var(--ink-secondary)" strokeWidth="1.3" />
          <path d="M 14 10 Q 16 4 14 0 M 24 10 Q 26 4 24 0" fill="none" stroke="var(--ink-muted)" strokeWidth="1.1" />
        </g>
        <text x="94" y="346" textAnchor="middle" className="svg-label">巷口早點攤</text>

        {/* Corner Seal */}
        <g transform="translate(572, 326)">
          <rect x="0" y="0" width="32" height="32" rx="2" fill="none" stroke="var(--accent-vermilion)" strokeWidth="1.5" />
          <text x="16" y="14" textAnchor="middle" className="svg-seal-char">青</text>
          <text x="16" y="27" textAnchor="middle" className="svg-seal-char">嵐</text>
        </g>

        <text x="310" y="376" textAnchor="middle" className="svg-caption-bar">
          青嵐山城高濕多霧 ｜ 檜木老街、樟木書櫃、炭盆與焙茶香
        </text>
      </svg>
    </div>
    <figcaption className="almanac-plate-caption">
      <strong>青嵐鎮石階老街散步圖</strong>
      <span>從山腳老街拾級而上，串聯鐘錶行、老茶舍、舊鐵道與白露書店</span>
    </figcaption>
  </figure>
);

const BailuRestorationPlate: React.FC = () => (
  <figure className="almanac-plate">
    <div className="almanac-plate-canvas">
      <svg
        viewBox="0 0 640 400"
        role="img"
        aria-label="古籍悶潤與托裱四步驟工藝圖解"
        className="almanac-svg"
      >
        <rect x="10" y="10" width="620" height="380" fill="none" stroke="var(--border-strong)" strokeWidth="1.2" />
        <rect x="16" y="16" width="608" height="368" fill="none" stroke="var(--border-hairline)" strokeWidth="0.9" />

        {/* 4 Artisan Step Panels (2x2 grid) */}
        {/* Step 1: Mist & Humidify (悶潤) */}
        <g transform="translate(32, 34)">
          <rect x="0" y="0" width="276" height="148" rx="4" fill="var(--bg-elevated)" stroke="var(--border-hairline)" strokeWidth="1" />
          <text x="14" y="24" className="svg-label-accent">壹・霧化悶潤</text>
          {/* Paper layers + mist dots */}
          <rect x="46" y="92" width="124" height="22" fill="var(--bg-subtle)" stroke="var(--ink-secondary)" strokeWidth="1.2" />
          <line x1="46" y1="103" x2="170" y2="103" stroke="var(--ink-muted)" strokeWidth="1" strokeDasharray="4 3" />
          {/* Mist arc */}
          <g fill="var(--lantern-glow)">
            <circle cx="96" cy="54" r="1.8" /><circle cx="110" cy="48" r="1.8" /><circle cx="124" cy="56" r="1.8" />
            <circle cx="88" cy="68" r="1.6" /><circle cx="104" cy="64" r="1.6" /><circle cx="118" cy="70" r="1.6" />
            <circle cx="134" cy="66" r="1.6" /><circle cx="110" cy="78" r="1.5" />
          </g>
          {/* Sprayer nozzle hint */}
          <path d="M 192 42 L 214 42 L 218 54 L 198 54 Z M 192 48 L 176 52" fill="none" stroke="var(--ink-primary)" strokeWidth="1.4" />
          <text x="14" y="136" className="svg-label-muted">細霧覆桑皮紙，緩慢軟化受潮老漿糊</text>
        </g>

        {/* Step 2: Bamboo Spatula Separation (竹起子揭紙) */}
        <g transform="translate(332, 34)">
          <rect x="0" y="0" width="276" height="148" rx="4" fill="var(--bg-elevated)" stroke="var(--border-hairline)" strokeWidth="1" />
          <text x="14" y="24" className="svg-label-accent">貳・竹起子揭紙</text>
          {/* Bottom fixed sheet */}
          <path d="M 46 106 L 196 106 L 210 92 L 60 92 Z" fill="var(--bg-subtle)" stroke="var(--ink-secondary)" strokeWidth="1.2" />
          {/* Gently lifting top sheet */}
          <path d="M 52 98 Q 108 92 146 60 L 216 58 Q 170 86 116 98 Z" fill="var(--bg-page)" stroke="var(--ink-primary)" strokeWidth="1.3" />
          {/* Bamboo spatula sliding into seam */}
          <path d="M 118 82 L 212 82 L 228 76 L 128 76 Z" fill="var(--accent-gold)" opacity="0.55" stroke="var(--ink-primary)" strokeWidth="1.2" />
          <text x="14" y="136" className="svg-label-muted">薄竹起子斜探紙縫，逐毫米平穩分離</text>
        </g>

        {/* Step 3: Diluted Paste Brushing (排筆刷稀漿) */}
        <g transform="translate(32, 202)">
          <rect x="0" y="0" width="276" height="148" rx="4" fill="var(--bg-elevated)" stroke="var(--border-hairline)" strokeWidth="1" />
          <text x="14" y="24" className="svg-label-accent">參・排筆刷稀漿</text>
          {/* Fragile paper flat on mat */}
          <rect x="44" y="84" width="132" height="30" fill="var(--bg-page)" stroke="var(--ink-secondary)" strokeWidth="1.2" />
          <path d="M 58 96 L 158 96 M 58 104 L 138 104" stroke="var(--ink-muted)" strokeWidth="1" strokeDasharray="6 3" />
          {/* Wide horsehair brush */}
          <g transform="translate(154, 42) rotate(22)">
            <rect x="0" y="0" width="44" height="14" rx="2" fill="var(--bg-subtle)" stroke="var(--ink-primary)" strokeWidth="1.3" />
            <path d="M 4 14 L 2 34 L 42 34 L 40 14 Z" fill="var(--accent-gold)" opacity="0.4" stroke="var(--ink-primary)" strokeWidth="1.2" />
          </g>
          <text x="14" y="136" className="svg-label-muted">白馬尾排筆沾極稀小麥澱粉漿糊輕刷</text>
        </g>

        {/* Step 4: Xuan Paper Backing (楮皮宣紙托裱) */}
        <g transform="translate(332, 202)">
          <rect x="0" y="0" width="276" height="148" rx="4" fill="var(--bg-elevated)" stroke="var(--border-hairline)" strokeWidth="1" />
          <text x="14" y="24" className="svg-label-accent">肆・宣紙托裱定型</text>
          {/* Backing Xuan paper */}
          <rect x="46" y="54" width="164" height="60" fill="var(--bg-page)" stroke="var(--ink-primary)" strokeWidth="1.4" />
          {/* Mounted antique fragment centered */}
          <rect x="64" y="64" width="128" height="40" fill="var(--bg-subtle)" stroke="var(--ink-secondary)" strokeWidth="1" />
          {/* Restored text lines + tiny seal */}
          <path d="M 78 76 L 172 76 M 78 86 L 160 86 M 78 96 L 140 96" stroke="var(--ink-primary)" strokeWidth="1.1" />
          <rect x="170" y="88" width="10" height="10" fill="var(--accent-vermilion)" opacity="0.7" />
          <text x="14" y="136" className="svg-label-muted">平貼於手工楮皮宣紙，覆吸水紙陰乾</text>
        </g>

        {/* Flow arrows between steps */}
        <path d="M 312 108 L 328 108 M 323 104 L 328 108 L 323 112" fill="none" stroke="var(--accent-vermilion)" strokeWidth="1.4" />
        <path d="M 312 276 L 328 276 M 323 272 L 328 276 L 323 280" fill="none" stroke="var(--accent-vermilion)" strokeWidth="1.4" />

        <text x="320" y="376" textAnchor="middle" className="svg-caption-bar">
          古籍修復心法：修舊如舊、可逆不傷原墨，以時間與耐心換回紙壽百年
        </text>
      </svg>
    </div>
    <figcaption className="almanac-plate-caption">
      <strong>古籍悶潤與托裱工藝圖解</strong>
      <span>拆解受潮黏結與脆化殘紙的四道修復工序與傳統手工器具</span>
    </figcaption>
  </figure>
);

const AltarContinentPlate: React.FC = () => (
  <figure className="almanac-plate">
    <div className="almanac-plate-canvas">
      <svg
        viewBox="0 0 640 400"
        role="img"
        aria-label="晨曦大陸北上行旅形勢圖"
        className="almanac-svg"
      >
        <rect x="10" y="10" width="620" height="380" fill="none" stroke="var(--border-strong)" strokeWidth="1.2" />
        <rect x="16" y="16" width="608" height="368" fill="none" stroke="var(--border-hairline)" strokeWidth="0.9" />

        {/* Northern Demon Volcano Peaks */}
        <path
          d="M 18 18 L 622 18 L 622 122 Q 480 108 340 116 Q 180 122 18 108 Z"
          fill="var(--bg-subtle)"
          opacity="0.45"
        />
        <g fill="none" stroke="var(--ink-secondary)" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 380 102 L 420 54 L 456 92 L 496 44 L 540 90 L 584 60 L 610 98" />
          <path d="M 488 44 Q 496 32 506 26 M 500 42 Q 510 32 518 28" stroke="var(--accent-vermilion)" strokeWidth="1.1" opacity="0.7" />
        </g>

        {/* Journey dashed routes drawn underneath landmarks and labels */}
        <path
          d="M 70 324 Q 116 318 152 308 Q 186 286 208 250 Q 242 214 274 190 Q 328 164 378 146 Q 442 124 504 100"
          fill="none"
          stroke="var(--ink-secondary)"
          strokeWidth="1.4"
          strokeDasharray="6 4"
        />
        <path
          d="M 146 92 Q 262 96 378 142"
          fill="none"
          stroke="var(--ink-muted)"
          strokeWidth="1.1"
          strokeDasharray="4 4"
        />

        {/* Black Obsidian Capital */}
        <g transform="translate(506, 82)">
          <rect x="0" y="0" width="26" height="24" fill="var(--accent-vermilion-soft)" stroke="var(--accent-vermilion)" strokeWidth="1.7" />
          <path d="M 0 0 L 6 -8 L 13 0 L 20 -8 L 26 0" fill="none" stroke="var(--accent-vermilion)" strokeWidth="1.4" />
        </g>
        <text x="519" y="126" textAnchor="middle" className="svg-capital-label">黑曜王城</text>
        <text x="519" y="141" textAnchor="middle" className="svg-label-muted">（魔界核心・北境）</text>

        {/* Dwarf Forge City (West mountain spur) */}
        <g transform="translate(110, 74)">
          <path d="M 0 22 L 16 4 L 32 22 Z" fill="var(--bg-elevated)" stroke="var(--ink-secondary)" strokeWidth="1.3" />
          <line x1="16" y1="12" x2="16" y2="20" stroke="var(--accent-gold)" strokeWidth="2" />
        </g>
        <text x="126" y="114" textAnchor="middle" className="svg-label-strong">矮人鍛造城</text>
        <text x="126" y="129" textAnchor="middle" className="svg-label-muted">西山道約六日</text>

        {/* Lava Canyon */}
        <circle cx="384" cy="144" r="4.5" fill="var(--accent-vermilion)" />
        <text x="392" y="168" textAnchor="middle" className="svg-label-accent">熔岩峽谷</text>
        <text x="392" y="183" textAnchor="middle" className="svg-label-muted">距鐵壁要塞三日</text>

        {/* Ironwall Fortress (labels shifted cleanly left of the pass with ample route clearance) */}
        <g transform="translate(274, 174)">
          <rect x="0" y="0" width="22" height="18" fill="var(--bg-elevated)" stroke="var(--ink-primary)" strokeWidth="1.5" />
          <path d="M 4 0 L 4 -4 L 9 -4 L 9 0 M 13 0 L 13 -4 L 18 -4 L 18 0" fill="none" stroke="var(--ink-primary)" strokeWidth="1.3" />
        </g>
        <text x="250" y="179" textAnchor="end" className="svg-label-strong">鐵壁要塞</text>
        <text x="250" y="194" textAnchor="end" className="svg-label-muted">人魔邊境咽喉</text>

        {/* Black Mist Forest (trees above/left of path, labels cleanly to the right) */}
        <g fill="none" stroke="var(--ink-secondary)" strokeWidth="1.15" opacity="0.82">
          <path d="M 186 242 L 186 222 M 179 232 L 186 222 L 193 232" />
          <path d="M 204 236 L 204 216 M 197 226 L 204 216 L 211 226" />
          <path d="M 222 240 L 222 220 M 215 230 L 222 220 L 229 230" />
        </g>
        <text x="242" y="256" textAnchor="start" className="svg-label-strong">黑霧林</text>
        <text x="242" y="271" textAnchor="start" className="svg-label-muted">步行穿過約四至五日</text>

        {/* Grayrock Town (North border market town between Mist Forest & Ironwall) */}
        <circle cx="242" cy="214" r="3.4" fill="var(--accent-gold)" stroke="var(--ink-primary)" strokeWidth="1" />
        <text x="256" y="218" textAnchor="start" className="svg-label-muted">灰岩鎮（邊境驛站）</text>

        {/* Dawn Capital & Temple */}
        <g transform="translate(152, 294)">
          <circle cx="12" cy="12" r="10" fill="var(--accent-vermilion-soft)" stroke="var(--accent-vermilion)" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="3" fill="var(--accent-gold)" />
        </g>
        <text x="164" y="334" textAnchor="middle" className="svg-capital-label">王都・晨曦神殿</text>

        {/* Ash Smithy Village */}
        <circle cx="64" cy="326" r="4" fill="var(--ink-primary)" />
        <text x="72" y="348" textAnchor="middle" className="svg-label-strong">灰燼鐵匠村</text>

        {/* Compass & Seal */}
        <g transform="translate(580, 44)">
          <circle cx="0" cy="0" r="14" fill="none" stroke="var(--border-strong)" strokeWidth="1" />
          <path d="M 0 -10 L 3 2 L 0 -1 L -3 2 Z" fill="var(--accent-vermilion)" />
          <text x="0" y="10" textAnchor="middle" className="svg-tiny">北</text>
        </g>
        <g transform="translate(572, 324)">
          <rect x="0" y="0" width="32" height="32" rx="2" fill="none" stroke="var(--accent-vermilion)" strokeWidth="1.5" />
          <text x="16" y="14" textAnchor="middle" className="svg-seal-char">晨</text>
          <text x="16" y="27" textAnchor="middle" className="svg-seal-char">曦</text>
        </g>

        <text x="308" y="376" textAnchor="middle" className="svg-caption-bar">
          灰燼鐵匠村 → 王都三四日 → 黑霧林五日 → 鐵壁要塞四日 → 熔岩峽谷三日 → 黑曜王城五日
        </text>
      </svg>
    </div>
    <figcaption className="almanac-plate-caption">
      <strong>晨曦大陸北上行旅形勢圖</strong>
      <span>標示從灰燼鐵匠村、王都晨曦神殿一路北上至邊境要塞與魔界王城的行旅尺度</span>
    </figcaption>
  </figure>
);

const AltarFantasySystemPlate: React.FC = () => (
  <figure className="almanac-plate">
    <div className="almanac-plate-canvas">
      <svg
        viewBox="0 0 640 400"
        role="img"
        aria-label="晨曦大陸四權制衡、魔力法則與雙軌幣制圖解"
        className="almanac-svg"
      >
        <rect x="10" y="10" width="620" height="380" fill="none" stroke="var(--border-strong)" strokeWidth="1.2" />
        <rect x="16" y="16" width="608" height="368" fill="none" stroke="var(--border-hairline)" strokeWidth="0.9" />

        {/* Section Header: Four-Power Balance */}
        <text x="320" y="42" textAnchor="middle" className="svg-label-accent">
          晨曦大陸四權制衡與勢力結構
        </text>

        {/* Connecting dashed balance lines */}
        <line x1="158" y1="88" x2="254" y2="88" stroke="var(--border-strong)" strokeWidth="1.1" strokeDasharray="4 3" />
        <line x1="386" y1="88" x2="482" y2="88" stroke="var(--border-strong)" strokeWidth="1.1" strokeDasharray="4 3" />
        <line x1="320" y1="114" x2="320" y2="132" stroke="var(--border-strong)" strokeWidth="1.1" strokeDasharray="3 3" />
        <path d="M 94 114 Q 94 146 244 152" fill="none" stroke="var(--border-strong)" strokeWidth="1" strokeDasharray="3 3" />
        <path d="M 546 114 Q 546 146 396 152" fill="none" stroke="var(--border-strong)" strokeWidth="1" strokeDasharray="3 3" />

        {/* Power 1: Human Kingdom */}
        <g transform="translate(30, 58)">
          <rect x="0" y="0" width="128" height="56" rx="4" fill="var(--bg-elevated)" stroke="var(--ink-primary)" strokeWidth="1.2" />
          <text x="64" y="23" textAnchor="middle" className="svg-label-strong">人類王室・騎士團</text>
          <text x="64" y="42" textAnchor="middle" className="svg-label-muted">稅賦律法・常備重騎</text>
        </g>

        {/* Power 2: Dawn Temple */}
        <g transform="translate(254, 58)">
          <rect x="0" y="0" width="132" height="56" rx="4" fill="var(--bg-elevated)" stroke="var(--accent-gold)" strokeWidth="1.3" />
          <text x="66" y="23" textAnchor="middle" className="svg-label-strong">晨曦神殿教廷</text>
          <text x="66" y="42" textAnchor="middle" className="svg-label-muted">古光祈願・治癒儀典</text>
        </g>

        {/* Power 3: Demon Seven Cities */}
        <g transform="translate(482, 58)">
          <rect x="0" y="0" width="128" height="56" rx="4" fill="var(--bg-elevated)" stroke="var(--accent-vermilion)" strokeWidth="1.3" />
          <text x="64" y="23" textAnchor="middle" className="svg-label-strong">北方魔界七城</text>
          <text x="64" y="42" textAnchor="middle" className="svg-label-muted">王座・元老院・魔公</text>
        </g>

        {/* Power 4: Neutral Dwarves & Guilds */}
        <g transform="translate(244, 132)">
          <rect x="0" y="0" width="152" height="44" rx="4" fill="var(--bg-subtle)" stroke="var(--border-strong)" strokeWidth="1.1" />
          <text x="76" y="19" textAnchor="middle" className="svg-label-strong">矮人鍛造城・民間行會</text>
          <text x="76" y="35" textAnchor="middle" className="svg-label-muted">中立軍工・公約納稅自治</text>
        </g>

        {/* Horizontal divider */}
        <line x1="30" y1="194" x2="610" y2="194" stroke="var(--border-hairline)" strokeWidth="1" />

        {/* Bottom-Left Panel: Magic Energy & Three Hard Bans */}
        <g transform="translate(30, 208)">
          <rect x="0" y="0" width="282" height="142" rx="4" fill="var(--bg-elevated)" stroke="var(--border-hairline)" strokeWidth="1" />
          <text x="14" y="24" className="svg-label-accent">四大力量源與魔法三禁區</text>
          <text x="14" y="46" className="svg-label-strong">魔核魔晶｜神殿祈願｜矮人煉金｜純肉體</text>
          <line x1="14" y1="58" x2="268" y2="58" stroke="var(--border-hairline)" strokeWidth="0.8" />
          <text x="14" y="78" className="svg-label-muted">禁一：治癒術不可復活死者（僅療傷驅毒）</text>
          <text x="14" y="98" className="svg-label-muted">禁二：傳送陣限單人短距，絕不瞬移大軍</text>
          <text x="14" y="118" className="svg-label-muted">禁三：魔法不得憑空造糧或點石成金</text>
          <text x="14" y="135" className="svg-tiny">※ 高純魔晶昂貴，故鄉村仍以柴火鐵爐過活</text>
        </g>

        {/* Bottom-Right Panel: Dual Currency & Three Races Lifespan */}
        <g transform="translate(328, 208)">
          <rect x="0" y="0" width="282" height="142" rx="4" fill="var(--bg-elevated)" stroke="var(--border-hairline)" strokeWidth="1" />
          <text x="14" y="24" className="svg-label-accent">雙軌幣制與三族壽命尺度</text>
          <text x="14" y="46" className="svg-label-strong">1 金幣＝100 銀幣＝10,000 銅幣</text>
          <text x="14" y="65" className="svg-label-muted">麵包 3 銅｜燉肉宿 1 銀｜魔晶幣 ≈ 1 金幣</text>
          <line x1="14" y1="77" x2="268" y2="77" stroke="var(--border-hairline)" strokeWidth="0.8" />

          {/* Lifespan visual bars */}
          <text x="14" y="97" className="svg-label-muted">人類</text>
          <rect x="52" y="87" width="42" height="10" rx="2" fill="var(--ink-secondary)" opacity="0.55" />
          <text x="102" y="96" className="svg-tiny">70–80 歲</text>

          <text x="14" y="116" className="svg-label-muted">矮人</text>
          <rect x="52" y="106" width="96" height="10" rx="2" fill="var(--accent-gold)" opacity="0.65" />
          <text x="156" y="115" className="svg-tiny">250–300 歲</text>

          <text x="14" y="135" className="svg-label-muted">魔族</text>
          <rect x="52" y="125" width="154" height="10" rx="2" fill="var(--accent-vermilion)" opacity="0.55" />
          <text x="212" y="134" className="svg-tiny">200–600 歲</text>
        </g>

        <text x="320" y="376" textAnchor="middle" className="svg-caption-bar">
          晨曦歷計時：數息・片刻・半刻沙漏・鐘點 ｜ 口語通行大陸古商語・古文分流
        </text>
      </svg>
    </div>
    <figcaption className="almanac-plate-caption">
      <strong>晨曦大陸四權制衡、魔力法則與幣制圖解</strong>
      <span>標示人魔矮三族壽命尺度、四大勢力制衡、魔法三大禁區與日常物價基準</span>
    </figcaption>
  </figure>
);

export const AlmanacIllustrations: React.FC<AlmanacIllustrationsProps> = ({ bookId }) => {
  if (bookId === 'hanmo-bianju') {
    return (
      <div className="almanac-plates-grid">
        <HanmoGeographyPlate />
        <HanmoSeasonsPlate />
      </div>
    );
  }

  if (bookId === 'seventh-lamp-of-bailu') {
    return (
      <div className="almanac-plates-grid">
        <BailuTownPlate />
        <BailuRestorationPlate />
      </div>
    );
  }

  if (bookId === 'altar-hero') {
    return (
      <div className="almanac-plates-grid">
        <AltarContinentPlate />
        <AltarFantasySystemPlate />
      </div>
    );
  }

  return null;
};
