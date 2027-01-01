import React from 'react';

interface LiteraryProseProps {
  content: string;
  firstLineIndent: boolean;
  bookmarkedBlocks: number[];
}

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const segment = match[0];
    if (segment.startsWith('**') && segment.endsWith('**')) {
      tokens.push(<strong key={`b-${keyIdx++}`}>{segment.slice(2, -2)}</strong>);
    } else if (segment.startsWith('*') && segment.endsWith('*')) {
      tokens.push(<em key={`i-${keyIdx++}`}>{segment.slice(1, -1)}</em>);
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

export const LiteraryProse: React.FC<LiteraryProseProps> = ({ content, firstLineIndent, bookmarkedBlocks }) => {
  const blocks = content
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  return (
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
                <p key={lIdx}>{renderInline(line)}</p>
              ))}
            </blockquote>
          );
        }

        if (block.startsWith('## ')) {
          return (
            <h3 className="prose-subheading" data-saved-paragraph={bookmarked} key={index}>
              {renderInline(block.slice(3).trim())}
            </h3>
          );
        }

        const lines = block.split('\n');
        const isDialogue = block.startsWith('「') || block.startsWith('『');

        return (
          <p className={isDialogue ? 'prose-dialogue' : 'prose-paragraph'} data-saved-paragraph={bookmarked} key={index}>
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderInline(line)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
};
