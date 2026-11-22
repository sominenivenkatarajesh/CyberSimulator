import { useEffect, useRef, useState, useCallback } from 'react';

/**
 * useSessionRecorder
 * - Starts or connects to a simulation session
 * - Ticks 1 second per loop
 * - Buffers attack events, defence events, and metric snapshots
 * - Flushes in batches every 2 seconds to POST /api/sessions/:id/events with retry queue
 * - Final flush on beforeunload / unmount
 */
export function useSessionRecorder({ sessionId, onFlush, active = true }) {
  const [tick, setTick] = useState(0);
  const eventsQueue = useRef([]);
  const snapshotsQueue = useRef([]);
  const retryQueue = useRef([]);
  const isFlushing = useRef(false);

  // Record an attack event
  const recordAttackEvent = useCallback((action, target = '', detail = '') => {
    eventsQueue.current.push({
      t: tick,
      stream: 'attack',
      action,
      target,
      detail,
      timestamp: Date.now()
    });
  }, [tick]);

  // Record a learner defence action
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

  // Record periodic system state snapshot
  const recordSnapshot = useCallback((metrics = {}) => {
    snapshotsQueue.current.push({
      t: tick,
      ...metrics,
      timestamp: Date.now()
    });
  }, [tick]);

  // Flush buffer to server
  const flushBatches = useCallback(async () => {
    if (!sessionId || isFlushing.current) return;
    const pendingEvents = [...retryQueue.current, ...eventsQueue.current];
    const pendingSnapshots = [...snapshotsQueue.current];

    if (!pendingEvents.length && !pendingSnapshots.length) return;

    // Clear main queues
    eventsQueue.current = [];
    snapshotsQueue.current = [];
    retryQueue.current = [];
    isFlushing.current = true;

    const payload = {
      events: pendingEvents,
      snapshots: pendingSnapshots
    };

    try {
      if (onFlush) {
        await onFlush(payload);
      } else {
        const res = await fetch(`/api/sessions/${sessionId}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
      }
    } catch (err) {
      console.warn('[RECORDER] Batch flush failed, requeuing for retry:', err);
      // Re-add to retry queue
      retryQueue.current.push(...pendingEvents);
    } finally {
      isFlushing.current = false;
    }
  }, [sessionId, onFlush]);

  // Tick loop (1 second per tick)
  useEffect(() => {
    if (!active) return;

    const tickInterval = setInterval(() => {
      setTick((t) => t + 1);
    }, 1000);

    // Flush batches every 2 seconds
    const flushInterval = setInterval(() => {
      flushBatches();
    }, 2000);

    // Page unload handler for final flush
    const handleBeforeUnload = () => {
      if (eventsQueue.current.length && sessionId) {
        // Use sendBeacon for reliable delivery on window close
        const data = JSON.stringify({
          events: [...retryQueue.current, ...eventsQueue.current],
          snapshots: [...snapshotsQueue.current]
        });
        navigator.sendBeacon?.(`/api/sessions/${sessionId}/events`, data);
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(tickInterval);
      clearInterval(flushInterval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      flushBatches();
    };
  }, [active, flushBatches, sessionId]);

  return {
    tick,
    recordAttackEvent,
    recordDefenceEvent,
    recordSnapshot,
    flushNow: flushBatches
  };
}
