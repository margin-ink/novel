import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { BookDataset } from '../types/novel';
import { CharacterEmblem } from './CharacterEmblems';
import { toChineseNumeral } from '../utils/format';

interface StoryGuideProps {
  book: BookDataset;
  through: number;
}

export function StoryGuide({ book, through }: StoryGuideProps) {
  const [view, setView] = useState<'recap' | 'characters'>('recap');
  const [limit, setLimit] = useState(3);
  const recaps = book.chapters.filter(chapter => chapter.chapter <= through && chapter.summary?.trim()).reverse();
  const characters = (book.readerCharacters ?? []).filter(character => character.chapter <= through);

  return (
    <div className="story-guide">
      <div className="settings-tabs" role="group" aria-label="選擇導讀內容">
        <button type="button" onClick={() => setView('recap')} aria-pressed={view === 'recap'}>前情提要</button>
        <button type="button" onClick={() => setView('characters')} aria-pressed={view === 'characters'}>人物誌</button>
      </div>
      <p className="story-guide-scope">
        {through ? `導讀範圍至第${toChineseNumeral(through)}章` : '讀完第一章後，這裡會隨進度更新。'}
      </p>

      {through > 0 && (view === 'recap' ? (
        recaps.length > 0 ? (
          <>
            <ol className="story-guide-list" aria-label="已讀章節提要">
              {recaps.slice(0, limit).map(chapter => (
                <li key={chapter.chapter}>
                  <span className="story-guide-ordinal">第{toChineseNumeral(chapter.chapter)}章</span>
                  <h3>{chapter.title}</h3>
                  <p>{chapter.summary}</p>
                </li>
              ))}
            </ol>
            {limit < recaps.length && (
              <button type="button" className="text-link story-guide-more"
                onClick={() => setLimit(count => count + 3)}>顯示更早的提要</button>
            )}
          </>
        ) : <p className="story-guide-empty">已讀章節暫無提要。</p>
      ) : (
        characters.length > 0 ? (
          <ul className="story-guide-list" aria-label="已讀章節登場人物">
            {characters.map(character => {
              const latest = character.updates.find(update => update.chapter <= through);
              return (
                <li key={character.name} className="story-guide-char-item">
                  <div className="story-guide-char-row">
                    <CharacterEmblem name={character.name} />
                    <div className="story-guide-char-body">
                      <span className="story-guide-ordinal">第{toChineseNumeral(character.chapter)}章登場</span>
                      <h3>{character.name}</h3>
                      {character.identity && <p>{character.identity}</p>}
                      {latest && (
                        <p className="story-guide-update">
                          <span className="story-guide-ordinal">第{toChineseNumeral(latest.chapter)}章近況</span>
                          {latest.text}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <p className="story-guide-empty">已讀章節暫無人物條目。</p>
      ))}
    </div>
  );
}

export function StoryGuideDialog({ book, through, close }: StoryGuideProps & { close: () => void }) {
  const panel = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = panel.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={panel} className="reader-settings-panel story-guide-dialog" aria-labelledby="story-guide-title"
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === panel.current) close(); }}>
      <div className="settings-sheet">
        <header className="story-guide-header">
          <div>
            <span className="story-guide-ordinal">{book.novel.title.split('：')[0]}</span>
            <h2 id="story-guide-title">閱讀導讀</h2>
          </div>
          <button type="button" className="toolbar-btn" aria-label="關閉導讀" autoFocus onClick={close}>
            <X size={19} strokeWidth={1.7} />
          </button>
        </header>
        <StoryGuide book={book} through={through} />
      </div>
    </dialog>
  );
}
