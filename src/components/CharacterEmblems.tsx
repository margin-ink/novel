import React from 'react';

interface CharacterEmblemProps {
  name: string;
}

/**
 * Handcrafted ink-seal / object emblems for characters in StoryGuide.
 * Adapts seamlessly to paper, sepia, and night reading themes via CSS variables.
 */
export const CharacterEmblem: React.FC<CharacterEmblemProps> = ({ name }) => {
  const baseName = name.split(/[（(]/u)[0].trim();

  const renderMotif = () => {
    switch (baseName) {
      /* === 白露書店 === */
      case '沈硯之':
        // Brass lantern + bamboo spatula
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 18 14 L 30 14 M 24 10 L 24 14" />
            <path d="M 17 17 C 17 14 31 14 31 17 L 29 31 L 19 31 Z" />
            <path d="M 15 34 L 33 34" />
            <circle cx="24" cy="24" r="2.6" fill="var(--lantern-glow)" stroke="none" />
            <path d="M 12 36 L 36 12" stroke="var(--accent-gold)" strokeWidth="1.2" opacity="0.65" />
          </g>
        );

      case '墨團':
        // White cat silhouette with notched left ear & heterochromatic eyes
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Head + notched left ear */}
            <path d="M 15 22 L 14 13 L 18 16 L 20 14 L 22 17 L 26 17 L 33 12 L 33 22 C 34 29 29 34 24 34 C 19 34 14 29 15 22 Z" />
            {/* Heterochromatic eyes: right amber-gold, left misty-gray */}
            <circle cx="20.5" cy="24" r="1.8" fill="var(--accent-gold)" stroke="none" />
            <circle cx="27.5" cy="24" r="1.8" fill="var(--lantern-glow)" stroke="none" />
            {/* Whiskers & tiny nose */}
            <path d="M 23.2 27.5 L 24.8 27.5 M 11 26 L 15 26.5 M 33 26.5 L 37 26" strokeWidth="1.1" />
          </g>
        );

      case '許清霜':
        // Clay teapot + rising curl of roasted tea steam
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 16 25 C 16 20 30 20 30 25 C 30 31 27 34 23 34 C 19 34 16 31 16 25 Z" />
            <path d="M 19 20 L 27 20 M 23 18 L 23 20" />
            <path d="M 30 24 C 35 23 35 30 30 30" />
            <path d="M 16 26 L 11 22" />
            <path d="M 21 15 Q 23 12 21 9 M 26 14 Q 28 11 26 8" stroke="var(--accent-vermilion)" strokeWidth="1.2" />
          </g>
        );

      case '林知微':
        // Silver pocket watch stopped at 7:07
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="24" cy="26" r="11" />
            <circle cx="24" cy="26" r="8.2" stroke="var(--border-strong)" strokeWidth="0.9" />
            <path d="M 21 13 L 27 13 M 24 13 L 24 15" />
            <circle cx="24" cy="11" r="2" />
            {/* Hands set to 7:07 */}
            <path d="M 24 26 L 20.5 30.5" strokeWidth="1.7" />
            <path d="M 24 26 L 27.5 19.5" stroke="var(--accent-vermilion)" strokeWidth="1.3" />
            <circle cx="24" cy="26" r="1.2" fill="var(--ink-primary)" stroke="none" />
          </g>
        );

      case '陳伯':
        // Old railway stone lantern & ticket notch
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 16 17 L 24 11 L 32 17 Z" />
            <rect x="19" y="17" width="10" height="8" />
            <circle cx="24" cy="21" r="2" fill="var(--accent-gold)" stroke="none" />
            <path d="M 21 25 L 27 25 L 26 35 L 22 35 Z M 16 35 L 32 35" />
          </g>
        );

      /* === 中平六年 === */
      case '陸衡':
        // Tied Han bamboo slips & vermilion seal
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <rect x="13" y="13" width="5" height="22" rx="1" />
            <rect x="21" y="13" width="5" height="22" rx="1" />
            <rect x="29" y="13" width="5" height="22" rx="1" />
            <line x1="11" y1="18" x2="36" y2="18" stroke="var(--accent-gold)" strokeWidth="1.3" />
            <line x1="11" y1="30" x2="36" y2="30" stroke="var(--accent-gold)" strokeWidth="1.3" />
            <rect x="30" y="29" width="7" height="7" fill="var(--accent-vermilion)" stroke="none" rx="1" opacity="0.85" />
          </g>
        );

      case '沈青梧':
        // Ink bamboo stalk + leaves & counting rod
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 22 36 L 24 12" />
            <path d="M 21 26 L 25 26 M 22 18 L 26 18" strokeWidth="1.8" />
            <path d="M 24 22 Q 32 19 35 14 Q 29 15 24 22 Z" fill="var(--accent-vermilion-soft)" />
            <path d="M 22 25 Q 15 22 12 17 Q 18 18 22 25 Z" fill="var(--accent-vermilion-soft)" />
            <path d="M 24 15 Q 30 12 34 10" stroke="var(--accent-vermilion)" strokeWidth="1.2" />
          </g>
        );

      case '曹操':
        // Xiyuan Xuan-iron waist tally + short straight Han sword
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 15 15 L 27 15 L 27 33 L 21 36 L 15 33 Z" fill="var(--bg-subtle)" />
            <circle cx="21" cy="19" r="1.4" fill="var(--accent-vermilion)" stroke="none" />
            <line x1="18.5" y1="24" x2="23.5" y2="24" stroke="var(--accent-vermilion)" />
            <line x1="19.5" y1="28" x2="22.5" y2="28" stroke="var(--accent-vermilion)" />
            {/* Short Han sword beside tally */}
            <path d="M 33 12 L 33 31 M 30 29 L 36 29 M 33 31 L 33 36" strokeWidth="1.6" />
          </g>
        );

      case '盧植':
        // Unrolled classic scroll + upright brush
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="13" y="16" width="22" height="16" rx="1.5" />
            <line x1="13" y1="14" x2="13" y2="34" stroke="var(--accent-gold)" strokeWidth="2" />
            <line x1="35" y1="14" x2="35" y2="34" stroke="var(--accent-gold)" strokeWidth="2" />
            <line x1="19" y1="20" x2="19" y2="28" strokeWidth="1.1" />
            <line x1="24" y1="20" x2="24" y2="28" strokeWidth="1.1" />
            <line x1="29" y1="20" x2="29" y2="28" stroke="var(--accent-vermilion)" strokeWidth="1.2" />
          </g>
        );

      case '鮑信':
        // Han ring-pommel saber (環首刀)
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 14 34 L 34 14 L 36 17 L 19 34" />
            <circle cx="13.5" cy="34.5" r="2.6" stroke="var(--accent-vermilion)" />
            <path d="M 21 15 L 27 15 L 25 20" stroke="var(--accent-gold)" strokeWidth="1.2" />
          </g>
        );

      case '周伯安':
        // Han bronze crossbow trigger & aiming sight (青銅弩機與望山)
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 13 26 L 35 26" strokeWidth="2" />
            <path d="M 18 14 Q 24 21 18 35" stroke="var(--accent-gold)" strokeWidth="1.6" />
            <path d="M 26 26 L 26 17 L 30 17 L 30 26" stroke="var(--accent-vermilion)" />
            <path d="M 28 26 L 26 33" />
          </g>
        );

      case '任峻':
        // Earthen fort watchtower & grain stalk
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 13 34 L 15 21 L 29 21 L 31 34 Z" />
            <path d="M 13 21 L 13 17 L 17 17 L 17 21 M 20 21 L 20 17 L 24 17 L 24 21 M 27 21 L 27 17 L 31 17 L 31 21" />
            {/* Grain stalk beside fort */}
            <path d="M 35 34 Q 36 22 33 13" stroke="var(--accent-gold)" strokeWidth="1.4" />
            <path d="M 34 17 L 37 15 M 34 21 L 38 19 M 35 25 L 38 23" stroke="var(--accent-vermilion)" strokeWidth="1.2" />
          </g>
        );

      /* === 聖劍鏽死 === */
      case '雷恩':
        // Stuck sword embedded in chunky 2-ton granite altar block
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="24" y1="10" x2="24" y2="25" strokeWidth="1.8" />
            <path d="M 19 16 L 29 16" stroke="var(--accent-gold)" strokeWidth="1.8" />
            <path d="M 14 25 L 34 25 L 36 35 L 12 35 Z" fill="var(--bg-subtle)" />
            <line x1="17" y1="30" x2="31" y2="30" stroke="var(--accent-vermilion)" strokeWidth="1.1" />
          </g>
        );

      case '艾莉絲':
        // Demon crown + tiny dark-iron mask / scorched loaf spark
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 13 28 L 15 16 L 20 22 L 24 13 L 28 22 L 33 16 L 35 28 Z" fill="var(--accent-vermilion-soft)" />
            <line x1="13" y1="31.5" x2="35" y2="31.5" stroke="var(--accent-gold)" strokeWidth="1.6" />
            <circle cx="24" cy="24" r="2" fill="var(--accent-vermilion)" stroke="none" />
          </g>
        );

      case '瑟拉菲娜':
        // Sacred sunburst staff & tiny chisel
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="24" cy="19" r="5" stroke="var(--accent-gold)" />
            <path d="M 24 10 L 24 12 M 24 26 L 24 36 M 15 19 L 17 19 M 31 19 L 33 19" />
            <path d="M 18 13 L 19.5 14.5 M 30 13 L 28.5 14.5" stroke="var(--accent-vermilion)" strokeWidth="1.2" />
          </g>
        );

      case '格林':
        // Wax-sealed appointment envelope + crossed daggers
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="13" y="17" width="22" height="15" rx="1.5" />
            <path d="M 13 18 L 24 25 L 35 18" />
            <circle cx="24" cy="25" r="2.6" fill="var(--accent-vermilion)" stroke="none" />
          </g>
        );

      case '莫爾德':
        // Angry sword-spirit flame wisps around rusty hilt
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 24 12 L 24 35 M 18 20 L 30 20" strokeWidth="1.7" />
            <path d="M 15 26 Q 13 19 18 15 M 33 26 Q 35 19 30 15" stroke="var(--accent-gold)" strokeWidth="1.3" />
            <circle cx="24" cy="12" r="2.2" fill="var(--lantern-glow)" stroke="none" />
          </g>
        );

      case '巴爾托斯':
        // Horned iron helm + blueprint scroll
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 16 29 L 16 20 C 16 15 32 15 32 20 L 32 29 Z" fill="var(--bg-subtle)" />
            <path d="M 16 20 Q 11 16 13 11 M 32 20 Q 37 16 35 11" stroke="var(--accent-vermilion)" strokeWidth="1.5" />
            <line x1="19" y1="23" x2="29" y2="23" strokeWidth="1.8" />
          </g>
        );

      case '費爾南':
        // Crystal abacus frame
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <rect x="13" y="15" width="22" height="18" rx="1.5" />
            <line x1="13" y1="21" x2="35" y2="21" />
            <line x1="19" y1="15" x2="19" y2="33" />
            <line x1="24" y1="15" x2="24" y2="33" />
            <line x1="29" y1="15" x2="29" y2="33" />
            <circle cx="19" cy="26" r="1.8" fill="var(--accent-vermilion)" stroke="none" />
            <circle cx="29" cy="29" r="1.8" fill="var(--accent-gold)" stroke="none" />
          </g>
        );

      case '莫里亞蒂':
        // Round spectacles + skeletal staff tip
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="18.5" cy="24" r="4.5" />
            <circle cx="29.5" cy="24" r="4.5" />
            <line x1="23" y1="24" x2="25" y2="24" />
            <path d="M 18 32 Q 24 36 30 32" stroke="var(--accent-gold)" strokeWidth="1.3" />
          </g>
        );

      case '卡蜜拉':
        // Rose-lance emblem
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="13" y1="35" x2="35" y2="13" strokeWidth="1.7" />
            <path d="M 29 13 L 35 13 L 35 19" />
            <circle cx="22" cy="26" r="4" fill="var(--accent-vermilion-soft)" stroke="var(--accent-vermilion)" />
          </g>
        );

      default:
        // Classic scroll & seal fallback for future characters
        return (
          <g fill="none" stroke="var(--ink-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="15" y="14" width="18" height="20" rx="2" />
            <line x1="20" y1="19" x2="28" y2="19" strokeWidth="1.2" />
            <line x1="20" y1="24" x2="28" y2="24" strokeWidth="1.2" />
            <circle cx="24" cy="29.5" r="2" fill="var(--accent-vermilion)" stroke="none" />
          </g>
        );
    }
  };

  return (
    <span className="character-emblem" aria-hidden="true">
      <svg viewBox="0 0 48 48" width="44" height="44">
        <circle
          cx="24"
          cy="24"
          r="21.5"
          fill="var(--bg-elevated)"
          stroke="var(--border-strong)"
          strokeWidth="1.1"
        />
        <circle
          cx="24"
          cy="24"
          r="18.5"
          fill="none"
          stroke="var(--border-hairline)"
          strokeWidth="0.7"
          strokeDasharray="2 2"
        />
        {renderMotif()}
      </svg>
    </span>
  );
};
