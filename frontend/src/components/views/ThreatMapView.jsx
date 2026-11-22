import React, { useEffect, useRef } from 'react';
import { Globe, AlertCircle } from 'lucide-react';
import SafetyBadge from '../SafetyBadge';

export default function ThreatMapView() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animationId;
    let angle = 0;

    const targets = [
      { name: 'US-EAST (DC)', x: 200, y: 140, color: '#00F0FF' },
      { name: 'EU-CENTRAL (Frankfurt)', x: 420, y: 120, color: '#FF3158' },
      { name: 'AP-SOUTH (Mumbai)', x: 540, y: 180, color: '#00FFA3' },
      { name: 'AP-NORTHEAST (Tokyo)', x: 680, y: 140, color: '#8A2BE2' }
    ];

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const w = canvas.width;
      const h = canvas.height;

      // Draw map grid
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 50) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Draw active telemetry arcs
      targets.forEach((t, i) => {
        const next = targets[(i + 1) % targets.length];
        ctx.beginPath();
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 1.5;
        ctx.shadowColor = t.color;
        ctx.shadowBlur = 8;
        
        ctx.moveTo(t.x, t.y);
        const cpX = (t.x + next.x) / 2;
        const cpY = Math.min(t.y, next.y) - 60;
        ctx.quadraticCurveTo(cpX, cpY, next.x, next.y);
        ctx.stroke();

        // Node target marker
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#8899A6';
        ctx.font = '10px monospace';
        ctx.fillText(t.name, t.x - 20, t.y + 16);
      });

      angle += 0.02;
      animationId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animationId);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-orbitron font-extrabold text-white">
            GLOBAL THREAT MAP TELEMETRY
          </h2>
          <p className="text-xs font-mono text-[#8899A6] mt-1">
            Simulated adversary telemetry vectors & distributed sensor coordinates.
          </p>
        </div>
        <SafetyBadge />
      </div>

      <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/25 overflow-hidden">
        <div className="w-full h-80 bg-[#070C18] rounded-lg border border-[#00F0FF]/15 relative flex items-center justify-center">
          <canvas ref={canvasRef} width={800} height={320} className="w-full h-full block" />
        </div>
      </div>
    </div>
  );
}
