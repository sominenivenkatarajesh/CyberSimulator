import { useState, useEffect, useRef, useCallback } from 'react';

export function useThreatScene() {
  const [blockedCount, setBlockedCount] = useState(14892);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(true);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  
  // DDoS Pulse Widget Live State
  const [ddosTraffic, setDdosTraffic] = useState({
    rps: 24500,
    status: 'NOMINAL', // 'NOMINAL' | 'SPIKE' | 'MITIGATING'
    history: [24, 25, 23, 26, 24, 28, 25, 27, 24, 26]
  });

  const targetParallax = useRef({ x: 0, y: 0 });

  // Increment Attacks Blocked Counter
  const handleAttackBlocked = useCallback(() => {
    setBlockedCount(prev => prev + 1);
  }, []);

  // Detect Prefers Reduced Motion
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mediaQuery.matches);

    const handler = (e) => setReducedMotion(e.matches);
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    }
  }, []);

  // Page Visibility API - Pause RAF when hidden to preserve battery & CPU
  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Mouse Parallax Listener
  useEffect(() => {
    const handleMouseMove = (e) => {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      targetParallax.current = {
        x: ((e.clientX - cx) / cx) * 12,
        y: ((e.clientY - cy) / cy) * 12
      };
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Smooth lerp parallax loop
  useEffect(() => {
    let animId;
    const lerp = () => {
      setParallax(prev => ({
        x: prev.x + (targetParallax.current.x - prev.x) * 0.08,
        y: prev.y + (targetParallax.current.y - prev.y) * 0.08
      }));
      animId = requestAnimationFrame(lerp);
    };
    animId = requestAnimationFrame(lerp);
    return () => cancelAnimationFrame(animId);
  }, []);

  // DDoS Pulse simulation loop: spikes every 14s, mitigates after 4s
  useEffect(() => {
    const interval = setInterval(() => {
      setDdosTraffic(prev => {
        const shouldSpike = Math.random() > 0.65;
        let nextRps = prev.rps;
        let nextStatus = 'NOMINAL';

        if (shouldSpike && prev.status === 'NOMINAL') {
          nextRps = Math.floor(140000 + Math.random() * 60000);
          nextStatus = 'SPIKE';
        } else if (prev.status === 'SPIKE') {
          nextRps = Math.floor(38000 + Math.random() * 8000);
          nextStatus = 'MITIGATING';
        } else {
          nextRps = Math.floor(22000 + Math.random() * 4000);
          nextStatus = 'NOMINAL';
        }

        const normalizedPoint = Math.round(nextRps / 1000);
        const newHistory = [...prev.history.slice(1), normalizedPoint];

        return {
          rps: nextRps,
          status: nextStatus,
          history: newHistory
        };
      });
    }, 2200);

    return () => clearInterval(interval);
  }, []);

  return {
    blockedCount,
    handleAttackBlocked,
    reducedMotion,
    isTabVisible,
    parallax,
    ddosTraffic
  };
}
