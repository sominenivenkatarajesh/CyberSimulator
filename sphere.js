/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - LIVING THREAT NETWORK (sphere.js)
 * High-performance 3D Canvas Canvas & Background Animation (No Libraries)
 * ==============================================================================
 */

(function () {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let isTabVisible = true;

  document.addEventListener('visibilitychange', () => {
    isTabVisible = !document.hidden;
  });

  // ----------------------------------------------------------------------------
  // 1. MATRIX CODE RAIN BACKGROUND (FIXED CANVAS)
  // ----------------------------------------------------------------------------
  function initMatrixRain() {
    const matrixCanvas = document.getElementById('matrix-canvas');
    if (!matrixCanvas || prefersReducedMotion) return;

    const ctx = matrixCanvas.getContext('2d');
    let width = (matrixCanvas.width = window.innerWidth);
    let height = (matrixCanvas.height = window.innerHeight);

    const characters = '01010101XYZMALWARESIMULATOR0123456789ABCDEFｦｱｳｴｵｶｷｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ';
    const fontSize = 14;
    let columns = Math.floor(width / fontSize);
    let drops = Array(columns).fill(1);

    function drawMatrix() {
      if (!isTabVisible) return;
      ctx.fillStyle = 'rgba(5, 8, 16, 0.08)';
      ctx.fillRect(0, 0, width, height);
      ctx.font = `${fontSize}px 'Fira Code', monospace`;

      for (let i = 0; i < drops.length; i++) {
        const char = characters.charAt(Math.floor(Math.random() * characters.length));
        ctx.fillStyle = Math.random() > 0.3 ? '#00FF9C' : '#00E5FF';
        ctx.fillText(char, i * fontSize, drops[i] * fontSize);

        if (drops[i] * fontSize > height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }
    }

    setInterval(drawMatrix, 40);

    window.addEventListener('resize', () => {
      width = matrixCanvas.width = window.innerWidth;
      height = matrixCanvas.height = window.innerHeight;
      columns = Math.floor(width / fontSize);
      drops = Array(columns).fill(1);
    });
  }

  // ----------------------------------------------------------------------------
  // 2. 3D LIVING THREAT NETWORK CANVAS ENGINE (~110 NODES)
  // ----------------------------------------------------------------------------
  class ThreatNetworkEngine {
    constructor(canvas, isForgotPage = false) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = window.devicePixelRatio || 1;
      this.isForgotPage = isForgotPage;

      // Dimensions & Projection
      this.width = 0;
      this.height = 0;
      this.centerX = 0;
      this.centerY = 0;
      this.sphereRadius = 120;
      this.zoomScale = 1.0;
      this.targetZoom = 1.0;

      // Rotations & Continuous Session Angle
      const savedRot = sessionStorage.getItem('cyber_sphere_rotY');
      this.rotX = 0.2;
      this.rotY = savedRot ? parseFloat(savedRot) : 0;
      this.targetTiltX = 0.2;
      this.targetTiltY = 0;
      this.baseSpeed = 0.007;
      this.mouseSpeedBoost = 0;
      this.lastMouseX = 0;
      this.lastMouseY = 0;

      // Interactive States
      this.keyPulse = 0;
      // On forgot.html, starts dimmed with glowing lock
      this.networkAlpha = isForgotPage ? 0.22 : 1.0;
      this.targetNetworkAlpha = isForgotPage ? 0.22 : 1.0;
      this.lockAlpha = isForgotPage ? 1.0 : 0;
      this.targetLockAlpha = isForgotPage ? 1.0 : 0;

      // Glitch & Success FX
      this.errorGlitch = 0;
      this.successWave = 0;
      this.successActive = false;

      // Sphere Geometry: Exactly 110 Nodes (Fibonacci Spiral)
      this.numNodes = 110;
      this.nodes = [];
      this.edges = [];
      this.initSphereGeometry();

      // Ambient Floating Particles
      this.particles = [];
      this.initParticles();

      // Threat Containment Simulation Cycle
      this.containmentTimer = 0;
      this.containmentState = 'IDLE';
      this.shieldWaveProgress = 0;

      this.resize();
      window.addEventListener('resize', () => this.resize());
      window.addEventListener('mousemove', (e) => this.onMouseMove(e));

      // Save continuous angle across page navigations
      window.addEventListener('beforeunload', () => {
        try {
          sessionStorage.setItem('cyber_sphere_rotY', this.rotY.toString());
        } catch (e) {}
      });
    }

    initSphereGeometry() {
      this.nodes = [];
      this.edges = [];
      const phi = Math.PI * (3 - Math.sqrt(5)); // Golden ratio angle

      for (let i = 0; i < this.numNodes; i++) {
        const y = 1 - (i / (this.numNodes - 1)) * 2;
        const radius = Math.sqrt(1 - y * y);
        const theta = phi * i;
        const x = Math.cos(theta) * radius;
        const z = Math.sin(theta) * radius;

        this.nodes.push({
          x, y, z,
          projX: 0, projY: 0, projZ: 0,
          scale: 1,
          isInfected: false,
          infectionPulse: 0,
          curedShimmer: 0,
          neighbors: []
        });
      }

      // Connect nearest neighbors within proximity threshold
      const threshold = 0.42;
      for (let i = 0; i < this.numNodes; i++) {
        for (let j = i + 1; j < this.numNodes; j++) {
          const dx = this.nodes[i].x - this.nodes[j].x;
          const dy = this.nodes[i].y - this.nodes[j].y;
          const dz = this.nodes[i].z - this.nodes[j].z;
          const dist = Math.hypot(dx, dy, dz);

          if (dist < threshold) {
            this.edges.push([i, j]);
            this.nodes[i].neighbors.push(j);
            this.nodes[j].neighbors.push(i);
          }
        }
      }
    }

    initParticles() {
      this.particles = [];
      for (let i = 0; i < 35; i++) {
        this.particles.push({
          x: (Math.random() - 0.5) * 320,
          y: (Math.random() - 0.5) * 320,
          z: (Math.random() - 0.5) * 200,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          size: Math.random() * 1.5 + 0.8,
          alpha: Math.random() * 0.5 + 0.2
        });
      }
    }

    resize() {
      if (!this.canvas || !this.canvas.parentElement) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = rect.width;
      this.height = rect.height;

      this.canvas.width = this.width * this.dpr;
      this.canvas.height = this.height * this.dpr;
      this.ctx.scale(this.dpr, this.dpr);

      this.centerX = this.width / 2;
      this.centerY = this.height * 0.44;

      this.sphereRadius = Math.min(this.width, this.height) * 0.31;
      this.sphereRadius = Math.max(95, Math.min(135, this.sphereRadius));
    }

    onMouseMove(e) {
      if (prefersReducedMotion || !this.width) return;
      const rect = this.canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const normX = (mouseX / this.width - 0.5) * 2;
      const normY = (mouseY / this.height - 0.5) * 2;

      this.targetTiltY = Math.max(-1, Math.min(1, normX)) * 0.45;
      this.targetTiltX = Math.max(-1, Math.min(1, normY)) * 0.45;

      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      const dist = Math.hypot(dx, dy);
      this.mouseSpeedBoost = Math.min(0.04, this.mouseSpeedBoost + dist * 0.0003);

      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }

    triggerKeyPulse() {
      this.keyPulse = 1.0;
    }

    setPasswordFocus(isFocused) {
      if (this.isForgotPage) {
        // Locked page remains locked
        this.targetNetworkAlpha = 0.22;
        this.targetLockAlpha = 1.0;
        return;
      }
      this.targetNetworkAlpha = isFocused ? 0.22 : 1.0;
      this.targetLockAlpha = isFocused ? 1.0 : 0;
    }

    setLockMode(enable) {
      this.isForgotPage = enable;
      this.targetNetworkAlpha = enable ? 0.22 : 1.0;
      this.targetLockAlpha = enable ? 1.0 : 0;
    }

    flashError() {
      this.errorGlitch = 1.0;
      setTimeout(() => {
        this.errorGlitch = 0;
      }, 550);
    }

    flashSuccess() {
      this.successActive = true;
      this.successWave = 0;
      this.targetZoom = 1.85;

      this.nodes.forEach(n => {
        n.isInfected = false;
        n.curedShimmer = 1.0;
      });
    }

    reset() {
      this.successActive = false;
      this.targetZoom = 1.0;
      this.nodes.forEach(n => {
        n.isInfected = false;
        n.curedShimmer = 0;
      });
      this.containmentState = 'IDLE';
      this.containmentTimer = 0;
    }

    updateContainmentCycle() {
      this.containmentTimer++;

      if (this.containmentState === 'IDLE') {
        if (this.containmentTimer > 180 && !this.successActive) {
          this.containmentState = 'INFECTING';
          this.containmentTimer = 0;
          const seed = Math.floor(Math.random() * this.numNodes);
          this.nodes[seed].isInfected = true;
          this.nodes[seed].infectionPulse = 1.0;
        }
      } else if (this.containmentState === 'INFECTING') {
        if (this.containmentTimer % 22 === 0) {
          const infectedNodes = this.nodes.filter(n => n.isInfected);
          if (infectedNodes.length < 9 && infectedNodes.length > 0) {
            const source = infectedNodes[Math.floor(Math.random() * infectedNodes.length)];
            const cleanNeighbors = source.neighbors.filter(idx => !this.nodes[idx].isInfected);
            if (cleanNeighbors.length > 0) {
              const targetIdx = cleanNeighbors[Math.floor(Math.random() * cleanNeighbors.length)];
              this.nodes[targetIdx].isInfected = true;
              this.nodes[targetIdx].infectionPulse = 1.0;
            }
          }
        }

        if (this.containmentTimer > 140) {
          this.containmentState = 'SHIELDING';
          this.shieldWaveProgress = -1.2;
          this.containmentTimer = 0;
        }
      } else if (this.containmentState === 'SHIELDING') {
        this.shieldWaveProgress += 0.035;

        this.nodes.forEach(node => {
          if (node.isInfected && node.x < this.shieldWaveProgress) {
            node.isInfected = false;
            node.curedShimmer = 1.0;
          }
        });

        if (this.shieldWaveProgress > 1.3) {
          this.containmentState = 'IDLE';
          this.containmentTimer = 0;
        }
      }

      this.nodes.forEach(node => {
        if (node.infectionPulse > 0) node.infectionPulse = Math.max(0, node.infectionPulse - 0.03);
        if (node.curedShimmer > 0) node.curedShimmer = Math.max(0, node.curedShimmer - 0.02);
      });
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // Smooth alpha & zoom transitions
      this.networkAlpha += (this.targetNetworkAlpha - this.networkAlpha) * 0.1;
      this.lockAlpha += (this.targetLockAlpha - this.lockAlpha) * 0.12;
      this.zoomScale += (this.targetZoom - this.zoomScale) * 0.06;
      this.keyPulse = Math.max(0, this.keyPulse - 0.05);

      if (this.errorGlitch > 0) {
        this.errorGlitch = Math.max(0, this.errorGlitch - 0.035);
      }

      if (this.successActive) {
        this.successWave = Math.min(1.0, this.successWave + 0.03);
      }

      if (!prefersReducedMotion) {
        this.rotY += this.baseSpeed + this.mouseSpeedBoost;
        this.mouseSpeedBoost *= 0.94;
        this.rotX += (this.targetTiltX - this.rotX) * 0.06;
      }

      const cosX = Math.cos(this.rotX);
      const sinX = Math.sin(this.rotX);
      const cosY = Math.cos(this.rotY + this.targetTiltY);
      const sinY = Math.sin(this.rotY + this.targetTiltY);

      const fov = 340;
      const currentRadius = this.sphereRadius * this.zoomScale;

      let jitterX = 0;
      let jitterY = 0;
      if (this.errorGlitch > 0) {
        jitterX = (Math.random() - 0.5) * 12 * this.errorGlitch;
        jitterY = (Math.random() - 0.5) * 8 * this.errorGlitch;
      }

      // 1. Transform Nodes
      for (let i = 0; i < this.numNodes; i++) {
        const n = this.nodes[i];
        const x1 = n.x * cosY + n.z * sinY;
        const z1 = -n.x * sinY + n.z * cosY;

        const y2 = n.y * cosX - z1 * sinX;
        const z2 = n.y * sinX + z1 * cosX;

        n.projZ = z2;
        const scale = fov / (fov + z2 * currentRadius + 220);
        n.scale = scale;

        n.projX = this.centerX + x1 * currentRadius * scale + jitterX;
        n.projY = this.centerY + y2 * currentRadius * scale + jitterY;
      }

      // 2. Dust Particles
      ctx.save();
      for (let p of this.particles) {
        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x > 180) p.x = -180;
          if (p.x < -180) p.x = 180;
          if (p.y > 180) p.y = -180;
          if (p.y < -180) p.y = 180;
        }

        const px = this.centerX + p.x;
        const py = this.centerY + p.y;
        ctx.fillStyle = `rgba(0, 229, 255, ${p.alpha * this.networkAlpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. Connecting Edges
      ctx.save();
      for (let edge of this.edges) {
        const nA = this.nodes[edge[0]];
        const nB = this.nodes[edge[1]];

        const avgZ = (nA.projZ + nB.projZ) / 2;
        const depthAlpha = Math.max(0.06, (avgZ + 1) * 0.35);

        ctx.beginPath();
        ctx.moveTo(nA.projX, nA.projY);
        ctx.lineTo(nB.projX, nB.projY);

        if (this.errorGlitch > 0) {
          ctx.strokeStyle = `rgba(255, 46, 99, ${(depthAlpha + 0.3) * this.errorGlitch})`;
          ctx.lineWidth = 1.2;
        } else if (this.successActive) {
          ctx.strokeStyle = `rgba(0, 255, 156, ${depthAlpha * 1.2})`;
          ctx.lineWidth = 1.3;
        } else if (nA.isInfected && nB.isInfected) {
          ctx.strokeStyle = `rgba(255, 46, 99, 0.85)`;
          ctx.lineWidth = 1.8;
          ctx.shadowBlur = 6;
          ctx.shadowColor = '#FF2E63';
        } else if (nA.isInfected || nB.isInfected) {
          ctx.strokeStyle = `rgba(255, 100, 120, ${depthAlpha * 0.8})`;
          ctx.lineWidth = 1.2;
        } else {
          const pulseBoost = this.keyPulse * 0.45;
          const finalAlpha = (depthAlpha * 0.75 + pulseBoost) * this.networkAlpha;
          ctx.strokeStyle = `rgba(0, 229, 255, ${finalAlpha})`;
          ctx.lineWidth = 0.85 + pulseBoost * 0.8;
        }

        ctx.stroke();
      }
      ctx.restore();

      // 4. Shield Wave Containment Graphic
      if (this.containmentState === 'SHIELDING') {
        const sweepX = this.centerX + this.shieldWaveProgress * currentRadius;
        ctx.save();
        const grad = ctx.createLinearGradient(sweepX - 30, 0, sweepX + 30, 0);
        grad.addColorStop(0, 'rgba(0, 229, 255, 0)');
        grad.addColorStop(0.5, 'rgba(0, 255, 156, 0.45)');
        grad.addColorStop(1, 'rgba(0, 229, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sweepX - 30, this.centerY - currentRadius - 20, 60, (currentRadius + 20) * 2);
        ctx.restore();
      }

      // 5. Nodes
      for (let i = 0; i < this.numNodes; i++) {
        const n = this.nodes[i];
        const baseRadius = 2.4 * n.scale;
        const depthAlpha = Math.max(0.15, (n.projZ + 1) * 0.45);

        ctx.save();
        ctx.beginPath();

        if (this.errorGlitch > 0) {
          ctx.fillStyle = '#FF2E63';
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#FF2E63';
          ctx.arc(n.projX, n.projY, (baseRadius + 1.2) * (1 + this.errorGlitch * 0.5), 0, Math.PI * 2);
          ctx.fill();
        } else if (this.successActive) {
          ctx.fillStyle = '#00FF9C';
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#00FF9C';
          ctx.arc(n.projX, n.projY, baseRadius * 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (n.isInfected) {
          ctx.fillStyle = '#FF2E63';
          ctx.shadowBlur = 14;
          ctx.shadowColor = '#FF2E63';
          const pulseScale = 1 + n.infectionPulse * 0.8;
          ctx.arc(n.projX, n.projY, baseRadius * 1.6 * pulseScale, 0, Math.PI * 2);
          ctx.fill();

          if (n.infectionPulse > 0.1) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(255, 46, 99, ${n.infectionPulse * 0.8})`;
            ctx.lineWidth = 1.2;
            ctx.arc(n.projX, n.projY, baseRadius * 3.5 * (1 - n.infectionPulse), 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (n.curedShimmer > 0) {
          ctx.fillStyle = '#00FF9C';
          ctx.shadowBlur = 16;
          ctx.shadowColor = '#00FF9C';
          ctx.arc(n.projX, n.projY, baseRadius * (1.3 + n.curedShimmer * 0.6), 0, Math.PI * 2);
          ctx.fill();
        } else {
          const nodePulse = this.keyPulse * 1.2;
          const nodeAlpha = Math.min(1.0, (depthAlpha + nodePulse * 0.4)) * this.networkAlpha;

          ctx.fillStyle = `rgba(0, 229, 255, ${nodeAlpha})`;
          if (n.projZ > 0.3) {
            ctx.shadowBlur = 8;
            ctx.shadowColor = 'rgba(0, 229, 255, 0.8)';
          }
          ctx.arc(n.projX, n.projY, baseRadius * (1 + nodePulse * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 6. Glowing Cyber Lock in Center
      if (this.lockAlpha > 0.01) {
        this.renderCyberLock(ctx);
      }
    }

    renderCyberLock(ctx) {
      const alpha = this.lockAlpha;
      const cx = this.centerX;
      const cy = this.centerY;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Outer rotating dashed halo ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.rotY * 2);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Inner Neon Glow Ring
      ctx.shadowBlur = 18;
      ctx.shadowColor = '#00E5FF';
      ctx.strokeStyle = '#00E5FF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.stroke();

      // Padlock Shackle
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#00FF9C';
      ctx.shadowColor = '#00FF9C';
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 8, Math.PI, 0, false);
      ctx.lineTo(cx + 8, cy - 1);
      ctx.stroke();

      // Padlock Body
      ctx.fillStyle = '#050810';
      ctx.strokeStyle = '#00FF9C';
      ctx.lineWidth = 2;
      ctx.fillRect(cx - 12, cy - 2, 24, 18);
      ctx.strokeRect(cx - 12, cy - 2, 24, 18);

      // Padlock Keyhole
      ctx.fillStyle = '#00E5FF';
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#00E5FF';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 1, cy + 5, 2, 5);

      ctx.restore();
    }
  }

  // Auto-init on page load
  function init() {
    initMatrixRain();
    const canvas = document.getElementById('threat-network-canvas');
    if (!canvas) return null;

    // Detect if on forgot page
    const isForgot = window.location.pathname.includes('forgot') ||
                     document.body.classList.contains('forgot-page') ||
                     document.getElementById('forgot-form') !== null;

    const instance = new ThreatNetworkEngine(canvas, isForgot);

    function loop() {
      if (isTabVisible && !prefersReducedMotion) {
        instance.updateContainmentCycle();
        instance.render();
      }
      requestAnimationFrame(loop);
    }

    if (!prefersReducedMotion) {
      requestAnimationFrame(loop);
    } else {
      instance.render();
    }

    return instance;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.sphere = init();
    });
  } else {
    window.sphere = init();
  }
})();
