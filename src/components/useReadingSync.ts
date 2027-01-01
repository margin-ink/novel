import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { LibraryReadingState } from '../types/novel';
import { DEFAULT_LIBRARY_STATE } from '../utils/storage';
import {
  exchangeReadingState, mergeReadingChanges, newPairingCode, persistSyncSession,
  readSyncSession, sameState, syncEndpoint, validPairingCode,
} from '../utils/readingSync';

export function useReadingSync(readingState: LibraryReadingState, applyState: Dispatch<SetStateAction<LibraryReadingState>>) {
  const [session, setSession] = useState(readSyncSession);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const sessionRef = useRef(session);
  const current = useRef(readingState);
  const running = useRef(false);

  useLayoutEffect(() => { current.current = readingState; }, [readingState]);

  const run = useCallback(async (pair?: { address: string; code?: string }) => {
    if (running.current) return;
    const former = sessionRef.current;
    if (!pair && !former) return;
    if (!navigator.onLine) {
      setMessage('目前離線，連線恢復後會再同步');
      return;
    }

    running.current = true;
    setBusy(true);
    setMessage('');
    try {
      const endpoint = pair ? syncEndpoint(pair.address) : former!.endpoint;
      const code = pair ? (pair.code ?? newPairingCode()) : former!.code;
      if (!validPairingCode(code)) throw new Error('配對碼格式不正確');
      const sent = current.current;
      const mode = pair ? (pair.code ? 'join' : 'create') : 'sync';
      const snapshot = await exchangeReadingState(endpoint, code, pair ? DEFAULT_LIBRARY_STATE : former!.state, sent, mode);
      const next = { ...snapshot, endpoint, code, syncedAt: new Date().toISOString() };
      persistSyncSession(next);
      sessionRef.current = next;
      setSession(next);
      applyState(latest => {
        const merged = mergeReadingChanges(sent, latest, snapshot.state);
        return sameState(latest, merged) ? latest : merged;
      });
    } catch (error) {
      setMessage(error instanceof Error && error.name === 'Error' ? error.message : '同步暫時無法完成，請確認連線後重試');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [applyState]);

  useEffect(() => {
    if (!session || sameState(session.state, readingState)) return;
    const timer = window.setTimeout(() => { void run(); }, 1500);
    return () => window.clearTimeout(timer);
  }, [readingState, run, session]);

  useEffect(() => {
    if (!session?.code) return;
    const poll = () => {
      if (document.visibilityState === 'visible') void run();
    };
    const timer = window.setInterval(poll, 20000);
    window.addEventListener('online', poll);
    document.addEventListener('visibilitychange', poll);
    poll();
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', poll);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [session?.code, run]);

  function disconnect() {
    if (running.current) return;
    try { persistSyncSession(); }
    catch { setMessage('無法移除此裝置的配對資料'); return; }
    sessionRef.current = undefined;
    setSession(undefined);
    setMessage('此裝置已解除連線');
  }

  return { session, busy, message, run, disconnect };
}

export type ReadingSyncController = ReturnType<typeof useReadingSync>;
