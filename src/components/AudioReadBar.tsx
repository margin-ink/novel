import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Timer,
  Volume2,
  X,
} from 'lucide-react';

interface AudioReadBarProps {
  container: React.RefObject<HTMLElement | null>;
  activeIndex: number;
  chapterTitle: string;
  hasNextChapter: boolean;
  onNextChapter: () => void;
  onClose: () => void;
}

const RATES = [0.85, 1.0, 1.2, 1.45] as const;
type SleepOption = 'off' | 'chapter' | '15' | '30';

function pickChineseVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  return (
    voices.find((v) => /zh[-_]TW/i.test(v.lang)) ||
    voices.find((v) => /zh[-_]HK/i.test(v.lang)) ||
    voices.find((v) => /^zh/i.test(v.lang)) ||
    null
  );
}

export const AudioReadBar: React.FC<AudioReadBarProps> = ({
  container,
  activeIndex,
  chapterTitle,
  hasNextChapter,
  onNextChapter,
  onClose,
}) => {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState<number>(1.0);
  const [sleep, setSleep] = useState<SleepOption>('chapter');
  const [sleepLeftSec, setSleepLeftSec] = useState<number | null>(null);
  const [cursor, setCursor] = useState(0);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('');

  const blocksRef = useRef<HTMLElement[]>([]);
  const rateRef = useRef(rate);
  const sleepRef = useRef(sleep);
  const cancelledRef = useRef(false);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

  rateRef.current = rate;
  sleepRef.current = sleep;

  const clearHighlight = useCallback(() => {
    const root = container.current;
    if (!root) return;
    root.querySelectorAll('[data-speaking="true"]').forEach((el) => {
      el.removeAttribute('data-speaking');
    });
  }, [container]);

  const collectBlocks = useCallback(() => {
    const root = container.current;
    if (!root) return [];
    const page =
      root.querySelector(`[data-index="${activeIndex}"] .literary-prose`) ||
      root.querySelector('.literary-prose');
    if (!page) return [];
    const items = Array.from(page.children).filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement &&
        el.matches('p, blockquote, h3') &&
        (el.textContent || '').trim().length > 0
    );
    blocksRef.current = items;
    setTotal(items.length);
    return items;
  }, [container, activeIndex]);

  useEffect(() => {
    if (!supported) return;
    const loadVoices = () => {
      voiceRef.current = pickChineseVoice(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [supported]);

  const stopSpeech = useCallback(() => {
    cancelledRef.current = true;
    if (supported) {
      window.speechSynthesis.cancel();
    }
    clearHighlight();
    setPlaying(false);
    setPaused(false);
    setStatus('');
  }, [supported, clearHighlight]);

  const speakAt = useCallback(
    (index: number) => {
      if (!supported) return;
      const items = blocksRef.current.length ? blocksRef.current : collectBlocks();
      if (!items.length) {
        setStatus('章節尚未載入完成');
        return;
      }
      if (index < 0) index = 0;
      if (index >= items.length) {
        clearHighlight();
        setPlaying(false);
        setPaused(false);
        if (sleepRef.current === 'chapter') {
          setStatus('本章已朗讀完畢');
        } else if (hasNextChapter) {
          setStatus('正前往下一章…');
          onNextChapter();
        } else {
          setStatus('已朗讀至最新章末');
        }
        return;
      }

      cancelledRef.current = false;
      window.speechSynthesis.cancel();
      clearHighlight();

      const el = items[index];
      el.setAttribute('data-speaking', 'true');
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      setCursor(index);
      setPlaying(true);
      setPaused(false);
      setStatus('');

      const utterance = new SpeechSynthesisUtterance((el.textContent || '').trim());
      utterance.lang = 'zh-TW';
      utterance.rate = rateRef.current;
      if (voiceRef.current) utterance.voice = voiceRef.current;

      utterance.onend = () => {
        if (!cancelledRef.current) {
          speakAt(index + 1);
        }
      };
      utterance.onerror = (ev) => {
        if (ev.error === 'interrupted' || ev.error === 'canceled') return;
        setPlaying(false);
        setStatus('語音播放已暫停');
      };

      window.speechSynthesis.speak(utterance);
    },
    [supported, collectBlocks, clearHighlight, hasNextChapter, onNextChapter]
  );

  // Stop & refresh blocks when chapter changes
  useEffect(() => {
    stopSpeech();
    const timer = window.setTimeout(() => {
      const items = collectBlocks();
      setCursor(0);
      setTotal(items.length);
    }, 150);
    return () => {
      window.clearTimeout(timer);
      stopSpeech();
    };
  }, [activeIndex, collectBlocks, stopSpeech]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleep === '15') setSleepLeftSec(15 * 60);
    else if (sleep === '30') setSleepLeftSec(30 * 60);
    else setSleepLeftSec(null);
  }, [sleep]);

  useEffect(() => {
    if (!playing || paused || sleepLeftSec === null) return;
    if (sleepLeftSec <= 0) {
      stopSpeech();
      setStatus('定時結束，已停止朗讀');
      return;
    }
    const id = window.setTimeout(() => {
      setSleepLeftSec((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [playing, paused, sleepLeftSec, stopSpeech]);

  const handleTogglePlay = () => {
    if (!supported) return;
    if (playing && !paused) {
      window.speechSynthesis.pause();
      setPaused(true);
    } else if (playing && paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    } else {
      collectBlocks();
      speakAt(cursor);
    }
  };

  const cycleRate = () => {
    const idx = RATES.indexOf(rate as (typeof RATES)[number]);
    const next = RATES[(idx + 1) % RATES.length];
    setRate(next);
    rateRef.current = next;
    if (playing && !paused) {
      speakAt(cursor);
    }
  };

  const cycleSleep = () => {
    const order: SleepOption[] = ['chapter', '15', '30', 'off'];
    const next = order[(order.indexOf(sleep) + 1) % order.length];
    setSleep(next);
  };

  const sleepLabel =
    sleep === 'chapter'
      ? '播完本章'
      : sleep === 'off'
        ? '連續'
        : sleepLeftSec !== null
          ? `${Math.ceil(sleepLeftSec / 60)}分`
          : `${sleep}分`;

  return (
    <div className="audio-read-bar" role="region" aria-label="語音聽書控制列">
      <div className="audio-bar-top">
        <div className="audio-bar-title">
          <Volume2 size={15} strokeWidth={1.7} />
          <span>{chapterTitle}</span>
          {total > 0 && (
            <small>
              第 {cursor + 1} / {total} 段
            </small>
          )}
          {status && <small className="audio-bar-status">· {status}</small>}
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="關閉聽書列"
          onClick={() => {
            stopSpeech();
            onClose();
          }}
        >
          <X size={16} strokeWidth={1.7} />
        </button>
      </div>

      {!supported ? (
        <p className="audio-bar-unsupported">目前瀏覽器不支援內建語音朗讀功能。</p>
      ) : (
        <div className="audio-bar-controls">
          <div className="audio-btn-group">
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => speakAt(Math.max(0, cursor - 1))}
              title="上一段"
              aria-label="朗讀上一段"
            >
              <SkipBack size={15} />
            </button>
            <button
              type="button"
              className="btn-primary is-audio-play"
              onClick={handleTogglePlay}
              aria-label={playing && !paused ? '暫停朗讀' : '開始朗讀'}
            >
              {playing && !paused ? <Pause size={15} /> : <Play size={15} />}
              <span>{playing && !paused ? '暫停' : paused ? '繼續' : '朗讀'}</span>
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => speakAt(cursor + 1)}
              title="下一段"
              aria-label="朗讀下一段"
            >
              <SkipForward size={15} />
            </button>
            {playing && (
              <button
                type="button"
                className="toolbar-btn"
                onClick={stopSpeech}
                title="停止"
                aria-label="停止朗讀"
              >
                <Square size={14} />
              </button>
            )}
          </div>

          <div className="audio-btn-group">
            <button
              type="button"
              className="toolbar-btn"
              onClick={cycleRate}
              title="切換朗讀語速"
            >
              {rate.toFixed(2).replace(/0$/, '')}x
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={cycleSleep}
              title="切換定時關閉"
            >
              <Timer size={14} />
              <span>{sleepLabel}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
