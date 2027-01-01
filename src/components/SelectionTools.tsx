import { useEffect, useState, type RefObject } from 'react';
import { Bookmark, Quote } from 'lucide-react';
import type { ReadingMark } from '../types/novel';
import { blockAnchor, QUOTE_LIMIT } from '../utils/readingMarks';

interface Props {
  body: RefObject<HTMLDivElement | null>;
  chapter: number;
  save: (mark: ReadingMark) => void;
}

interface SelectedPassage {
  block: number;
  anchor: string;
  paragraph: string;
  quote: string;
}

export function SelectionTools({ body, chapter, save }: Props) {
  const [selected, setSelected] = useState<SelectedPassage | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const onSelection = () => {
      const selection = window.getSelection();
      const prose = body.current?.querySelector('.literary-prose');
      if (!selection?.rangeCount || selection.isCollapsed || !prose) {
        setSelected(null);
        return;
      }
      const range = selection.getRangeAt(0);
      if (!prose.contains(range.startContainer) || !prose.contains(range.endContainer)) {
        setSelected(null);
        return;
      }

      const blocks = Array.from(prose.children);
      const block = blocks.findIndex(element => element.contains(range.startContainer));
      const quote = selection.toString().trim();
      const element = blocks[block];
      const anchor = element && blockAnchor(element);
      setSelected(quote && anchor && !element.matches('.scene-break')
        ? { block, anchor, quote, paragraph: (element.textContent ?? '').trim().slice(0, 140) }
        : null);
    };
    document.addEventListener('selectionchange', onSelection);
    return () => document.removeEventListener('selectionchange', onSelection);
  }, [body]);

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => setMessage(''), 2400);
    return () => window.clearTimeout(timeout);
  }, [message]);

  function add(kind: ReadingMark['kind']) {
    if (!selected) return;
    save({
      kind,
      chapter,
      block: selected.block,
      anchor: selected.anchor,
      text: kind === 'quote' ? selected.quote : selected.paragraph,
    });
    window.getSelection()?.removeAllRanges();
    setSelected(null);
    setMessage(kind === 'quote' ? '已收藏佳句' : '已加段落書籤');
  }

  return (
    <>
      {selected && (
        <div className="selection-tools" role="group" aria-label="收藏選取的文字">
          <button type="button" className="toolbar-btn" disabled={selected.quote.length > QUOTE_LIMIT}
            onPointerDown={event => event.preventDefault()} onClick={() => add('quote')}>
            <Quote size={16} /> 收藏佳句
          </button>
          <button type="button" className="toolbar-btn"
            onPointerDown={event => event.preventDefault()} onClick={() => add('paragraph')}>
            <Bookmark size={16} /> 加段落書籤
          </button>
          {selected.quote.length > QUOTE_LIMIT && <small>佳句請選取 500 字以內</small>}
        </div>
      )}
      <span className={message ? 'reading-notice' : 'reading-notice is-empty'} role="status">{message}</span>
    </>
  );
}
