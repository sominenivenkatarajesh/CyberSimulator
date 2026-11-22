// Purely visual Cyber Attack & Defense Arc Simulation
// Runs completely in-browser on canvas. No real network operations.

export const CITIES = [
  { id: 'nyc', name: 'New York', x: 0.28, y: 0.38, role: 'target' },
  { id: 'lon', name: 'London', x: 0.49, y: 0.32, role: 'target' },
  { id: 'fra', name: 'Frankfurt', x: 0.52, y: 0.34, role: 'target' },
  { id: 'tyo', name: 'Tokyo', x: 0.85, y: 0.40, role: 'target' },
  { id: 'sin', name: 'Singapore', x: 0.77, y: 0.58, role: 'target' },
  { id: 'syd', name: 'Sydney', x: 0.88, y: 0.76, role: 'target' },
  { id: 'sao', name: 'São Paulo', x: 0.36, y: 0.72, role: 'target' },
  { id: 'mum', name: 'Mumbai', x: 0.69, y: 0.48, role: 'target' },
  { id: 'ber', name: 'Berlin', x: 0.53, y: 0.32, role: 'target' },
  { id: 'seo', name: 'Seoul', x: 0.82, y: 0.38, role: 'target' },
  { id: 'atk1', name: 'Node 185.x', x: 0.12, y: 0.24, role: 'attacker' },
  { id: 'atk2', name: 'Node 94.x', x: 0.63, y: 0.22, role: 'attacker' },
  { id: 'atk3', name: 'Node 203.x', x: 0.44, y: 0.55, role: 'attacker' },
  { id: 'atk4', name: 'Node 112.x', x: 0.75, y: 0.26, role: 'attacker' },
  { id: 'atk5', name: 'Node 45.x', x: 0.20, y: 0.60, role: 'attacker' }
];

export const ATTACK_TYPES = [
  'RANSOMWARE',
  'PHISHING',
  'DDOS',
  'WORM',
  'SQL INJECTION',
  'BOTNET',
  'TROJAN'
];

// Pre-calculated dot-matrix world map coordinates (normalized 0 to 1)
export function generateWorldMapDots() {
  const dots = [];
  // Continent bounding cluster seeds
  const clusters = [
    // North America
    { minX: 0.14, maxX: 0.32, minY: 0.24, maxY: 0.46, count: 42 },
    // South America
    { minX: 0.28, maxX: 0.40, minY: 0.56, maxY: 0.80, count: 26 },
    // Europe
    { minX: 0.47, maxX: 0.58, minY: 0.26, maxY: 0.42, count: 35 },
    // Africa
    { minX: 0.47, maxX: 0.60, minY: 0.45, maxY: 0.74, count: 32 },
    // Asia
    { minX: 0.60, maxX: 0.86, minY: 0.22, maxY: 0.55, count: 58 },
    // Australia & Oceania
    { minX: 0.80, maxX: 0.92, minY: 0.66, maxY: 0.84, count: 20 }
  ];

  clusters.forEach((c, cIdx) => {
    for (let i = 0; i < c.count; i++) {
      // Deterministic pseudorandom spread for fixed beautiful map layout
      const rx = (Math.sin(cIdx * 99 + i * 13) * 0.5 + 0.5) * (c.maxX - c.minX) + c.minX;
      const ry = (Math.cos(cIdx * 77 + i * 17) * 0.5 + 0.5) * (c.maxY - c.minY) + c.minY;
      dots.push({ x: rx, y: ry, size: (i % 3 === 0 ? 1.8 : 1.2), pulse: (i % 5) * 0.2 });
    }
  });
  return dots;
}

export class AttackArcManager {
  constructor() {
    this.arcs = [];
    this.ripples = [];
    this.sparks = [];
    this.labels = [];
    this.lastSpawnTime = 0;
    this.successSweepProgress = -1;
  }

  spawnArc(width, height) {
    if (this.arcs.length >= 6) return;

    const attackers = CITIES.filter(c => c.role === 'attacker');
    const targets = CITIES.filter(c => c.role === 'target');

    const from = attackers[Math.floor(Math.random() * attackers.length)];
    const to = targets[Math.floor(Math.random() * targets.length)];
    const type = ATTACK_TYPES[Math.floor(Math.random() * ATTACK_TYPES.length)];
    const willBeBlocked = Math.random() < 0.65; // 65% blocked by defense shield

    const sx = from.x * width;
    const sy = from.y * height;
    const ex = to.x * width;
    const ey = to.y * height;

    // Bezier control point arched above the direct line
    const mx = (sx + ex) / 2;
    const my = Math.min(sy, ey) - (height * 0.22 + Math.random() * 40);

    this.arcs.push({
      sx, sy, mx, my, ex, ey,
      progress: 0,
      speed: 0.008 + Math.random() * 0.006,
      type,
      willBeBlocked,
      blockedTriggered: false,
      isGreen: false,
      color: '#ff2e63',
      trail: []
    });
  }

  updateAndRender({
    ctx, width, height, isTyping, isPasswordFocused, authStatus,
    onAttackBlocked, parallaxOffset, reducedMotion
  }) {
    const now = performance.now();
    const speedBoost = isTyping ? 1.6 : 1.0;

    // Handle authentication success wave
    if (authStatus === 'success') {
      if (this.successSweepProgress < 0) this.successSweepProgress = 0;
      this.successSweepProgress += 0.025;
    } else {
      this.successSweepProgress = -1;
    }

    // Spawn new arcs every 1.2 to 2 seconds
    if (!reducedMotion && now - this.lastSpawnTime > (isTyping ? 900 : 1600)) {
      this.spawnArc(width, height);
      this.lastSpawnTime = now;
    }

    const shieldCenter = { x: width * 0.52, y: height * 0.44 };
    const shieldRadius = Math.min(width, height) * 0.16;

    // Render Central Defense Shield / Firewall
    this.renderCentralShield(ctx, shieldCenter, shieldRadius, isPasswordFocused, isTyping, authStatus, now);

    // Update and draw arcs
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const arc = this.arcs[i];
      if (!reducedMotion) {
        arc.progress += arc.speed * speedBoost;
      }

      // Compute current position along Quadratic Bezier curve
      const t = Math.min(1, arc.progress);
      const invT = 1 - t;
      const px = invT * invT * arc.sx + 2 * invT * t * arc.mx + t * t * arc.ex + parallaxOffset.x;
      const py = invT * invT * arc.sy + 2 * invT * t * arc.my + t * t * arc.ey + parallaxOffset.y;

      arc.trail.push({ x: px, y: py, alpha: 1.0 });
      if (arc.trail.length > 22) arc.trail.shift();

      // Check collision with defense shield
      const distToShield = Math.hypot(px - shieldCenter.x, py - shieldCenter.y);
      if (arc.willBeBlocked && !arc.blockedTriggered && distToShield < shieldRadius) {
        arc.blockedTriggered = true;
        arc.isGreen = true;
        arc.color = '#00ff9c';

        // Trigger blocked spark effect & notification
        this.addSparks(px, py, '#00ff9c', 12);
        this.labels.push({
          x: px, y: py - 14,
          text: `BLOCKED [${arc.type}]`,
          color: '#00ff9c',
          life: 1.0
        });
        if (onAttackBlocked) onAttackBlocked();
      }

      // Draw arc trail
      ctx.save();
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = arc.isGreen ? '#00ff9c' : (authStatus === 'success' ? '#00ff9c' : '#ff2e63');
      ctx.shadowColor = arc.isGreen ? '#00ff9c' : '#ff2e63';
      ctx.shadowBlur = 10;

      ctx.beginPath();
      arc.trail.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      // Glowing projectile head
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Check arrival at target
      if (arc.progress >= 1) {
        if (!arc.willBeBlocked) {
          // Attack landed: shockwave ripple and label
          this.ripples.push({
            x: arc.ex + parallaxOffset.x,
            y: arc.ey + parallaxOffset.y,
            radius: 2,
            maxRadius: 36,
            color: '#ff2e63',
            life: 1.0
          });
          this.labels.push({
            x: arc.ex + parallaxOffset.x,
            y: arc.ey + parallaxOffset.y - 12,
            text: arc.type,
            color: '#ff2e63',
            life: 1.0
          });
        }
        this.arcs.splice(i, 1);
      }
    }

    // Render Shockwave Ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rip = this.ripples[i];
      rip.radius += 1.4;
      rip.life -= 0.024;
      if (rip.life <= 0) {
        this.ripples.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.strokeStyle = rip.color;
      ctx.globalAlpha = Math.max(0, rip.life * 0.8);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Render Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= 0.035;
      if (sp.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Render Floating Labels
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const lbl = this.labels[i];
      lbl.y -= 0.35;
      lbl.life -= 0.02;
      if (lbl.life <= 0) {
        this.labels.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.font = 'bold 9px "Fira Code", monospace';
      ctx.fillStyle = lbl.color;
      ctx.globalAlpha = Math.max(0, lbl.life);
      ctx.shadowColor = lbl.color;
      ctx.shadowBlur = 8;
      ctx.fillText(lbl.text, lbl.x - 24, lbl.y);
      ctx.restore();
    }

    // Render Success Sweep Wave
    if (this.successSweepProgress >= 0 && this.successSweepProgress <= 1.4) {
      ctx.save();
      const sweepRadius = Math.max(2, this.successSweepProgress * Math.max(width, height) * 1.5);
      const sweepInner = Math.max(0.1, sweepRadius * 0.8);
      const grad = ctx.createRadialGradient(
        shieldCenter.x, shieldCenter.y, sweepInner,
        shieldCenter.x, shieldCenter.y, sweepRadius
      );
      grad.addColorStop(0, 'rgba(0, 255, 156, 0)');
      grad.addColorStop(0.7, 'rgba(0, 255, 156, 0.45)');
      grad.addColorStop(1, 'rgba(0, 255, 156, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(shieldCenter.x, shieldCenter.y, sweepRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  addSparks(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 2.8;
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        life: 1.0
      });
    }
  }

  renderCentralShield(ctx, center, radius, isPasswordFocused, isTyping, authStatus, now) {
    ctx.save();
    const pulse = Math.sin(now * 0.004) * 4;
    const currentRadius = Math.max(20, (radius || 45) + (isTyping ? pulse * 2 : pulse));

    // Glowing defensive aura (guaranteed non-negative radii)
    const r0 = Math.max(0.1, currentRadius * 0.2);
    const r1 = Math.max(r0 + 1, currentRadius * 1.3);
    const glowGrad = ctx.createRadialGradient(
      center.x, center.y, r0,
      center.x, center.y, r1
    );
    if (isPasswordFocused) {
      glowGrad.addColorStop(0, 'rgba(0, 229, 255, 0.45)');
      glowGrad.addColorStop(0.6, 'rgba(0, 255, 156, 0.2)');
      glowGrad.addColorStop(1, 'rgba(0, 229, 255, 0)');
    } else {
      glowGrad.addColorStop(0, 'rgba(0, 229, 255, 0.15)');
      glowGrad.addColorStop(0.8, 'rgba(0, 229, 255, 0.02)');
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }

    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(center.x, center.y, currentRadius * 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Hexagonal / Circular Firewall Boundary
    ctx.strokeStyle = isPasswordFocused ? '#00ff9c' : '#00e5ff';
    ctx.shadowColor = isPasswordFocused ? '#00ff9c' : '#00e5ff';
    ctx.shadowBlur = isPasswordFocused ? 22 : 12;
    ctx.lineWidth = isPasswordFocused ? 2.8 : 1.8;
    ctx.setLineDash([8, 6]);

    ctx.beginPath();
    const sides = 6;
    for (let i = 0; i <= sides; i++) {
      const angle = (i * 2 * Math.PI) / sides - Math.PI / 6 + now * 0.0004;
      const px = center.x + currentRadius * Math.cos(angle);
      const py = center.y + currentRadius * Math.sin(angle);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Shield Badge Icon / Text
    ctx.fillStyle = isPasswordFocused ? '#00ff9c' : '#00e5ff';
    ctx.font = 'bold 10px "Orbitron", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isPasswordFocused ? 'CREDENTIALS ENCRYPTED' : 'DEFENSE PERIMETER',
      center.x,
      center.y - 14
    );

    ctx.font = '9px "Fira Code", monospace';
    ctx.fillStyle = '#E0E6ED';
    ctx.fillText('FIREWALL ACTIVE', center.x, center.y + 4);

    if (isPasswordFocused) {
      ctx.fillStyle = '#00ff9c';
      ctx.font = 'bold 8px "Fira Code", monospace';
      ctx.fillText('[ TLS 1.3 SECURE ]', center.x, center.y + 18);
    }

    ctx.restore();
  }
}
