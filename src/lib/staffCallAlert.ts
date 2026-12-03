import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { FnbStaffCallRecord } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

export const STAFF_CALLS_STORAGE_KEY = 'app_fnb_staff_calls';
export const STAFF_CALLS_CHANNEL = 'np_fnb_staff_calls_sync';
export const STAFF_CALLS_EVENT = 'fnb_staff_calls_updated';
const STAFF_CALLS_FIRESTORE_DOC = 'fnb_staff_calls';

const ACK_STORAGE_KEY = 'fnb_ack_staff_call_alerts_v1';
const ACK_CHANGE_EVENT = 'fnb_staff_call_alert_ack_changed';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export async function playStaffCallChime(): Promise<boolean> {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') return false;

    const now = ctx.currentTime;
    // Crisp 4-note service bell chime (A5 -> C#6 -> E6 -> A6)
    const notes = [
      { freq: 880.0, start: 0, dur: 0.14 },
      { freq: 1108.73, start: 0.12, dur: 0.14 },
      { freq: 1318.51, start: 0.24, dur: 0.16 },
      { freq: 1760.0, start: 0.38, dur: 0.3 },
    ];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.24, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    });

    return true;
  } catch {
    return false;
  }
}

export function buildPendingStaffCallsSpeechText(calls: FnbStaffCallRecord[]): string {
  if (calls.length === 0) return '';

  const intro =
    calls.length === 1
      ? 'Thông báo gọi phục vụ.'
      : `Thông báo có ${calls.length} bàn đang gọi phục vụ.`;

  const details = calls.slice(0, 3).map((c) => {
    const tableLabel = c.tableName || 'Tại bàn';
    const staffPart = c.assignedStaffName
      ? `Nhân viên ${c.assignedStaffName} vui lòng ra ${tableLabel}`
      : `Khách tại ${tableLabel} đang gọi nhân viên phục vụ`;
    const notePart = c.note ? `. Nội dung: ${c.note}` : '';
    return `${staffPart}${notePart}`;
  });

  const extra =
    calls.length > 3 ? ` Và còn ${calls.length - 3} bàn khác đang gọi phục vụ.` : '';

  return `${intro} ${details.join('. ')}.${extra}`;
}

export function loadLocalStaffCalls(): FnbStaffCallRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STAFF_CALLS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FnbStaffCallRecord[]) : [];
  } catch {
    return [];
  }
}

function logStaffCallFirestoreWarning(error: unknown, op: OperationType, path: string) {
  try {
    handleFirestoreError(error, op, path);
  } catch (structuredErr) {
    console.warn('[Staff Call Firestore sync]', structuredErr);
  }
}

function broadcastLocalStaffCalls(calls: FnbStaffCallRecord[]) {
  if (typeof window === 'undefined') return;
  const trimmed = calls.slice(0, 60);
  try {
    localStorage.setItem(STAFF_CALLS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }

  try {
    window.dispatchEvent(new CustomEvent(STAFF_CALLS_EVENT, { detail: trimmed }));
  } catch {
    // ignore event errors
  }

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(STAFF_CALLS_CHANNEL);
      bc.postMessage({ type: 'SYNC_STAFF_CALLS', calls: trimmed });
      bc.close();
    } catch {
      // ignore broadcast errors
    }
  }
}

export async function publishStaffCallsUpdate(calls: FnbStaffCallRecord[]): Promise<void> {
  const sanitized = calls.slice(0, 60).map((c) => {
    const clean: Record<string, unknown> = {
      id: c.id,
      callNumber: c.callNumber,
      tableId: c.tableId,
      tableName: c.tableName,
      status: c.status,
      createdAt: c.createdAt,
      createdAtMs: c.createdAtMs,
    };
    if (c.assignedStaffId) clean.assignedStaffId = c.assignedStaffId;
    if (c.assignedStaffName) clean.assignedStaffName = c.assignedStaffName;
    if (c.customerName) clean.customerName = c.customerName;
    if (c.note) clean.note = c.note;
    if (c.handledAt) clean.handledAt = c.handledAt;
    if (c.handledBy) clean.handledBy = c.handledBy;
    return clean;
  });

  broadcastLocalStaffCalls(calls);

  const path = `app_state/${STAFF_CALLS_FIRESTORE_DOC}`;
  try {
    await setDoc(doc(db, 'app_state', STAFF_CALLS_FIRESTORE_DOC), {
      calls: sanitized,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    logStaffCallFirestoreWarning(err, OperationType.WRITE, path);
  }
}

export function subscribeStaffCalls(
  onUpdate: (calls: FnbStaffCallRecord[]) => void
): () => void {
  const handleLocalStorage = (e: StorageEvent) => {
    if (e.key === STAFF_CALLS_STORAGE_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        if (Array.isArray(parsed)) {
          onUpdate(parsed as FnbStaffCallRecord[]);
        }
      } catch {
        // ignore parse errors
      }
    }
  };

  const handleCustomEvent = (e: Event) => {
    const detail = (e as CustomEvent<FnbStaffCallRecord[] | undefined>).detail;
    if (Array.isArray(detail)) {
      onUpdate(detail);
    }
  };

  let bc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(STAFF_CALLS_CHANNEL);
      bc.onmessage = (ev) => {
        if (ev.data?.type === 'SYNC_STAFF_CALLS' && Array.isArray(ev.data.calls)) {
          onUpdate(ev.data.calls as FnbStaffCallRecord[]);
        }
      };
    } catch {
      bc = null;
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleLocalStorage);
    window.addEventListener(STAFF_CALLS_EVENT, handleCustomEvent);
  }

  const path = `app_state/${STAFF_CALLS_FIRESTORE_DOC}`;
  const unsubFirestore = onSnapshot(
    doc(db, 'app_state', STAFF_CALLS_FIRESTORE_DOC),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (data && Array.isArray(data.calls)) {
        const remoteCalls = data.calls as FnbStaffCallRecord[];
        broadcastLocalStaffCalls(remoteCalls);
        onUpdate(remoteCalls);
      }
    },
    (err) => {
      logStaffCallFirestoreWarning(err, OperationType.GET, path);
    }
  );

  return () => {
    unsubFirestore();
    if (bc) {
      try {
        bc.close();
      } catch {
        // ignore
      }
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleLocalStorage);
      window.removeEventListener(STAFF_CALLS_EVENT, handleCustomEvent);
    }
  };
}

export function loadAcknowledgedStaffCallAlertIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveAcknowledgedStaffCallAlertIds(ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = Array.from(new Set(ids)).slice(-100);
    localStorage.setItem(ACK_STORAGE_KEY, JSON.stringify(trimmed));
    window.dispatchEvent(new CustomEvent(ACK_CHANGE_EVENT, { detail: trimmed }));
  } catch {
    // ignore storage errors
  }
}

function pickVietnameseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return null;
  return (
    voices.find((v) => v.lang.toLowerCase() === 'vi-vn') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ||
    null
  );
}

export function stopAllStaffCallAudio() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function useStaffCallAudioAlert(calls: FnbStaffCallRecord[], enabled = true) {
  const [acknowledgedIds, setAcknowledgedIds] = useState<string[]>(() =>
    loadAcknowledgedStaffCallAlertIds()
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioNeedsInteraction, setAudioNeedsInteraction] = useState(false);

  const repeatTimerRef = useRef<number | null>(null);
  const speakDelayTimerRef = useRef<number | null>(null);
  const activeSessionRef = useRef(0);

  useEffect(() => {
    const handleSync = () => {
      setAcknowledgedIds(loadAcknowledgedStaffCallAlertIds());
    };
    window.addEventListener(ACK_CHANGE_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(ACK_CHANGE_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const pendingCalls = useMemo(
    () => calls.filter((c) => c.status === 'PENDING'),
    [calls]
  );

  const unacknowledgedCalls = useMemo(
    () => pendingCalls.filter((c) => !acknowledgedIds.includes(c.id)),
    [pendingCalls, acknowledgedIds]
  );

  const clearTimers = useCallback(() => {
    if (repeatTimerRef.current !== null) {
      window.clearTimeout(repeatTimerRef.current);
      repeatTimerRef.current = null;
    }
    if (speakDelayTimerRef.current !== null) {
      window.clearTimeout(speakDelayTimerRef.current);
      speakDelayTimerRef.current = null;
    }
  }, []);

  const stopAlertNow = useCallback(() => {
    activeSessionRef.current += 1;
    clearTimers();
    stopAllStaffCallAudio();
    setIsSpeaking(false);
  }, [clearTimers]);

  const speakCallsOnce = useCallback(
    async (targetCalls: FnbStaffCallRecord[], repeatAfterDone: boolean) => {
      if (targetCalls.length === 0) return;

      const sessionId = ++activeSessionRef.current;
      clearTimers();

      const chimePlayed = await playStaffCallChime();
      if (activeSessionRef.current !== sessionId) return;

      if (!chimePlayed) {
        setAudioNeedsInteraction(true);
      } else {
        setAudioNeedsInteraction(false);
      }

      const speechText = buildPendingStaffCallsSpeechText(targetCalls);
      const canUseSpeech =
        typeof window !== 'undefined' && 'speechSynthesis' in window && Boolean(speechText);

      const scheduleNextRepeat = () => {
        if (!repeatAfterDone || activeSessionRef.current !== sessionId) return;
        repeatTimerRef.current = window.setTimeout(() => {
          if (activeSessionRef.current === sessionId) {
            void speakCallsOnce(targetCalls, true);
          }
        }, 6500);
      };

      if (!canUseSpeech) {
        setIsSpeaking(true);
        speakDelayTimerRef.current = window.setTimeout(() => {
          if (activeSessionRef.current === sessionId) {
            setIsSpeaking(false);
            scheduleNextRepeat();
          }
        }, 1200);
        return;
      }

      speakDelayTimerRef.current = window.setTimeout(() => {
        if (activeSessionRef.current !== sessionId) return;
        try {
          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
          const utterance = new SpeechSynthesisUtterance(speechText);
          utterance.lang = 'vi-VN';
          utterance.rate = 1.0;
          utterance.pitch = 1.0;
          utterance.volume = 1.0;
          const viVoice = pickVietnameseVoice();
          if (viVoice) {
            utterance.voice = viVoice;
          }

          setIsSpeaking(true);

          utterance.onend = () => {
            if (activeSessionRef.current !== sessionId) return;
            setIsSpeaking(false);
            setAudioNeedsInteraction(false);
            scheduleNextRepeat();
          };

          utterance.onerror = (ev) => {
            if (activeSessionRef.current !== sessionId) return;
            setIsSpeaking(false);
            if (ev?.error === 'not-allowed') {
              setAudioNeedsInteraction(true);
            }
            scheduleNextRepeat();
          };

          window.speechSynthesis.speak(utterance);
        } catch {
          setIsSpeaking(false);
          scheduleNextRepeat();
        }
      }, 520);
    },
    [clearTimers]
  );

  const unackSignature = useMemo(
    () => unacknowledgedCalls.map((c) => c.id).join('|'),
    [unacknowledgedCalls]
  );

  useEffect(() => {
    if (!enabled || unacknowledgedCalls.length === 0) {
      stopAlertNow();
      setAudioNeedsInteraction(false);
      return;
    }

    void speakCallsOnce(unacknowledgedCalls, true);

    return () => {
      stopAlertNow();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, unackSignature]);

  useEffect(() => {
    if (!enabled || !audioNeedsInteraction || unacknowledgedCalls.length === 0) return;

    const handleUserGesture = () => {
      setAudioNeedsInteraction(false);
      void speakCallsOnce(unacknowledgedCalls, true);
    };

    window.addEventListener('pointerdown', handleUserGesture, { once: true });
    window.addEventListener('keydown', handleUserGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
    };
  }, [enabled, audioNeedsInteraction, unacknowledgedCalls, speakCallsOnce]);

  const confirmAndMuteAll = useCallback(() => {
    stopAlertNow();
    setAudioNeedsInteraction(false);
    const allPendingIds = pendingCalls.map((c) => c.id);
    if (allPendingIds.length === 0) return;
    const next = Array.from(new Set([...loadAcknowledgedStaffCallAlertIds(), ...allPendingIds]));
    setAcknowledgedIds(next);
    saveAcknowledgedStaffCallAlertIds(next);
  }, [pendingCalls, stopAlertNow]);

  const confirmAndMuteCall = useCallback(
    (callId: string) => {
      const next = Array.from(new Set([...loadAcknowledgedStaffCallAlertIds(), callId]));
      setAcknowledgedIds(next);
      saveAcknowledgedStaffCallAlertIds(next);
      const remaining = pendingCalls.filter((c) => !next.includes(c.id));
      if (remaining.length === 0) {
        stopAlertNow();
        setAudioNeedsInteraction(false);
      }
    },
    [pendingCalls, stopAlertNow]
  );

  const replayAnnouncement = useCallback(() => {
    if (pendingCalls.length === 0) return;
    const pendingSet = new Set(pendingCalls.map((c) => c.id));
    const nextAck = loadAcknowledgedStaffCallAlertIds().filter((id) => !pendingSet.has(id));
    setAcknowledgedIds(nextAck);
    saveAcknowledgedStaffCallAlertIds(nextAck);
    setAudioNeedsInteraction(false);
    stopAllStaffCallAudio();
    void speakCallsOnce(pendingCalls, true);
  }, [pendingCalls, speakCallsOnce]);

  const isCallAcknowledged = useCallback(
    (callId: string) => acknowledgedIds.includes(callId),
    [acknowledgedIds]
  );

  return {
    pendingCalls,
    unacknowledgedCount: unacknowledgedCalls.length,
    isSpeaking,
    audioNeedsInteraction,
    isCallAcknowledged,
    confirmAndMuteAll,
    confirmAndMuteCall,
    replayAnnouncement,
  };
}
