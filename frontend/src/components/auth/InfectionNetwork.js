// Purely visual Malware Infection & Containment Mini-Network
// Self-contained simulation running on canvas corner

export class InfectionNetwork {
  constructor() {
    this.nodes = [
      { id: 'WS-01', relX: 0.15, relY: 0.18, state: 'clean', neighbors: [1, 2] },
      { id: 'WS-02', relX: 0.28, relY: 0.14, state: 'clean', neighbors: [0, 3, 4] },
      { id: 'WS-03', relX: 0.18, relY: 0.32, state: 'clean', neighbors: [0, 4, 5] },
      { id: 'WS-04', relX: 0.38, relY: 0.22, state: 'clean', neighbors: [1, 5, 6] },
      { id: 'WS-05', relX: 0.26, relY: 0.36, state: 'clean', neighbors: [1, 2, 6] },
      { id: 'WS-06', relX: 0.14, relY: 0.44, state: 'clean', neighbors: [2, 4] },
      { id: 'WS-07', relX: 0.36, relY: 0.42, state: 'clean', neighbors: [3, 4] }
    ];

    this.cycleStartTime = 0;
    this.phase = 'nominal'; // 'nominal' | 'patient_zero' | 'spreading' | 'containment' | 'cleansed'
    this.containmentWave = 0;
  }

  updateAndRender(ctx, width, height, now) {
    if (this.cycleStartTime === 0) this.cycleStartTime = now;
    const elapsed = (now - this.cycleStartTime) % 8000; // 8-second repeating cycle

    // Determine state phase
    if (elapsed < 2000) {
      this.phase = 'nominal';
      this.nodes.forEach(n => n.state = 'clean');
      this.containmentWave = 0;
    } else if (elapsed < 3500) {
      this.phase = 'patient_zero';
      this.nodes[0].state = 'infected';
      for (let i = 1; i < this.nodes.length; i++) this.nodes[i].state = 'clean';
    } else if (elapsed < 5200) {
      this.phase = 'spreading';
      this.nodes[0].state = 'infected';
      this.nodes[1].state = 'infected';
      this.nodes[2].state = 'infected';
      this.nodes[4].state = 'infected';
    } else if (elapsed < 6800) {
      this.phase = 'containment';
      this.containmentWave = (elapsed - 5200) / 1600;
      this.nodes.forEach(n => {
        if (n.state === 'infected') n.state = 'sanitizing';
      });
    } else {
      this.phase = 'cleansed';
      this.nodes.forEach(n => n.state = 'clean');
      this.containmentWave = 1;
    }

    // Anchor to bottom-left quadrant
    const baseX = 24;
    const baseY = height * 0.48;
    const netWidth = Math.min(width * 0.34, 280);
    const netHeight = Math.min(height * 0.32, 220);

    ctx.save();

    // Box HUD Container
    ctx.fillStyle = 'rgba(7, 12, 24, 0.65)';
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(baseX, baseY, netWidth, netHeight);
    ctx.fillRect(baseX, baseY, netWidth, netHeight);

    // Header badge
    ctx.font = 'bold 9px "Orbitron", sans-serif';
    ctx.fillStyle = this.phase === 'spreading' || this.phase === 'patient_zero' ? '#ff2e63' : '#00e5ff';
    ctx.fillText(
      this.phase === 'spreading' || this.phase === 'patient_zero'
        ? '● INFECTION OUTBREAK: CLUSTER-C'
        : (this.phase === 'containment' ? '● CONTAINMENT WAVE: PURGING' : '● ENDPOINT MESH: SECURE'),
      baseX + 10,
      baseY + 16
    );

    // Compute absolute coordinates of nodes
    const coords = this.nodes.map(n => ({
      x: baseX + n.relX * netWidth * 2.2,
      y: baseY + n.relY * netHeight * 1.8 + 15,
      state: n.state,
      id: n.id
    }));

    // Draw connecting mesh lines
    this.nodes.forEach((n, idx) => {
      const from = coords[idx];
      n.neighbors.forEach(nIdx => {
        if (nIdx > idx) {
          const to = coords[nIdx];
          const isLinkInfected = (from.state === 'infected' && to.state === 'infected');
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.strokeStyle = isLinkInfected ? 'rgba(255, 46, 99, 0.65)' : 'rgba(0, 229, 255, 0.25)';
          ctx.lineWidth = isLinkInfected ? 1.6 : 1;
          ctx.stroke();

          // Live data packet pulse along link
          const pulseT = ((now * 0.001) + idx * 0.3) % 1;
          const px = from.x + (to.x - from.x) * pulseT;
          const py = from.y + (to.y - from.y) * pulseT;
          ctx.fillStyle = isLinkInfected ? '#ff2e63' : '#00ff9c';
          ctx.beginPath();
          ctx.arc(px, py, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    });

    // Draw containment wave arc if in containment phase
    if (this.phase === 'containment') {
      const waveRadius = Math.max(1, this.containmentWave * (netWidth + 40));
      ctx.save();
      ctx.strokeStyle = '#00e5ff';
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(baseX + 10, baseY + 10, waveRadius, 0, Math.PI / 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Nodes
    coords.forEach(n => {
      let color = '#00e5ff';
      if (n.state === 'infected') color = '#ff2e63';
      else if (n.state === 'sanitizing') color = '#00ff9c';

      ctx.save();
      // Outer halo
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = n.state === 'infected' ? 14 : 8;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Inner core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(n.x, n.y, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Node label
      ctx.font = '8px "Fira Code", monospace';
      ctx.fillStyle = color;
      ctx.shadowBlur = 0;
      ctx.fillText(n.id, n.x + 7, n.y + 3);
      ctx.restore();
    });

    ctx.restore();
  }
}
