/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - LIVING THREAT NETWORK & AUTH CONTROLLER
 * Vanilla JavaScript (No Frameworks)
 * ==============================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
  // ----------------------------------------------------------------------------
  // 1. DOM REFERENCES
  // ----------------------------------------------------------------------------
  const glassCard = document.getElementById('glass-card');
  const matrixCanvas = document.getElementById('matrix-canvas');
  const threatCanvas = document.getElementById('threat-network-canvas');
  const typewriterTitle = document.getElementById('typewriter-title');

  // Tabs
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const paneLogin = document.getElementById('pane-login');
  const paneRegister = document.getElementById('pane-register');
  const linkSwitchRegister = document.getElementById('link-switch-register');
  const linkSwitchLogin = document.getElementById('link-switch-login');

  // Form Elements
  const loginForm = document.getElementById('login-form');
  const loginUsername = document.getElementById('login-username');
  const loginPassword = document.getElementById('login-password');
  const loginEyeToggle = document.getElementById('login-eye-toggle');
  const loginUsernameError = document.getElementById('login-username-error');
  const loginPasswordError = document.getElementById('login-password-error');
  const loginGroupUser = document.getElementById('login-group-username');
  const loginGroupPass = document.getElementById('login-group-password');

  const registerForm = document.getElementById('register-form');
  const regUsername = document.getElementById('reg-username');
  const regEmail = document.getElementById('reg-email');
  const regPassword = document.getElementById('reg-password');
  const regConfirm = document.getElementById('reg-confirm');
  const regEyeToggle = document.getElementById('reg-eye-toggle');

  const regUsernameError = document.getElementById('reg-username-error');
  const regEmailError = document.getElementById('reg-email-error');
  const regPasswordError = document.getElementById('reg-password-error');
  const regConfirmError = document.getElementById('reg-confirm-error');

  const regGroupUser = document.getElementById('reg-group-username');
  const regGroupEmail = document.getElementById('reg-group-email');
  const regGroupPass = document.getElementById('reg-group-password');
  const regGroupConfirm = document.getElementById('reg-group-confirm');

  // Strength Meter Elements
  const seg1 = document.getElementById('seg-1');
  const seg2 = document.getElementById('seg-2');
  const seg3 = document.getElementById('seg-3');
  const seg4 = document.getElementById('seg-4');
  const strengthLabel = document.getElementById('strength-label');

  // Alerts & Simulation Loader
  const systemAlert = document.getElementById('system-alert');
  const alertIcon = document.getElementById('alert-icon');
  const alertMsg = document.getElementById('alert-msg');
  const simLoaderCard = document.getElementById('simulation-loading-view');
  const simProgressBar = document.getElementById('sim-progress-bar');
  const simLogText = document.getElementById('sim-log-text');
  const btnResetSim = document.getElementById('btn-reset-simulation');

  // Accessibility Check
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Global State
  let isPasswordFocused = false;
  let isPasswordRevealed = false;
  let isAccessGranted = false;
  let isTabVisible = true;

  // ----------------------------------------------------------------------------
  // 2. MATRIX CODE RAIN BACKGROUND (FIXED CANVAS)
  // ----------------------------------------------------------------------------
  if (matrixCanvas && !prefersReducedMotion) {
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

    let matrixInterval = setInterval(drawMatrix, 40);

    window.addEventListener('resize', () => {
      width = matrixCanvas.width = window.innerWidth;
      height = matrixCanvas.height = window.innerHeight;
      columns = Math.floor(width / fontSize);
      drops = Array(columns).fill(1);
    });
  }

  // ----------------------------------------------------------------------------
  // 3. TITLE TYPEWRITER EFFECT
  // ----------------------------------------------------------------------------
  const titleFullText = 'SYSTEM ACCESS';
  let titleIndex = 0;

  function typeTitle() {
    if (titleIndex < titleFullText.length) {
      typewriterTitle.textContent += titleFullText.charAt(titleIndex);
      titleIndex++;
      setTimeout(typeTitle, 80);
    }
  }
  typeTitle();

  // ----------------------------------------------------------------------------
  // 4. LIVING THREAT NETWORK (3D INTERACTIVE CANVAS ENGINE)
  // ----------------------------------------------------------------------------
  class ThreatNetworkEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = window.devicePixelRatio || 1;

      // Dimensions & Projection
      this.width = 0;
      this.height = 0;
      this.centerX = 0;
      this.centerY = 0;
      this.sphereRadius = 120;
      this.zoomScale = 1.0;
      this.targetZoom = 1.0;

      // Rotations & Speeds
      this.rotX = 0.2;
      this.rotY = 0;
      this.targetTiltX = 0.2;
      this.targetTiltY = 0;
      this.baseSpeed = 0.007;
      this.mouseSpeedBoost = 0;
      this.lastMouseX = 0;
      this.lastMouseY = 0;

      // Interactive Pulse & States
      this.keyPulse = 0;
      this.networkAlpha = 1.0;
      this.targetNetworkAlpha = 1.0;
      this.lockAlpha = 0;
      this.targetLockAlpha = 0;

      // Glitch & Success FX
      this.errorGlitch = 0; // 0 to 1
      this.successWave = 0; // 0 to 1
      this.successActive = false;

      // Sphere Geometry: Fibonacci distribution
      this.numNodes = 96;
      this.nodes = [];
      this.edges = [];
      this.initSphereGeometry();

      // Ambient Floating Particles
      this.particles = [];
      this.initParticles();

      // Threat Containment Simulation Cycle
      this.containmentTimer = 0;
      this.containmentState = 'IDLE'; // 'INFECTING', 'SHIELDING', 'IDLE'
      this.shieldWaveProgress = 0;

      this.resize();
      window.addEventListener('resize', () => this.resize());

      // Bind mouse interactions
      window.addEventListener('mousemove', (e) => this.onMouseMove(e));
    }

    initSphereGeometry() {
      this.nodes = [];
      this.edges = [];

      const phi = Math.PI * (3 - Math.sqrt(5)); // Golden angle

      for (let i = 0; i < this.numNodes; i++) {
        const y = 1 - (i / (this.numNodes - 1)) * 2; // -1 to 1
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

      // Connect nearest neighbors (distance threshold ~0.44 on unit sphere)
      const threshold = 0.44;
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
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = rect.width;
      this.height = rect.height;

      this.canvas.width = this.width * this.dpr;
      this.canvas.height = this.height * this.dpr;
      this.ctx.scale(this.dpr, this.dpr);

      this.centerX = this.width / 2;
      this.centerY = this.height * 0.44; // Slightly raised to leave space for title

      // Dynamic sphere size based on container
      this.sphereRadius = Math.min(this.width, this.height) * 0.31;
      this.sphereRadius = Math.max(95, Math.min(135, this.sphereRadius));
    }

    onMouseMove(e) {
      if (prefersReducedMotion) return;

      const rect = this.canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Tilt parallax (range -0.5 to +0.5)
      const normX = (mouseX / this.width - 0.5) * 2;
      const normY = (mouseY / this.height - 0.5) * 2;

      this.targetTiltY = Math.max(-1, Math.min(1, normX)) * 0.45;
      this.targetTiltX = Math.max(-1, Math.min(1, normY)) * 0.45;

      // Speed boost on motion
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
      this.targetNetworkAlpha = isFocused ? 0.22 : 1.0;
      this.targetLockAlpha = isFocused ? 1.0 : 0;
    }

    flashError() {
      this.errorGlitch = 1.0;
      setTimeout(() => {
        this.errorGlitch = 0;
      }, 500);
    }

    flashSuccess() {
      this.successActive = true;
      this.successWave = 0;
      this.targetZoom = 1.85;

      // Turn all nodes into clean secured state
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
        // Start an infection every ~4.5 seconds (270 frames)
        if (this.containmentTimer > 180 && !this.successActive) {
          this.containmentState = 'INFECTING';
          this.containmentTimer = 0;

          // Pick random node to seed malware infection
          const seed = Math.floor(Math.random() * this.numNodes);
          this.nodes[seed].isInfected = true;
          this.nodes[seed].infectionPulse = 1.0;
        }
      } else if (this.containmentState === 'INFECTING') {
        // Spread to neighboring nodes every 25 frames
        if (this.containmentTimer % 24 === 0) {
          const infectedNodes = this.nodes.filter(n => n.isInfected);
          if (infectedNodes.length < 8) {
            // Pick an infected node and infect one of its clean neighbors
            const source = infectedNodes[Math.floor(Math.random() * infectedNodes.length)];
            const cleanNeighbors = source.neighbors.filter(idx => !this.nodes[idx].isInfected);
            if (cleanNeighbors.length > 0) {
              const targetIdx = cleanNeighbors[Math.floor(Math.random() * cleanNeighbors.length)];
              this.nodes[targetIdx].isInfected = true;
              this.nodes[targetIdx].infectionPulse = 1.0;
            }
          }
        }

        // After spreading for ~120 frames, initiate cyan shield wave containment
        if (this.containmentTimer > 140) {
          this.containmentState = 'SHIELDING';
          this.shieldWaveProgress = -1.2; // Start sweep across sphere
          this.containmentTimer = 0;
        }
      } else if (this.containmentState === 'SHIELDING') {
        this.shieldWaveProgress += 0.035;

        // Cleanse nodes as wave passes them
        this.nodes.forEach(node => {
          if (node.isInfected && node.x < this.shieldWaveProgress) {
            node.isInfected = false;
            node.curedShimmer = 1.0;
          }
        });

        if (this.shieldWaveProgress > 1.3) {
          // Sweep complete: all contained
          this.containmentState = 'IDLE';
          this.containmentTimer = 0;
        }
      }

      // Decay pulse & shimmer FX
      this.nodes.forEach(node => {
        if (node.infectionPulse > 0) node.infectionPulse = Math.max(0, node.infectionPulse - 0.03);
        if (node.curedShimmer > 0) node.curedShimmer = Math.max(0, node.curedShimmer - 0.02);
      });
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // Smooth interpolations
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

      // Update rotations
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

      // Jitter offset if error glitch is active
      let jitterX = 0;
      let jitterY = 0;
      if (this.errorGlitch > 0) {
        jitterX = (Math.random() - 0.5) * 12 * this.errorGlitch;
        jitterY = (Math.random() - 0.5) * 8 * this.errorGlitch;
      }

      // 1. Transform and Project Sphere Nodes
      for (let i = 0; i < this.numNodes; i++) {
        const n = this.nodes[i];

        // Rotate around Y
        const x1 = n.x * cosY + n.z * sinY;
        const z1 = -n.x * sinY + n.z * cosY;

        // Rotate around X
        const y2 = n.y * cosX - z1 * sinX;
        const z2 = n.y * sinX + z1 * cosX;

        n.projZ = z2;
        const scale = fov / (fov + z2 * currentRadius + 220);
        n.scale = scale;

        n.projX = this.centerX + x1 * currentRadius * scale + jitterX;
        n.projY = this.centerY + y2 * currentRadius * scale + jitterY;
      }

      // 2. Render Ambient Dust Particles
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

      // 3. Render Connecting Edges / Lines
      ctx.save();
      for (let edge of this.edges) {
        const nA = this.nodes[edge[0]];
        const nB = this.nodes[edge[1]];

        // Average depth for line brightness
        const avgZ = (nA.projZ + nB.projZ) / 2;
        const depthAlpha = Math.max(0.06, (avgZ + 1) * 0.35);

        ctx.beginPath();
        ctx.moveTo(nA.projX, nA.projY);
        ctx.lineTo(nB.projX, nB.projY);

        if (this.errorGlitch > 0) {
          // Error flash line
          ctx.strokeStyle = `rgba(255, 46, 99, ${(depthAlpha + 0.3) * this.errorGlitch})`;
          ctx.lineWidth = 1.2;
        } else if (this.successActive) {
          // Success emerald glow line
          ctx.strokeStyle = `rgba(0, 255, 156, ${depthAlpha * 1.2})`;
          ctx.lineWidth = 1.3;
        } else if (nA.isInfected && nB.isInfected) {
          // Infected malware transmission line
          ctx.strokeStyle = `rgba(255, 46, 99, 0.85)`;
          ctx.lineWidth = 1.8;
          ctx.shadowBlur = 6;
          ctx.shadowColor = '#FF2E63';
        } else if (nA.isInfected || nB.isInfected) {
          // Border infection line
          ctx.strokeStyle = `rgba(255, 100, 120, ${depthAlpha * 0.8})`;
          ctx.lineWidth = 1.2;
        } else {
          // Normal cyber network line with keypress pulse boost
          const pulseBoost = this.keyPulse * 0.45;
          const finalAlpha = (depthAlpha * 0.75 + pulseBoost) * this.networkAlpha;
          ctx.strokeStyle = `rgba(0, 229, 255, ${finalAlpha})`;
          ctx.lineWidth = 0.85 + pulseBoost * 0.8;
        }

        ctx.stroke();
      }
      ctx.restore();

      // 4. Render Shield Sweep Wave Graphic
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

      // 5. Render Nodes (Spheres with layered 3D Bloom)
      for (let i = 0; i < this.numNodes; i++) {
        const n = this.nodes[i];
        const baseRadius = 2.4 * n.scale;
        const depthAlpha = Math.max(0.15, (n.projZ + 1) * 0.45);

        ctx.save();
        ctx.beginPath();

        if (this.errorGlitch > 0) {
          // Error red glitch node
          ctx.fillStyle = '#FF2E63';
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#FF2E63';
          ctx.arc(n.projX, n.projY, (baseRadius + 1.2) * (1 + this.errorGlitch * 0.5), 0, Math.PI * 2);
          ctx.fill();
        } else if (this.successActive) {
          // Access granted emerald node
          ctx.fillStyle = '#00FF9C';
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#00FF9C';
          ctx.arc(n.projX, n.projY, baseRadius * 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (n.isInfected) {
          // Infected malware node with expanding pulse ring
          ctx.fillStyle = '#FF2E63';
          ctx.shadowBlur = 14;
          ctx.shadowColor = '#FF2E63';
          const pulseScale = 1 + n.infectionPulse * 0.8;
          ctx.arc(n.projX, n.projY, baseRadius * 1.6 * pulseScale, 0, Math.PI * 2);
          ctx.fill();

          // Ripple ring
          if (n.infectionPulse > 0.1) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(255, 46, 99, ${n.infectionPulse * 0.8})`;
            ctx.lineWidth = 1.2;
            ctx.arc(n.projX, n.projY, baseRadius * 3.5 * (1 - n.infectionPulse), 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (n.curedShimmer > 0) {
          // Cured shimmer node
          ctx.fillStyle = '#00FF9C';
          ctx.shadowBlur = 16;
          ctx.shadowColor = '#00FF9C';
          ctx.arc(n.projX, n.projY, baseRadius * (1.3 + n.curedShimmer * 0.6), 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Normal cyan/green node with keypress pulse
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

      // 6. Center Glowing Cyber Lock Icon (Fades in on Password Focus)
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

      // Outer Rotating Halo Ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.rotY * 2);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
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

  // Instantiate Threat Network Canvas Engine
  let threatNetwork = null;
  if (threatCanvas) {
    threatNetwork = new ThreatNetworkEngine(threatCanvas);

    function mainAnimationLoop() {
      if (isTabVisible && !prefersReducedMotion) {
        threatNetwork.updateContainmentCycle();
        threatNetwork.render();
      }
      requestAnimationFrame(mainAnimationLoop);
    }

    if (!prefersReducedMotion) {
      requestAnimationFrame(mainAnimationLoop);
    } else {
      // Draw single static frame
      threatNetwork.render();
    }
  }

  // Pause animation when tab is not visible to maintain smooth performance
  document.addEventListener('visibilitychange', () => {
    isTabVisible = !document.hidden;
  });

  // ----------------------------------------------------------------------------
  // 5. KEYPRESS INTERACTION (NODES PULSE IN RHYTHM WITH TYPING)
  // ----------------------------------------------------------------------------
  function bindKeypressPulse(inputEl) {
    inputEl.addEventListener('keydown', () => {
      if (threatNetwork) threatNetwork.triggerKeyPulse();
    });
    inputEl.addEventListener('input', () => {
      if (threatNetwork) threatNetwork.triggerKeyPulse();
    });
  }

  bindKeypressPulse(loginUsername);
  bindKeypressPulse(loginPassword);
  bindKeypressPulse(regUsername);
  bindKeypressPulse(regEmail);
  bindKeypressPulse(regPassword);
  bindKeypressPulse(regConfirm);

  // ----------------------------------------------------------------------------
  // 6. PASSWORD FOCUS & LOCK ICON FADE IN
  // ----------------------------------------------------------------------------
  function bindPasswordFocus(passInput, toggleBtn) {
    passInput.addEventListener('focus', () => {
      if (isAccessGranted) return;
      isPasswordFocused = true;
      if (threatNetwork) threatNetwork.setPasswordFocus(true);
    });

    passInput.addEventListener('blur', () => {
      isPasswordFocused = false;
      if (threatNetwork) threatNetwork.setPasswordFocus(false);
    });

    toggleBtn.addEventListener('click', () => {
      isPasswordRevealed = !isPasswordRevealed;
      if (isPasswordRevealed) {
        passInput.type = 'text';
        toggleBtn.classList.add('is-revealed');
        toggleBtn.setAttribute('aria-label', 'Hide access key');
      } else {
        passInput.type = 'password';
        toggleBtn.classList.remove('is-revealed');
        toggleBtn.setAttribute('aria-label', 'Show access key');
      }
    });
  }

  bindPasswordFocus(loginPassword, loginEyeToggle);
  bindPasswordFocus(regPassword, regEyeToggle);

  // ----------------------------------------------------------------------------
  // 7. TABS NAVIGATION & SWITCHING
  // ----------------------------------------------------------------------------
  function switchTab(target) {
    clearAllErrors();
    hideAlert();

    if (target === 'login') {
      tabLogin.classList.add('active');
      tabLogin.setAttribute('aria-selected', 'true');
      tabRegister.classList.remove('active');
      tabRegister.setAttribute('aria-selected', 'false');

      paneLogin.classList.add('active');
      paneRegister.classList.remove('active');
    } else {
      tabRegister.classList.add('active');
      tabRegister.setAttribute('aria-selected', 'true');
      tabLogin.classList.remove('active');
      tabLogin.setAttribute('aria-selected', 'false');

      paneRegister.classList.add('active');
      paneLogin.classList.remove('active');
    }
  }

  tabLogin.addEventListener('click', () => switchTab('login'));
  tabRegister.addEventListener('click', () => switchTab('register'));
  linkSwitchRegister.addEventListener('click', () => switchTab('register'));
  linkSwitchLogin.addEventListener('click', () => switchTab('login'));

  // ----------------------------------------------------------------------------
  // 8. PASSWORD STRENGTH METER (REGISTER TAB)
  // ----------------------------------------------------------------------------
  regPassword.addEventListener('input', () => {
    const val = regPassword.value;
    let score = 0;

    if (val.length >= 6) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[A-Z]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;

    [seg1, seg2, seg3, seg4].forEach(s => (s.className = 'meter-segment'));

    if (val.length === 0) {
      strengthLabel.textContent = 'STRENGTH: WAITING';
      strengthLabel.style.color = 'var(--color-text-dim)';
      return;
    }

    if (score === 1) {
      seg1.classList.add('meter-weak');
      strengthLabel.textContent = 'STRENGTH: WEAK';
      strengthLabel.style.color = 'var(--cyber-red)';
    } else if (score === 2) {
      seg1.classList.add('meter-fair');
      seg2.classList.add('meter-fair');
      strengthLabel.textContent = 'STRENGTH: FAIR';
      strengthLabel.style.color = '#FFB300';
    } else if (score === 3) {
      seg1.classList.add('meter-strong');
      seg2.classList.add('meter-strong');
      seg3.classList.add('meter-strong');
      strengthLabel.textContent = 'STRENGTH: STRONG';
      strengthLabel.style.color = 'var(--neon-cyan)';
    } else if (score >= 4) {
      seg1.classList.add('meter-cyber');
      seg2.classList.add('meter-cyber');
      seg3.classList.add('meter-cyber');
      seg4.classList.add('meter-cyber');
      strengthLabel.textContent = 'STRENGTH: CYBER-GRADE';
      strengthLabel.style.color = 'var(--neon-green)';
    }
  });

  // ----------------------------------------------------------------------------
  // 9. ERROR HANDLING & CARD RED GLITCH SHAKE
  // ----------------------------------------------------------------------------
  function setFieldError(groupEl, errorEl, message) {
    groupEl.classList.add('has-error');
    errorEl.textContent = message;
    errorEl.classList.add('active');
  }

  function clearFieldError(groupEl, errorEl) {
    groupEl.classList.remove('has-error');
    errorEl.textContent = '';
    errorEl.classList.remove('active');
  }

  function clearAllErrors() {
    [loginGroupUser, loginGroupPass, regGroupUser, regGroupEmail, regGroupPass, regGroupConfirm].forEach(g => g.classList.remove('has-error'));
    [loginUsernameError, loginPasswordError, regUsernameError, regEmailError, regPasswordError, regConfirmError].forEach(e => {
      e.textContent = '';
      e.classList.remove('active');
    });
  }

  function showAlert(message, isSuccess = false) {
    systemAlert.className = 'system-alert ' + (isSuccess ? 'success' : 'error');
    alertIcon.textContent = isSuccess ? '✓' : '!';
    alertMsg.textContent = message;
  }

  function hideAlert() {
    systemAlert.className = 'system-alert';
  }

  /**
   * Triggers card red glitch shake + sphere red flash glitch on failure
   */
  function triggerFailureReaction(msg) {
    showAlert(msg, false);

    // Card glitch shake
    glassCard.classList.remove('glitch-shake');
    void glassCard.offsetWidth; // Force reflow
    glassCard.classList.add('glitch-shake');

    // Sphere flash red and glitch
    if (threatNetwork) {
      threatNetwork.flashError();
    }

    setTimeout(() => {
      glassCard.classList.remove('glitch-shake');
    }, 550);
  }

  // ----------------------------------------------------------------------------
  // 10. LOGIN FORM SUBMISSION (DEMO CHECK: admin / cyber123)
  // ----------------------------------------------------------------------------
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isAccessGranted) return;

    clearAllErrors();
    hideAlert();

    const usernameVal = loginUsername.value.trim();
    const passwordVal = loginPassword.value;

    let hasError = false;

    if (!usernameVal) {
      setFieldError(loginGroupUser, loginUsernameError, 'Agent ID / Username is required.');
      hasError = true;
    }

    if (!passwordVal) {
      setFieldError(loginGroupPass, loginPasswordError, 'Access Key / Password is required.');
      hasError = true;
    }

    if (hasError) {
      triggerFailureReaction('AUTHENTICATION REJECTED: REQUIRED FIELDS MISSING');
      return;
    }

    // Demo Authentication Check: admin / cyber123
    if (usernameVal === 'admin' && passwordVal === 'cyber123') {
      handleAccessGranted('admin');
    } else {
      setFieldError(loginGroupPass, loginPasswordError, 'Invalid security clearance credentials.');
      triggerFailureReaction('ACCESS DENIED: INVALID AGENT CREDENTIALS (HINT: admin / cyber123)');
    }
  });

  // ----------------------------------------------------------------------------
  // 11. REGISTER FORM SUBMISSION
  // ----------------------------------------------------------------------------
  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isAccessGranted) return;

    clearAllErrors();
    hideAlert();

    const u = regUsername.value.trim();
    const em = regEmail.value.trim();
    const p = regPassword.value;
    const cp = regConfirm.value;

    let hasError = false;

    if (!u || u.length < 3) {
      setFieldError(regGroupUser, regUsernameError, 'Codename must be at least 3 characters.');
      hasError = true;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!em || !emailRegex.test(em)) {
      setFieldError(regGroupEmail, regEmailError, 'Valid secure communication relay (email) required.');
      hasError = true;
    }

    if (!p || p.length < 6) {
      setFieldError(regGroupPass, regPasswordError, 'Encryption key must be at least 6 characters.');
      hasError = true;
    }

    if (p !== cp) {
      setFieldError(regGroupConfirm, regConfirmError, 'Encryption keys do not match.');
      hasError = true;
    }

    if (hasError) {
      triggerFailureReaction('ENROLLMENT HALTED: PLEASE RESOLVE VALIDATION CONFLICTS');
      return;
    }

    handleAccessGranted(u);
  });

  // ----------------------------------------------------------------------------
  // 12. ACCESS GRANTED & SIMULATION LOADER (WITH GREEN SPHERE EXPANSION)
  // ----------------------------------------------------------------------------
  function handleAccessGranted(agentName) {
    isAccessGranted = true;
    showAlert(`ACCESS GRANTED // WELCOME AGENT ${agentName.toUpperCase()}`, true);

    // Sphere turns green and zooms towards the viewer
    if (threatNetwork) {
      threatNetwork.flashSuccess();
    }

    // Hide forms, show loader card
    paneLogin.style.display = 'none';
    paneRegister.style.display = 'none';
    document.querySelector('.auth-tabs').style.display = 'none';
    simLoaderCard.classList.add('active');

    // Simulate progress bar and sandbox telemetry
    let progress = 0;
    const steps = [
      { at: 20, text: 'Bypassing hypervisor sandbox...' },
      { at: 45, text: 'Mounting virtual containment network zone...' },
      { at: 75, text: 'Decrypting malware behavior telemetry suite...' },
      { at: 100, text: 'SIMULATION ENVIRONMENT READY [SECURE SAFE SANDBOX]' }
    ];

    const timer = setInterval(() => {
      progress += 5;
      simProgressBar.style.width = `${progress}%`;

      const match = steps.find(s => s.at === progress);
      if (match) {
        simLogText.textContent = match.text;
      }

      if (progress >= 100) {
        clearInterval(timer);
      }
    }, 85);
  }

  // Reset Session
  btnResetSim.addEventListener('click', () => {
    isAccessGranted = false;
    simLoaderCard.classList.remove('active');
    paneLogin.style.display = '';
    paneRegister.style.display = '';
    document.querySelector('.auth-tabs').style.display = 'flex';
    hideAlert();
    loginPassword.value = '';
    simProgressBar.style.width = '0%';
    if (threatNetwork) threatNetwork.reset();
    switchTab('login');
  });

  // ----------------------------------------------------------------------------
  // 13. BUTTON RIPPLE EFFECT
  // ----------------------------------------------------------------------------
  document.querySelectorAll('.cyber-btn').forEach(btn => {
    btn.addEventListener('click', function(e) {
      const rippleContainer = this.querySelector('.btn-ripple-container');
      if (!rippleContainer) return;

      const rect = this.getBoundingClientRect();
      const circle = document.createElement('span');
      circle.classList.add('ripple-circle');

      const size = Math.max(rect.width, rect.height);
      circle.style.width = circle.style.height = `${size}px`;
      circle.style.left = `${e.clientX - rect.left - size / 2}px`;
      circle.style.top = `${e.clientY - rect.top - size / 2}px`;

      rippleContainer.appendChild(circle);

      setTimeout(() => circle.remove(), 600);
    });
  });
});
