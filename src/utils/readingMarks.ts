import type { ReadingMark } from '../types/novel';

export const QUOTE_LIMIT = 500;
export const ANCHOR_LIMIT = 100;

export function markKey(mark: ReadingMark) {
  return JSON.stringify([mark.kind, mark.chapter, mark.block, mark.kind === 'quote' ? mark.text : '']);
}

function normalize(text: string | null) {
  return (text ?? '').replace(/\s+/g, '');
}

export function blockAnchor(element: Element) {
  return normalize(element.textContent).slice(0, ANCHOR_LIMIT);
}

export function findMarkedBlock(prose: Element, mark: ReadingMark) {
  const blocks = Array.from(prose.children);
  const indexed = blocks[mark.block];
  if (indexed && blockAnchor(indexed) === mark.anchor) return indexed;

  const matching = blocks.filter(block => blockAnchor(block) === mark.anchor);
  if (matching.length === 1) return matching[0];
  if (mark.kind === 'quote') {
    const phrase = normalize(mark.text);
    const quoting = blocks.filter(block => normalize(block.textContent).includes(phrase));
    if (quoting.length === 1) return quoting[0];
  }
  return indexed ?? prose;
}
