import { useEffect, useRef, useState, useCallback } from 'react';

/**
 * useSessionRecorder:
 * Records one tick per second and sends batches every 2 seconds.
 * Tracks attack events, defence events, and metric snapshots.
 */
export function useSessionRecorder({ sessionId, onFlush }) {
  const [tick, setTick] = useState(0);
  const eventsQueue = useRef([]);
  const snapshotsQueue = useRef([]);
  const timerRef = useRef(null);
  const flushTimerRef = useRef(null);

  const recordAttackEvent = useCallback((action, target, detail = '') => {
    eventsQueue.current.push({
      t: tick,
      stream: 'attack',
      action,
      target,
      detail,
      timestamp: Date.now()
    });
  }, [tick]);

  const recordDefenceEvent = useCallback((command, args = [], result = '', effect = '') => {
    eventsQueue.current.push({
      t: tick,
      stream: 'defence',
      command,
      args,
      result,
      effect,
      timestamp: Date.now()
    });
  }, [tick]);

  const recordSnapshot = useCallback((metrics) => {
    snapshotsQueue.current.push({
      t: tick,
      ...metrics,
      timestamp: Date.now()
    });
  }, [tick]);

  const flushBatches = useCallback(async () => {
    if (!sessionId || (!eventsQueue.current.length && !snapshotsQueue.current.length)) return;

    const payload = {
      events: [...eventsQueue.current],
      snapshots: [...snapshotsQueue.current]
    };

    eventsQueue.current = [];
    snapshotsQueue.current = [];

    try {
      if (onFlush) {
        await onFlush(payload);
      } else {
        await fetch(`/api/sessions/${sessionId}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }
    } catch (err) {
      console.warn('[RECORDER] Batch flush failed, returning to queue:', err);
      eventsQueue.current.unshift(...payload.events);
      snapshotsQueue.current.unshift(...payload.snapshots);
    }
  }, [sessionId, onFlush]);

  // Tick clock (1 second)
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setTick((t) => t + 1);
    }, 1000);

    // Batch send every 2 seconds
    flushTimerRef.current = setInterval(() => {
      flushBatches();
    }, 2000);

    // Flush on unmount/page close
    const handleBeforeUnload = () => {
      flushBatches();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(timerRef.current);
      clearInterval(flushTimerRef.current);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      flushBatches();
    };
  }, [flushBatches]);

  return {
    tick,
    recordAttackEvent,
    recordDefenceEvent,
    recordSnapshot,
    flushBatches
  };
}
