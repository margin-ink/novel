import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, X } from 'lucide-react';
import { getBookGlossary, type GlossaryEntry } from '../data/inlineGlossary';

interface LiteraryProseProps {
  content: string;
  firstLineIndent: boolean;
  bookmarkedBlocks: number[];
  bookId?: string;
  inlineNotes?: boolean;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderPlainWithGlossary(
  text: string,
  regex: RegExp | null,
  lookup: Map<string, GlossaryEntry>,
  seen: Set<string>,
  onPick: (entry: GlossaryEntry) => void,
  keyPrefix: string
): React.ReactNode[] {
  if (!regex || !text) return [text];
  const out: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;
  regex.lastIndex = 0;

  while ((match = regex.exec(text)) !== null) {
    const term = match[0];
    if (seen.has(term)) continue;
    const entry = lookup.get(term);
    if (!entry) continue;

    if (match.index > lastIndex) {
      out.push(text.slice(lastIndex, match.index));
    }
    seen.add(term);
    out.push(
      <button
        type="button"
        key={`${keyPrefix}-g-${idx++}`}
        className="prose-term-btn"
        title={`點擊查看「${entry.term}」小註`}
        onClick={(e) => {
          e.stopPropagation();
          onPick(entry);
        }}
      >
        {term}
      </button>
    );
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    out.push(text.slice(lastIndex));
  }
  return out.length ? out : [text];
}

function renderInline(
  text: string,
  glossaryRegex: RegExp | null,
  lookup: Map<string, GlossaryEntry>,
  seen: Set<string>,
  onPick: (entry: GlossaryEntry) => void,
  blockKey: string
): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(
        ...renderPlainWithGlossary(
          text.slice(lastIndex, match.index),
          glossaryRegex,
          lookup,
          seen,
          onPick,
          `${blockKey}-t${keyIdx++}`
        )
      );
    }
    const segment = match[0];
    if (segment.startsWith('**') && segment.endsWith('**')) {
      tokens.push(
        <strong key={`${blockKey}-b-${keyIdx++}`}>
          {renderPlainWithGlossary(
            segment.slice(2, -2),
            glossaryRegex,
            lookup,
            seen,
            onPick,
            `${blockKey}-bi${keyIdx}`
          )}
        </strong>
      );
    } else if (segment.startsWith('*') && segment.endsWith('*')) {
      tokens.push(
        <em key={`${blockKey}-i-${keyIdx++}`}>
          {renderPlainWithGlossary(
            segment.slice(1, -1),
            glossaryRegex,
            lookup,
            seen,
            onPick,
            `${blockKey}-ii${keyIdx}`
          )}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(
      ...renderPlainWithGlossary(
        text.slice(lastIndex),
        glossaryRegex,
        lookup,
        seen,
        onPick,
        `${blockKey}-e${keyIdx++}`
      )
    );
  }
  return tokens;
}

export const LiteraryProse: React.FC<LiteraryProseProps> = ({
  content,
  firstLineIndent,
  bookmarkedBlocks,
  bookId,
  inlineNotes = true,
}) => {
  const [activeNote, setActiveNote] = useState<GlossaryEntry | null>(null);

  useEffect(() => {
    if (!activeNote) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveNote(null);
    };
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest('.glossary-popover, .prose-term-btn')) {
        setActiveNote(null);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('click', onDocClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onDocClick);
    };
  }, [activeNote]);

  useEffect(() => {
    if (!inlineNotes) setActiveNote(null);
  }, [inlineNotes]);

  const { glossaryRegex, lookup } = useMemo(() => {
    const entries = inlineNotes ? getBookGlossary(bookId) : [];
    if (!entries.length) {
      return { glossaryRegex: null, lookup: new Map<string, GlossaryEntry>() };
    }
    const sorted = [...entries].sort((a, b) => b.term.length - a.term.length);
    const map = new Map(sorted.map((item) => [item.term, item]));
    const pattern = sorted.map((item) => escapeRegExp(item.term)).join('|');
    return { glossaryRegex: new RegExp(pattern, 'g'), lookup: map };
  }, [bookId, inlineNotes]);

  const blocks = useMemo(
    () =>
      content
        .replace(/\r\n/g, '\n')
        .split(/\n\s*\n/)
        .map((block) => block.trim())
        .filter(Boolean),
    [content]
  );

  const handlePick = (entry: GlossaryEntry) => {
    setActiveNote((prev) => (prev?.term === entry.term ? null : entry));
  };

  // Fresh per render so only the first occurrence of each term in this chapter gets underlined
  const seen = new Set<string>();

  return (
    <>
      <div className={`literary-prose ${firstLineIndent ? 'is-indented' : ''}`}>
        {blocks.map((block, index) => {
          const bookmarked = bookmarkedBlocks.includes(index) || undefined;
          if (/^(\*{3,}|-{3,})$/.test(block)) {
            return (
              <div className="scene-break" role="separator" aria-label="場景轉場" key={index}>
                <span className="scene-break-line" />
                <span className="scene-break-ornament" aria-hidden="true">
                  ❦
                </span>
                <span className="scene-break-line" />
              </div>
            );
          }

          if (block.startsWith('>')) {
            const quoteLines = block
              .split('\n')
              .map((line) => line.replace(/^>\s?/, '').trim())
              .filter(Boolean);
            return (
              <blockquote className="literary-quote" data-saved-paragraph={bookmarked} key={index}>
                {quoteLines.map((line, lIdx) => (
                  <p key={lIdx}>
                    {renderInline(line, glossaryRegex, lookup, seen, handlePick, `q-${index}-${lIdx}`)}
                  </p>
                ))}
              </blockquote>
            );
          }

          if (block.startsWith('## ')) {
            return (
              <h3 className="prose-subheading" data-saved-paragraph={bookmarked} key={index}>
                {renderInline(block.slice(3).trim(), glossaryRegex, lookup, seen, handlePick, `h-${index}`)}
              </h3>
            );
          }

          const lines = block.split('\n');
          const isDialogue = block.startsWith('「') || block.startsWith('『');

          return (
            <p
              className={isDialogue ? 'prose-dialogue' : 'prose-paragraph'}
              data-saved-paragraph={bookmarked}
              key={index}
            >
              {lines.map((line, lIdx) => (
                <React.Fragment key={lIdx}>
                  {lIdx > 0 && <br />}
                  {renderInline(line, glossaryRegex, lookup, seen, handlePick, `p-${index}-${lIdx}`)}
                </React.Fragment>
              ))}
            </p>
          );
        })}
      </div>

      {activeNote && (
        <aside
          className="glossary-popover"
          role="dialog"
          aria-label={`${activeNote.term} 詞彙小註`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="glossary-popover-head">
            <div className="glossary-popover-title">
              <BookMarked size={15} strokeWidth={1.7} />
              <strong>{activeNote.term}</strong>
              <span className="glossary-popover-cat">{activeNote.category}</span>
            </div>
            <button
              type="button"
              className="icon-btn"
              aria-label="關閉詞彙小註"
              onClick={() => setActiveNote(null)}
            >
              <X size={15} strokeWidth={1.7} />
            </button>
          </div>
          <p className="glossary-popover-body">{activeNote.brief}</p>
        </aside>
      )}
    </>
  );
};
