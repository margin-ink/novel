import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bookmark, Download, Quote, Upload } from 'lucide-react';
import type { BookDataset, LibraryReadingState, ReaderPreferences, ReadingMark } from '../types/novel';
import { chapterKey, downloadChapter, getDownloads, prepareOffline, removeDownload, supportsOffline } from '../utils/offline';
import { exportReadingBackup, readBackup } from '../utils/readingBackup';
import { markKey } from '../utils/readingMarks';
import { getBookProgress } from '../utils/storage';
import { ReadingSync } from './ReadingSync';
import type { ReadingSyncController } from './useReadingSync';

interface Props {
  sync: ReadingSyncController;
  books: BookDataset[];
  readingState: LibraryReadingState;
  preferences: ReaderPreferences;
  openChapter: (bookId: string, chapter: number) => void;
  openMark: (bookId: string, mark: ReadingMark) => void;
  removeMark: (bookId: string, mark: ReadingMark) => void;
  importBackup: (state: LibraryReadingState, preferences?: ReaderPreferences) => void;
}

const tabs = ['離線閱讀', '收藏與書籤', '閱讀備份', '裝置同步'] as const;

export function PortableShelf(props: Props) {
  const [tab, setTab] = useState<typeof tabs[number]>('離線閱讀');

  return (
    <main className="page-container portable-shelf">
      <h1 className="section-title-lg">隨身書架</h1>
      <div className="settings-tabs" role="group" aria-label="隨身書架功能">
        {tabs.map(label => <button type="button" key={label} onClick={() => setTab(label)}
          aria-pressed={tab === label}>{label}</button>)}
      </div>
      <div hidden={tab !== '離線閱讀'}><OfflineBooks books={props.books} openChapter={props.openChapter} /></div>
      {tab === '收藏與書籤' && <SavedPassages {...props} />}
      {tab === '裝置同步' && <ReadingSync sync={props.sync} />}
      {tab === '閱讀備份' && <ReadingBackup {...props} />}
    </main>
  );
}

function OfflineBooks({ books, openChapter }: Pick<Props, 'books' | 'openChapter'>) {
  const [online, setOnline] = useState(navigator.onLine);
  const [available, setAvailable] = useState(false);
  const [retry, setRetry] = useState(0);
  const [downloads, setDownloads] = useState<Set<string>>(new Set());
  const [downloadedOnly, setDownloadedOnly] = useState(!navigator.onLine);
  const [bookId, setBookId] = useState('all');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
      if (!navigator.onLine) setDownloadedOnly(true);
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    if (!supportsOffline) return;
    let live = true;
    void getDownloads().then(items => { if (live) setDownloads(items); })
      .catch(() => { if (live) setMessage('瀏覽器目前無法讀取離線儲存'); });
    const timeout = window.setTimeout(() => {
      if (live) setMessage('離線書架準備逾時，請確認連線後重試');
    }, 12000);
    void prepareOffline()?.then(() => {
      if (live) {
        window.clearTimeout(timeout);
        setAvailable(true);
        setMessage('');
      }
    }).catch(() => {
      if (live) {
        window.clearTimeout(timeout);
        setMessage('無法啟用離線閱讀');
      }
    });
    return () => { live = false; window.clearTimeout(timeout); };
  }, [retry]);

  const chapters = books
    .filter(book => bookId === 'all' || bookId === book.id)
    .flatMap(book => book.chapters.map(chapter => ({
      book, chapter, saved: downloads.has(chapterKey(book.id, chapter.chapter)),
    })));
  const visible = downloadedOnly ? chapters.filter(entry => entry.saved) : chapters;
  const pending = chapters.filter(entry => !entry.saved);
  const refresh = async () => setDownloads(await getDownloads());

  async function download(entries: typeof chapters) {
    if (!available || busy || !online) return;
    setBusy(true);
    let completed = 0;
    let failed = 0;
    try {
      for (const { book, chapter } of entries) {
        setMessage(`下載中 ${completed + failed + 1} / ${entries.length}`);
        try {
          await downloadChapter(book.id, chapter.chapter);
          completed++;
        } catch {
          failed++;
          if (!navigator.onLine) break;
        }
      }
      await refresh();
      setMessage(failed
        ? `已下載 ${completed} 章，${entries.length - completed} 章待重試`
        : `已下載 ${completed} 章，可離線閱讀`);
    } catch {
      setMessage('無法讀取下載結果，請確認瀏覽器儲存空間');
    } finally {
      setBusy(false);
    }
  }

  async function remove(book: string, chapter: number) {
    setBusy(true);
    try {
      await removeDownload(book, chapter);
      await refresh();
      setMessage('已移除離線章節');
    } catch {
      setMessage('無法移除此章的離線資料');
    } finally {
      setBusy(false);
    }
  }

  if (!supportsOffline) {
    return <p className="shelf-copy">離線下載適用於 HTTPS 正式版和支援離線儲存的瀏覽器。</p>;
  }

  return (
    <section className="shelf-section" aria-label="已發布章節">
      <p className="shelf-copy">
        {online ? '先下載想讀的章節，斷線後可回到隨身書架繼續閱讀。' : '目前離線，可閱讀此瀏覽器已下載的章節。'}
      </p>
      <div className="shelf-controls">
        <label>作品
          <select value={bookId} onChange={event => setBookId(event.target.value)}>
            <option value="all">全部作品</option>
            {books.map(book => <option key={book.id} value={book.id}>{book.novel.title.split('：')[0]}</option>)}
          </select>
        </label>
        <label><input type="checkbox" checked={downloadedOnly} onChange={event => setDownloadedOnly(event.target.checked)} /> 只顯示已下載</label>
        {bookId !== 'all' && !downloadedOnly && pending.length > 0 && (
          <button className="btn-secondary is-sm" type="button" disabled={busy || !online || !available}
            onClick={() => { void download(pending); }}>下載本書未下載的 {pending.length} 章</button>
        )}
      </div>
      <p className="shelf-status" role="status">{message || (!available && online ? '正在準備離線書架…' : '')}</p>
      {!available && message && online && (
        <button type="button" className="text-link shelf-action" onClick={() => { setMessage(''); setRetry(value => value + 1); }}>重新準備</button>
      )}
      <ul className="portable-list" aria-label="離線章節">
        {visible.map(entry => {
          const { book, chapter, saved } = entry;
          return (
            <li key={chapterKey(book.id, chapter.chapter)}>
              <button type="button" className="shelf-entry" disabled={!online && !saved}
                onClick={() => openChapter(book.id, chapter.chapter)}>
                <small>{book.novel.title.split('：')[0]} · 第{chapter.chapter}章{saved && ' · 已下載'}</small>
                <span>{chapter.title}</span>
              </button>
              {saved ? (
                <button className="text-link shelf-action" type="button" disabled={busy}
                  aria-label={`移除離線章節 ${chapter.title}`}
                  onClick={() => { void remove(book.id, chapter.chapter); }}>移除</button>
              ) : (
                <button className="toolbar-btn" type="button" disabled={busy || !online || !available}
                  title="下載章節" aria-label={`下載 ${chapter.title}`}
                  onClick={() => { void download([entry]); }}><Download size={18} /></button>
              )}
            </li>
          );
        })}
      </ul>
      {!visible.length && <p className="shelf-copy">這裡還沒有已下載的章節。</p>}
    </section>
  );
}

function SavedPassages({ books, readingState, openMark, removeMark }: Props) {
  const [filter, setFilter] = useState<'all' | ReadingMark['kind']>('all');
  const entries = books.flatMap(book => (getBookProgress(readingState, book.id).marks ?? [])
    .slice().reverse().filter(mark => filter === 'all' || mark.kind === filter)
    .map(mark => ({ book, mark, chapter: book.chapters.find(item => item.chapter === mark.chapter) })));

  return (
    <section className="shelf-section" aria-label="收藏清單">
      <div className="catalog-options">
        {(['all', 'quote', 'paragraph'] as const).map(item => (
          <button key={item} type="button" aria-pressed={filter === item}
            onClick={() => setFilter(item)}>{item === 'all' ? '全部' : item === 'quote' ? '佳句' : '段落書籤'}</button>
        ))}
      </div>
      {entries.length === 0 && <p className="shelf-copy">在正文選取文字，就能收藏佳句或為該段加上書籤。</p>}
      <ul className="portable-list" aria-label="已收藏的段落">
        {entries.map(({ book, mark, chapter }) => (
          <li key={book.id + markKey(mark)}>
            <button className="shelf-entry" type="button" disabled={!chapter} onClick={() => openMark(book.id, mark)}>
              <small>
                {mark.kind === 'quote' ? <Quote size={13} aria-label="佳句" /> : <Bookmark size={13} aria-label="段落書籤" />}
                {book.novel.title.split('：')[0]} · 第{mark.chapter}章
                {!chapter && ' · 章節尚未提供'}
              </small>
              <span>{mark.text}</span>
            </button>
            <button className="text-link shelf-action" type="button"
              onClick={() => removeMark(book.id, mark)}>移除</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReadingBackup({ readingState, preferences, importBackup }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Awaited<ReturnType<typeof readBackup>>>();
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [withPreferences, setWithPreferences] = useState(false);
  const bookRecords = Object.values(pending?.state.byBook ?? {});

  async function checkFile(file?: File) {
    if (!file) return;
    setLoading(true);
    setPending(undefined);
    setMessage('');
    try { setPending(await readBackup(file)); }
    catch (error) { setMessage(error instanceof Error ? error.message : '無法讀取備份'); }
    finally { setLoading(false); }
  }

  return (
    <section className="shelf-section" aria-label="備份與匯入">
      <p className="shelf-copy">備份包含閱讀位置、已讀章節、書籤、佳句與排版設定。離線章節存放在目前的瀏覽器。</p>
      <div className="shelf-controls">
        <button type="button" className="btn-primary"
          onClick={() => exportReadingBackup(readingState, preferences)}><Download size={16} /> 匯出 JSON</button>
        <button type="button" className="btn-secondary" disabled={loading}
          onClick={() => fileInput.current?.click()}><Upload size={16} /> 選擇備份檔</button>
        <input ref={fileInput} hidden type="file" accept=".json,application/json" aria-label="閱讀備份檔"
          onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            void checkFile(file);
          }} />
      </div>
      {pending && (
        <div className="paper-panel backup-preview">
          <h2 className="panel-title">匯入預覽</h2>
          <p>{bookRecords.length} 部作品 · {bookRecords.reduce((total, item) => total + item.readChapters.length, 0)} 章已讀
            · {bookRecords.reduce((total, item) => total + item.bookmarks.length + (item.marks?.length ?? 0), 0)} 筆書籤與收藏</p>
          <p>合併已讀紀錄、書籤與收藏，保留本機已有的續讀位置。</p>
          {pending.preferences && (
            <label><input type="checkbox" checked={withPreferences}
              onChange={event => setWithPreferences(event.target.checked)} /> 套用備份的排版設定</label>
          )}
          <div className="shelf-controls">
            <button type="button" className="btn-primary"
              onClick={() => {
                try {
                  importBackup(pending.state, withPreferences ? pending.preferences : undefined);
                  setPending(undefined);
                  setWithPreferences(false);
                  setMessage('閱讀紀錄已匯入');
                } catch { setMessage('無法儲存匯入的資料，請檢查瀏覽器儲存空間'); }
              }}>合併匯入 <ArrowRight size={15} /></button>
            <button type="button" className="toolbar-btn" onClick={() => setPending(undefined)}>取消</button>
          </div>
        </div>
      )}
      <p className="shelf-status" role="status">{loading ? '正在檢查備份…' : message}</p>
    </section>
  );
}
