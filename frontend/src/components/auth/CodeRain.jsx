import React, { useEffect, useRef } from 'react';

export default function CodeRain() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const chars = '0123456789ABCDEFλπΣΩアイウエオカキクケコサシスセソタチツテト';
    const fontSize = 13;
    const columns = Math.floor(width / fontSize);
    const drops = new Array(columns).fill(1).map(() => Math.floor(Math.random() * -50));

    let animationId;
    let isVisible = true;

    const handleVisibility = () => {
      isVisible = document.visibilityState === 'visible';
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const render = () => {
      if (isVisible) {
        ctx.fillStyle = 'rgba(3, 8, 6, 0.09)';
        ctx.fillRect(0, 0, width, height);

        ctx.font = `${fontSize}px "Fira Code", monospace`;

        for (let i = 0; i < drops.length; i++) {
          if (drops[i] >= 0) {
            const char = chars.charAt(Math.floor(Math.random() * chars.length));
            // First character bright green, tail fading
            ctx.fillStyle = Math.random() > 0.85 ? '#ffffff' : (Math.random() > 0.4 ? '#22ff6a' : '#00ff41');
            ctx.fillText(char, i * fontSize, drops[i] * fontSize);
          }

          if (drops[i] * fontSize > height && Math.random() > 0.985) {
            drops[i] = 0;
          }
          drops[i]++;
        }
      }
      animationId = requestAnimationFrame(render);
    };

    animationId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
      cancelAnimationFrame(animationId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none opacity-25 z-0"
      aria-hidden="true"
    />
  );
}
