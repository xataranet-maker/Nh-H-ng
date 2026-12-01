import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FnbOrderRecord } from '../types';

const ACK_STORAGE_KEY = 'fnb_ack_order_alerts_v1';
const ACK_CHANGE_EVENT = 'fnb_order_alert_ack_changed';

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

export async function playNewOrderChime(): Promise<boolean> {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') return false;

    const now = ctx.currentTime;
    const notes = [
      { freq: 783.99, start: 0, dur: 0.16 }, // G5
      { freq: 987.77, start: 0.13, dur: 0.16 }, // B5
      { freq: 1174.66, start: 0.26, dur: 0.28 }, // D6
    ];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.22, now + n.start + 0.02);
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

export function buildPendingOrdersSpeechText(orders: FnbOrderRecord[]): string {
  if (orders.length === 0) return '';

  const intro =
    orders.length === 1
      ? 'Thông báo có đơn hàng mới.'
      : `Thông báo có ${orders.length} đơn hàng mới.`;

  const details = orders.slice(0, 3).map((ord) => {
    const location = ord.tableName || 'Khách đặt';
    const itemsText = ord.items
      .map((item) => {
        const sizePart = item.size ? ` cỡ ${item.size}` : '';
        return `${item.quantity} ${item.name}${sizePart}`;
      })
      .join(', ');
    const notePart = ord.note ? `. Ghi chú: ${ord.note}` : '';
    return `${location} đặt: ${itemsText}${notePart}`;
  });

  const extra =
    orders.length > 3 ? ` Và còn ${orders.length - 3} đơn mới khác đang chờ.` : '';

  return `${intro} ${details.join('. ')}.${extra}`;
}

export function loadAcknowledgedOrderAlertIds(): string[] {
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

function saveAcknowledgedOrderAlertIds(ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    // Keep only last 100 IDs to prevent unbounded growth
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

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
  } catch {
    // ignore
  }
}

export function stopAllOrderAudio() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function useNewOrderAudioAlert(orders: FnbOrderRecord[], enabled = true) {
  const [acknowledgedIds, setAcknowledgedIds] = useState<string[]>(() =>
    loadAcknowledgedOrderAlertIds()
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioNeedsInteraction, setAudioNeedsInteraction] = useState(false);

  const repeatTimerRef = useRef<number | null>(null);
  const speakDelayTimerRef = useRef<number | null>(null);
  const activeSessionRef = useRef(0);

  // Sync acknowledgment across Dashboard & Kitchen tabs
  useEffect(() => {
    const handleSync = () => {
      setAcknowledgedIds(loadAcknowledgedOrderAlertIds());
    };
    window.addEventListener(ACK_CHANGE_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(ACK_CHANGE_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === 'PENDING'),
    [orders]
  );

  const unacknowledgedOrders = useMemo(
    () => pendingOrders.filter((o) => !acknowledgedIds.includes(o.id)),
    [pendingOrders, acknowledgedIds]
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
    stopAllOrderAudio();
    setIsSpeaking(false);
  }, [clearTimers]);

  const speakOrdersOnce = useCallback(
    async (targetOrders: FnbOrderRecord[], repeatAfterDone: boolean) => {
      if (targetOrders.length === 0) return;

      const sessionId = ++activeSessionRef.current;
      clearTimers();
      stopAllOrderAudio();

      const chimePlayed = await playNewOrderChime();
      if (activeSessionRef.current !== sessionId) return;

      if (!chimePlayed) {
        setAudioNeedsInteraction(true);
      } else {
        setAudioNeedsInteraction(false);
      }

      const speechText = buildPendingOrdersSpeechText(targetOrders);
      const canUseSpeech =
        typeof window !== 'undefined' && 'speechSynthesis' in window && Boolean(speechText);

      const scheduleNextRepeat = () => {
        if (!repeatAfterDone || activeSessionRef.current !== sessionId) return;
        repeatTimerRef.current = window.setTimeout(() => {
          if (activeSessionRef.current === sessionId) {
            void speakOrdersOnce(targetOrders, true);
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
      }, 450);
    },
    [clearTimers]
  );

  // Key representing current unacknowledged pending order IDs
  const unackSignature = useMemo(
    () => unacknowledgedOrders.map((o) => o.id).join('|'),
    [unacknowledgedOrders]
  );

  useEffect(() => {
    if (!enabled || unacknowledgedOrders.length === 0) {
      stopAlertNow();
      setAudioNeedsInteraction(false);
      return;
    }

    void speakOrdersOnce(unacknowledgedOrders, true);

    return () => {
      stopAlertNow();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, unackSignature]);

  // Unlock browser audio on first pointer/key interaction if autoplay was blocked
  useEffect(() => {
    if (!enabled || !audioNeedsInteraction || unacknowledgedOrders.length === 0) return;

    const handleUserGesture = () => {
      setAudioNeedsInteraction(false);
      void speakOrdersOnce(unacknowledgedOrders, true);
    };

    window.addEventListener('pointerdown', handleUserGesture, { once: true });
    window.addEventListener('keydown', handleUserGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
    };
  }, [enabled, audioNeedsInteraction, unacknowledgedOrders, speakOrdersOnce]);

  const confirmAndMuteAll = useCallback(() => {
    stopAlertNow();
    setAudioNeedsInteraction(false);
    const allPendingIds = pendingOrders.map((o) => o.id);
    if (allPendingIds.length === 0) return;
    const next = Array.from(new Set([...loadAcknowledgedOrderAlertIds(), ...allPendingIds]));
    setAcknowledgedIds(next);
    saveAcknowledgedOrderAlertIds(next);
  }, [pendingOrders, stopAlertNow]);

  const confirmAndMuteOrder = useCallback(
    (orderId: string) => {
      const next = Array.from(new Set([...loadAcknowledgedOrderAlertIds(), orderId]));
      setAcknowledgedIds(next);
      saveAcknowledgedOrderAlertIds(next);
      const remaining = pendingOrders.filter((o) => !next.includes(o.id));
      if (remaining.length === 0) {
        stopAlertNow();
        setAudioNeedsInteraction(false);
      }
    },
    [pendingOrders, stopAlertNow]
  );

  const replayAnnouncement = useCallback(() => {
    if (pendingOrders.length === 0) return;
    // Remove pending IDs from ack list so it speaks and stays active until confirmed again
    const pendingSet = new Set(pendingOrders.map((o) => o.id));
    const nextAck = loadAcknowledgedOrderAlertIds().filter((id) => !pendingSet.has(id));
    setAcknowledgedIds(nextAck);
    saveAcknowledgedOrderAlertIds(nextAck);
    setAudioNeedsInteraction(false);
    void speakOrdersOnce(pendingOrders, true);
  }, [pendingOrders, speakOrdersOnce]);

  const isOrderAcknowledged = useCallback(
    (orderId: string) => acknowledgedIds.includes(orderId),
    [acknowledgedIds]
  );

  return {
    pendingOrders,
    unacknowledgedCount: unacknowledgedOrders.length,
    isSpeaking,
    audioNeedsInteraction,
    isOrderAcknowledged,
    confirmAndMuteAll,
    confirmAndMuteOrder,
    replayAnnouncement,
  };
}
