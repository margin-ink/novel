import { useState } from 'react';
import { Link2, RefreshCw } from 'lucide-react';
import { defaultSyncEndpoint } from '../utils/readingSync';
import type { ReadingSyncController } from './useReadingSync';

export function ReadingSync({ sync }: { sync: ReadingSyncController }) {
  const [address, setAddress] = useState(defaultSyncEndpoint);
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const { session, busy, message, run, disconnect } = sync;

  return (
    <section className="shelf-section" aria-label="裝置同步">
      <p className="shelf-copy">配對後，進度、已讀紀錄、書籤和收藏會在連線時同步。</p>
      {session ? (
        <>
          <p className="shelf-copy">上次同步 {new Date(session.syncedAt).toLocaleString('zh-TW')}</p>
          <div className="shelf-controls">
            <button className="btn-primary" type="button" disabled={busy} onClick={() => { void run(); }}>
              <RefreshCw size={16} /> 立即同步
            </button>
            <button className="btn-secondary" type="button" aria-expanded={showCode} onClick={() => setShowCode(!showCode)}>
              {showCode ? '收起配對碼' : '顯示配對碼'}
            </button>
            <button className="text-link shelf-action" type="button" disabled={busy} onClick={() => {
              disconnect();
              setShowCode(false);
              setCode('');
              setCopyStatus('');
            }}>解除此裝置連線</button>
          </div>
          {showCode && (
            <div className="paper-panel sync-pairing">
              <label>配對碼
                <input readOnly value={session.code} onFocus={e => e.currentTarget.select()} />
              </label>
              <p className="shelf-copy">請只在自己的裝置使用。持有配對碼的人可以讀寫這份閱讀紀錄。</p>
              <button className="text-link shelf-action" type="button" onClick={() => {
                void navigator.clipboard.writeText(session.code)
                  .then(() => setCopyStatus('已複製配對碼'), () => setCopyStatus('請選取上方配對碼後複製'));
              }}>複製配對碼</button>
              <span className="shelf-copy" role="status">{copyStatus}</span>
            </div>
          )}
        </>
      ) : (
        <form className="sync-pairing" onSubmit={e => {
          e.preventDefault();
          void run({ address: address.trim(), code: code.trim() || undefined });
        }}>
          <label>同步服務網址
            <input type="url" value={address} onChange={e => setAddress(e.target.value)} required placeholder="https://…" />
          </label>
          <label>配對碼
            <input type="password" autoComplete="off" value={code} onChange={e => setCode(e.target.value)}
              placeholder="首次使用可留空" />
          </label>
          {!defaultSyncEndpoint && <p className="shelf-copy">請填入書屋提供的同步服務網址。</p>}
          <button className="btn-primary" type="submit" disabled={busy}>
            <Link2 size={16} /> {code.trim() ? '配對此裝置' : '建立同步書架'}
          </button>
        </form>
      )}
      <p className="shelf-status" role="status">{busy ? '正在同步…' : message}</p>
    </section>
  );
}
