import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { ReaderPreferences } from '../types/novel';
import { DEFAULT_PREFERENCES } from '../utils/storage';

interface Props {
  preferences: ReaderPreferences;
  update: (patch: Partial<ReaderPreferences>) => void;
  close: () => void;
  awakeStatus: string;
}

export function useScreenAwake(enabled: boolean) {
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!enabled) { setStatus(''); return; }
    if (!navigator.wakeLock) { setStatus('此瀏覽器不支援螢幕常亮'); return; }
    let disposed = false;
    let lock: WakeLockSentinel | undefined;
    async function acquire() {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        const current = await navigator.wakeLock.request('screen');
        if (disposed) { void current.release(); return; }
        lock = current;
        setStatus('閱讀時保持螢幕開啟');
        current.addEventListener('release', () => {
          if (!disposed && lock === current) setStatus('系統已暫停常亮');
        });
      } catch {
        if (!disposed) setStatus('裝置目前無法保持常亮');
      }
    }
    void acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release();
    };
  }, [enabled]);
  return status;
}

export function ReaderSettings({ preferences: p, update, close, awakeStatus }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState('排版');
  useEffect(() => {
    const dialog = panel.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function choices<K extends keyof ReaderPreferences>(
    label: string, key: K, options: [ReaderPreferences[K], string][]
  ) {
    return (
      <div className="settings-row" role="group" aria-label={label}>
        <span className="settings-label">{label}</span>
        <div className="settings-segmented">
          {options.map(([value, name]) => (
            <button type="button" key={name} aria-pressed={p[key] === value}
              className={`seg-btn${p[key] === value ? ' is-active' : ''}`}
              onClick={() => update({ [key]: value })}>{name}</button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <dialog ref={panel} className="reader-settings-panel" aria-label="閱讀排版設定"
      onCancel={close} onClick={e => { if (e.target === panel.current) close(); }}>
      <div className="settings-sheet">
        <div className="settings-tabs">
          {['排版', '間距', '紙色', '操作'].map(name => (
            <button type="button" key={name} onClick={() => setTab(name)}
              aria-pressed={name === tab}>{name}</button>
          ))}
        </div>
        {tab === '排版' && <>
          {choices('字體', 'fontFamily', [['serif', '溫潤明體'], ['sans', '清爽黑體']])}
          {choices('字級大小', 'fontSize', [[17, '精巧'], [19, '適中'], [21, '偏大'], [23, '特大']])}
          {choices('字重', 'weight', [[400, '一般'], [500, '中等'], [600, '較粗']])}
          {choices('首行縮排', 'firstLineIndent', [[true, '兩字'], [false, '不縮排']])}
          {choices('文字方向', 'vertical', [[false, '橫排'], [true, '繁體直排']])}
          {choices('典故小註', 'inlineNotes', [[true, '顯示'], [false, '隱藏']])}
        </>}
        {tab === '間距' && <>
          {choices('行距', 'lineHeight', [[1.85, '緊緻'], [2.05, '舒展'], [2.25, '寬裕']])}
          {choices('段落間距', 'paragraphGap', [[0.75, '緊湊'], [1.25, '標準'], [1.75, '寬鬆']])}
          {choices('字距', 'tracking', [[0, '緊密'], [0.03, '標準'], [0.07, '舒展']])}
          {choices('左右邊距', 'margin', [[16, '小'], [24, '中'], [32, '大']])}
          {choices('寬螢幕欄寬', 'column', [[600, '窄版'], [710, '標準'], [840, '寬版']])}
        </>}
        {tab === '紙色' && <>
          {choices('紙色主題', 'theme', [['paper', '日間宣紙'], ['sepia', '護眼古卷'], ['night', '深夜書房']])}
          {p.theme === 'night' && choices('夜間底色', 'nightTone', [['warm', '暖黑'], ['black', '純黑'], ['gray', '深灰']])}
          {choices('紙張紋理', 'texture', [[true, '保留'], [false, '關閉']])}
        </>}
        {tab === '操作' && <>
          {!p.vertical && choices('閱讀版式', 'layout', [['scroll', '上下捲動'], ['pages', '左右分頁']])}
          {!p.vertical && p.layout === 'scroll' && choices('連續閱讀', 'continuous', [[false, '逐章閱讀'], [true, '自動接續下一章']])}
          {!p.vertical && choices('單手操作', 'turn', [['scroll', '標準'], ['right', '右手'], ['left', '左手']])}
          <p className="settings-help">
            {p.vertical
              ? '繁體直排模式由右向左滑動或滾動滑鼠滾輪閱讀。'
              : p.layout === 'pages'
                ? '可左右滑動、點擊頁邊，或按左右方向鍵翻頁。'
                : p.turn === 'scroll'
                  ? '上下捲動閱讀，輕點正文喚回工具列。'
                  : `輕點${p.turn === 'right' ? '右' : '左'}側前進一頁，另一側退回。點中央切換工具列，也可左右滑動翻頁。`}
          </p>
          {choices('螢幕常亮', 'keepAwake', [[false, '關閉'], [true, '開啟']])}
          {awakeStatus && <span className="settings-help" role="status">{awakeStatus}</span>}
        </>}
        <div className="settings-footer">
          <button type="button" className="text-link" onClick={() => update(DEFAULT_PREFERENCES)}>
            <RotateCcw size={14} /> 恢復預設
          </button>
          <button type="button" className="text-link" onClick={close}>完成</button>
        </div>
      </div>
    </dialog>
  );
}
