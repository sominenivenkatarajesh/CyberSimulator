/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - OPERATOR DASHBOARD CONTROLLER (dashboard.js)
 * Educational Cybersecurity Training Platform & Visual Threat Simulator
 * Pure vanilla JavaScript (No Frameworks, No External Libraries)
 * ==============================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
  // ============================================================================
  // 1. SESSION & AUTHENTICATION VERIFICATION
  // ============================================================================
  let activeUser = null;
  try {
    const raw = sessionStorage.getItem('cyber_active_user') || localStorage.getItem('cyber_active_user');
    if (raw) {
      activeUser = JSON.parse(raw);
      sessionStorage.setItem('cyber_active_user', JSON.stringify(activeUser));
      localStorage.setItem('cyber_active_user', JSON.stringify(activeUser));
    }
  } catch (e) {
    activeUser = null;
  }

  function syncActiveUserSession(user) {
    if (!user) return;
    try {
      const serialized = JSON.stringify(user);
      sessionStorage.setItem('cyber_active_user', serialized);
      localStorage.setItem('cyber_active_user', serialized);
    } catch (e) {}
  }

  // Redirect to login if user is not signed in
  if (!activeUser || !activeUser.username) {
    // If not signed in, redirect to login page
    window.location.href = 'index.html';
    return;
  }

  // Populate logged-in user names
  const operatorName = activeUser.fullname || activeUser.username;
  const greetingTitle = document.getElementById('greeting-title');
  const greetFull = document.getElementById('greeting-fullname');
  const greetUser = document.getElementById('greeting-username');
  const topUsername = document.getElementById('top-username');
  const topUserSub = document.getElementById('top-user-sub');
  const userAvatar = document.getElementById('user-avatar-badge');

  if (greetFull && greetUser) {
    greetFull.textContent = operatorName;
    greetUser.textContent = `@${activeUser.username}`;
  } else if (greetingTitle) {
    greetingTitle.innerHTML = `Welcome back, <span id="greeting-fullname">${operatorName}</span> <span id="greeting-username" class="greeting-user-sub">@${activeUser.username}</span>`;
  }
  if (topUsername) topUsername.textContent = operatorName;
  if (topUserSub) topUserSub.textContent = `@${activeUser.username}`;
  if (userAvatar) {
    if (activeUser.avatar) {
      userAvatar.innerHTML = `<img src="${activeUser.avatar}" alt="Avatar" class="topbar-avatar-img" style="width:36px;height:36px;min-width:36px;min-height:36px;max-width:36px;max-height:36px;border-radius:50%;object-fit:cover;display:block;">`;
    } else {
      userAvatar.textContent = (activeUser.username.slice(0, 2)).toUpperCase();
    }
  }

  // ============================================================================
  // 2. SYNTHETIC AUDIO ENGINE (WEB AUDIO API - ZERO ASSETS REQUIRED)
  // ============================================================================
  let soundEnabled = localStorage.getItem('cyber_sound_enabled') !== 'false';
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx && typeof window.AudioContext !== 'undefined') {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  const sound = {
    click: () => {
      if (!soundEnabled) return;
      initAudio();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.04);
    },
    success: () => {
      if (!soundEnabled) return;
      initAudio();
      if (!audioCtx) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.06);
        gain.gain.setValueAtTime(0.09, audioCtx.currentTime + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + i * 0.06 + 0.2);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + i * 0.06);
        osc.stop(audioCtx.currentTime + i * 0.06 + 0.2);
      });
    },
    alert: () => {
      if (!soundEnabled) return;
      initAudio();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(350, audioCtx.currentTime);
      osc.frequency.setValueAtTime(250, audioCtx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.18);
    }
  };

  // Sound toggle button in header
  const btnSoundToggle = document.getElementById('btn-sound-toggle');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const settingToggleSound = document.getElementById('setting-toggle-sound');

  function updateSoundUI() {
    if (iconSoundOn) iconSoundOn.style.display = soundEnabled ? 'block' : 'none';
    if (iconSoundOff) iconSoundOff.style.display = soundEnabled ? 'none' : 'block';
    if (settingToggleSound) settingToggleSound.checked = soundEnabled;
  }
  updateSoundUI();

  if (btnSoundToggle) {
    btnSoundToggle.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      localStorage.setItem('cyber_sound_enabled', soundEnabled.toString());
      updateSoundUI();
      if (soundEnabled) sound.click();
    });
  }

  if (settingToggleSound) {
    settingToggleSound.addEventListener('change', (e) => {
      soundEnabled = e.target.checked;
      localStorage.setItem('cyber_sound_enabled', soundEnabled.toString());
      updateSoundUI();
    });
  }

  // ============================================================================
  // 3. MATRIX RAIN BACKGROUND ENGINE
  // ============================================================================
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let matrixActive = localStorage.getItem('cyber_matrix_enabled') !== 'false' && !prefersReducedMotion;
  let isTabVisible = true;
  let matrixInterval = null;

  document.addEventListener('visibilitychange', () => {
    isTabVisible = !document.hidden;
  });

  function startMatrixRain() {
    const canvas = document.getElementById('matrix-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const chars = '01010101XYZMALWARESIMULATOR0123456789ABCDEFｦｱｳｴｵｶｷｹｺｻｼｽｾｿﾀﾂﾃ';
    const fontSize = 14;
    let columns = Math.floor(width / fontSize);
    let drops = Array(columns).fill(1);

    function draw() {
      if (!isTabVisible || !matrixActive) return;
      ctx.fillStyle = 'rgba(5, 8, 16, 0.08)';
      ctx.fillRect(0, 0, width, height);
      ctx.font = `${fontSize}px 'Fira Code', monospace`;

      for (let i = 0; i < drops.length; i++) {
        const char = chars.charAt(Math.floor(Math.random() * chars.length));
        ctx.fillStyle = Math.random() > 0.3 ? '#00FF9C' : '#00E5FF';
        ctx.fillText(char, i * fontSize, drops[i] * fontSize);
        if (drops[i] * fontSize > height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }
    }

    if (matrixInterval) clearInterval(matrixInterval);
    matrixInterval = setInterval(draw, 45);

    window.addEventListener('resize', () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      columns = Math.floor(width / fontSize);
      drops = Array(columns).fill(1);
    });
  }

  if (matrixActive) startMatrixRain();

  // Settings matrix toggle
  const settingToggleMatrix = document.getElementById('setting-toggle-matrix');
  if (settingToggleMatrix) {
    settingToggleMatrix.checked = matrixActive;
    settingToggleMatrix.addEventListener('change', (e) => {
      matrixActive = e.target.checked;
      localStorage.setItem('cyber_matrix_enabled', matrixActive.toString());
      const canvas = document.getElementById('matrix-canvas');
      if (!matrixActive && canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      } else if (matrixActive) {
        startMatrixRain();
      }
    });
  }

  // ============================================================================
  // 4. NAVIGATION, VIEW SWITCHING & NOTIFICATIONS
  // ============================================================================
  const navLinks = document.querySelectorAll('#sidebar-nav .nav-link');
  const viewPanels = document.querySelectorAll('.dash-view-panel');
  const topbarTitle = document.getElementById('topbar-section-title');
  const mobileToggle = document.getElementById('btn-mobile-toggle');
  const sidebar = document.getElementById('cyber-sidebar');
  const sidebarOverlay = document.getElementById('sidebar-overlay');

  function switchView(targetViewId) {
    sound.click();
    navLinks.forEach((link) => {
      const isTarget = link.getAttribute('data-view') === targetViewId;
      link.classList.toggle('active', isTarget);
    });

    viewPanels.forEach((panel) => {
      const isTarget = panel.id === `view-${targetViewId}`;
      panel.classList.toggle('active-view', isTarget);
    });

    if (topbarTitle) {
      topbarTitle.innerHTML = `<span>${targetViewId.replace('-', ' ').toUpperCase()}</span>`;
    }

    // Trigger canvas resizing or redraws for active view
    if (targetViewId === 'overview') {
      setTimeout(resizeActivityChart, 50);
      if (typeof loadOverviewMetrics === 'function') loadOverviewMetrics();
    } else if (targetViewId === 'threat-map') {
      setTimeout(initThreatMap, 50);
    } else if (targetViewId === 'profile' && typeof hydrateUserProfile === 'function') {
      setTimeout(hydrateUserProfile, 50);
    } else if (targetViewId === 'learning-path' && typeof loadCourses === 'function') {
      loadCourses();
    } else if (targetViewId === 'reports' && typeof loadLeaderboard === 'function') {
      loadLeaderboard();
    }

    // Close mobile sidebar if open
    if (sidebar) sidebar.classList.remove('open');
    if (sidebarOverlay) sidebarOverlay.classList.remove('active');
  }

  navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = link.getAttribute('data-view');
      switchView(target);
    });
  });

  if (mobileToggle && sidebar) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = sidebar.classList.toggle('open');
      if (sidebarOverlay) sidebarOverlay.classList.toggle('active', isOpen);
    });
  }

  if (sidebarOverlay && sidebar) {
    sidebarOverlay.addEventListener('click', () => {
      sidebar.classList.remove('open');
      sidebarOverlay.classList.remove('active');
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar && sidebar.classList.contains('open')) {
      sidebar.classList.remove('open');
      if (sidebarOverlay) sidebarOverlay.classList.remove('active');
    }
  });

  // Notification Bell Dropdown
  const btnNotifToggle = document.getElementById('btn-notif-toggle');
  const notifDropdown = document.getElementById('notif-dropdown');
  if (btnNotifToggle && notifDropdown) {
    btnNotifToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.click();
      notifDropdown.classList.toggle('show');
    });

    document.addEventListener('click', () => {
      notifDropdown.classList.remove('show');
    });
  }

  // Logout Flow
  const btnLogout = document.getElementById('btn-sidebar-logout');
  if (btnLogout) {
    btnLogout.addEventListener('click', (e) => {
      if (e && e.preventDefault) e.preventDefault();
      try {
        if (sound && typeof sound.alert === 'function') sound.alert();
      } catch (err) {}
      try {
        sessionStorage.removeItem('cyber_active_user');
        localStorage.removeItem('cyber_active_user');
        sessionStorage.removeItem('cyber_token');
        localStorage.removeItem('cyber_token');
      } catch (e) {}
      const layout = document.querySelector('.dash-app-layout');
      if (layout) {
        layout.style.transition = 'opacity 0.4s ease-out, transform 0.4s ease-out';
        layout.style.opacity = '0';
        layout.style.transform = 'translateY(-10px)';
      }
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 300);
    });
  }

  // ============================================================================
  // 5. SECTION 1: OVERVIEW CONTROLLER (STATS, LIVE CHART & LOGS)
  // ============================================================================
  // Animated Counters
  function animateCounter(el, target, suffix = '', duration = 1200) {
    if (!el) return;
    const start = 0;
    const startTime = performance.now();
    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const current = Math.floor(progress * (target - start) + start);
      el.textContent = `${current}${suffix}`;
      if (progress < 1) requestAnimationFrame(step);
      else el.textContent = `${target}${suffix}`;
    }
    requestAnimationFrame(step);
  }

  animateCounter(document.getElementById('counter-threats'), 142);
  animateCounter(document.getElementById('counter-sims'), 18);
  animateCounter(document.getElementById('counter-streak'), 7, ' DAYS');

  // Live Threat Activity Line Chart (Canvas - No Libraries)
  const chartCanvas = document.getElementById('threat-activity-chart');
  let chartData = [32, 45, 38, 52, 68, 61, 74, 58, 65, 82, 70, 78, 88, 76, 92, 84];

  function drawActivityChart() {
    if (!chartCanvas || !isTabVisible) return;
    const ctx = chartCanvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = chartCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    chartCanvas.width = rect.width * dpr;
    chartCanvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const padX = 35;
    const padY = 25;

    ctx.clearRect(0, 0, w, h);

    // Draw Grid Lines
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let y = padY; y <= h - padY; y += (h - 2 * padY) / 4) {
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(w - padX, y);
      ctx.stroke();
    }

    const minVal = 20;
    const maxVal = 100;
    const stepX = (w - 2 * padX) / (chartData.length - 1);

    const points = chartData.map((val, idx) => ({
      x: padX + idx * stepX,
      y: h - padY - ((val - minVal) / (maxVal - minVal)) * (h - 2 * padY)
    }));

    // Area Gradient Fill
    const grad = ctx.createLinearGradient(0, padY, 0, h - padY);
    grad.addColorStop(0, 'rgba(0, 229, 255, 0.35)');
    grad.addColorStop(1, 'rgba(0, 229, 255, 0.0)');

    ctx.beginPath();
    ctx.moveTo(points[0].x, h - padY);
    ctx.lineTo(points[0].x, points[0].y);

    for (let i = 0; i < points.length - 1; i++) {
      const cx = (points[i].x + points[i + 1].x) / 2;
      const cy = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, cx, cy);
    }
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    ctx.lineTo(points[points.length - 1].x, h - padY);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Line Path
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 0; i < points.length - 1; i++) {
      const cx = (points[i].x + points[i + 1].x) / 2;
      const cy = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, cx, cy);
    }
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    ctx.strokeStyle = '#00E5FF';
    ctx.lineWidth = 2.5;
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#00E5FF';
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Glowing Dot on Most Recent Point
    const lastP = points[points.length - 1];
    ctx.beginPath();
    ctx.arc(lastP.x, lastP.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#00FF9C';
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#00FF9C';
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function resizeActivityChart() {
    drawActivityChart();
  }
  window.addEventListener('resize', resizeActivityChart);
  setTimeout(resizeActivityChart, 100);

  // Live update chart every 2 seconds
  setInterval(() => {
    if (!isTabVisible) return;
    const last = chartData[chartData.length - 1];
    const delta = (Math.random() - 0.48) * 22;
    const nextVal = Math.min(98, Math.max(28, Math.round(last + delta)));
    chartData.shift();
    chartData.push(nextVal);
    drawActivityChart();
  }, 2000);

  // Streaming Mini Terminal
  const streamLogs = document.getElementById('stream-terminal-logs');
  const fakeSampleNames = [
    'trojan_demo.sim',
    'ransomware_canary.bin',
    'dropper_eval.exe',
    'beacon_agent.dll',
    'exploit_sample_cve.py',
    'botnet_zombie_cfg.dat'
  ];
  const fakeActions = [
    'Quarantined sample',
    'Disassembled PE headers of',
    'Extracted SHA-256 fingerprint for',
    'Blocked C2 outbound beacon to',
    'Sandbox sandbox-01 scrubbed after executing',
    'Dynamic API hooks monitored on'
  ];

  setInterval(() => {
    if (!streamLogs || !isTabVisible) return;
    const now = new Date().toTimeString().split(' ')[0];
    const sample = fakeSampleNames[Math.floor(Math.random() * fakeSampleNames.length)];
    const act = fakeActions[Math.floor(Math.random() * fakeActions.length)];
    const p = document.createElement('p');
    p.textContent = `> [${now}] ${act} ${sample}`;
    p.style.opacity = '0';
    p.style.transition = 'opacity 0.25s ease';
    streamLogs.appendChild(p);
    setTimeout(() => { p.style.opacity = '1'; }, 10);
    while (streamLogs.children.length > 7) {
      streamLogs.removeChild(streamLogs.firstChild);
    }
  }, 3200);

  // ============================================================================
  // 6. SECTION 2: SIMULATIONS CONTROLLER & INTERACTIVE LAB MODAL
  // ============================================================================
  const filterBtns = document.querySelectorAll('.sim-filter-bar .filter-btn');
  const scenarioCards = document.querySelectorAll('.sim-scenario-card');

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.getAttribute('data-filter');

      scenarioCards.forEach((card) => {
        const diff = card.getAttribute('data-diff');
        if (filter === 'all' || diff === filter) {
          card.style.display = 'flex';
        } else {
          card.style.display = 'none';
        }
      });
    });
  });

  // Interactive Simulation Modal Engine
  const simModal = document.getElementById('sim-active-modal');
  const btnAbortSim = document.getElementById('btn-abort-simulation');
  const modalSimName = document.getElementById('modal-sim-name');
  const modalSimIcon = document.getElementById('modal-sim-icon');
  const modalSimDiff = document.getElementById('modal-sim-diff');
  const simCountdown = document.getElementById('sim-countdown-timer');
  const simScoreEl = document.getElementById('sim-live-score');
  const infectionBarFill = document.getElementById('sim-infection-fill');
  const simTerminal = document.getElementById('sim-scenario-terminal');
  const simOutcomeOverlay = document.getElementById('sim-outcome-overlay');

  const outcomeGrade = document.getElementById('outcome-grade');
  const outcomeTitle = document.getElementById('outcome-title');
  const outcomeFinalScore = document.getElementById('outcome-final-score');
  const outcomeStoppedPct = document.getElementById('outcome-stopped-pct');
  const outcomeElapsedTime = document.getElementById('outcome-elapsed-time');
  const outcomeDebriefText = document.getElementById('outcome-debrief-text');
  const btnReplaySim = document.getElementById('btn-replay-sim');
  const btnExitSim = document.getElementById('btn-exit-sim');

  const topologyCanvas = document.getElementById('sim-topology-canvas');

  const scenarioConfigs = {
    phishing: {
      name: 'Phishing Email Attack',
      icon: '✉️',
      diff: 'EASY LAB',
      debrief: 'Attack Vector: Deceptive social engineering lure exploiting executive authority. In real environments, implement DMARC/DKIM email authentication, security awareness training, and automated link sandbox inspection.'
    },
    ransomware: {
      name: 'Ransomware Outbreak Containment',
      icon: '🔒',
      diff: 'HARD LAB',
      debrief: 'Attack Vector: High-speed asymmetric encryption targeting local and mapped network shares. Real defense mandates immutable volume shadow copies, strict zero-trust subnet micro-segmentation, and canary file tripwires.'
    },
    trojan: {
      name: 'Trojan in a Download',
      icon: '📦',
      diff: 'MEDIUM LAB',
      debrief: 'Attack Vector: Masqueraded binary establishing a persistent background reverse-shell. Real defense requires software execution whitelisting (AppLocker/WDAC), EDR behavioral monitoring, and egress network inspection.'
    },
    worm: {
      name: 'Self-Propagating Worm',
      icon: '🐛',
      diff: 'HARD LAB',
      debrief: 'Attack Vector: Autonomous network worm spreading via unpatched SMB (Port 445) protocol flaws. Real defense requires disabling legacy SMBv1, timely vulnerability patching, and strict east-west firewall boundaries.'
    },
    keylogger: {
      name: 'Keylogger Detection',
      icon: '⌨️',
      diff: 'MEDIUM LAB',
      debrief: 'Attack Vector: Low-level API keyboard hooking via SetWindowsHookEx to steal plaintext keys. Defense involves kernel PatchGuard, credential guard virtualization, and physical FIDO2 hardware tokens.'
    },
    botnet: {
      name: 'Botnet C2 Takedown',
      icon: '🤖',
      diff: 'HARD LAB',
      debrief: 'Attack Vector: Coordinated swarm of compromised zombie IoT endpoints generating volumetric floods. Defense requires DNS sinkholing, BGP Anycast scrubbing centers, and rate-limiting perimeter mitigation.'
    }
  };

  let simActive = false;
  let currentScenarioKey = 'ransomware';
  let simTimeRemaining = 60;
  let simScore = 1000;
  let simInfectionPct = 15;
  let simTimerInterval = null;
  let simNodes = [];
  let simLinks = [];

  function initTopologyCanvas() {
    if (!topologyCanvas) return;
    const rect = topologyCanvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    topologyCanvas.width = rect.width * dpr;
    topologyCanvas.height = rect.height * dpr;
    const ctx = topologyCanvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const cx = rect.width / 2;
    const cy = rect.height / 2;

    simNodes = [
      { id: 'gw', name: 'Perimeter Gateway', x: cx, y: cy - 120, infected: false, isolated: false },
      { id: 'srv', name: 'Domain Controller', x: cx - 110, y: cy - 30, infected: false, isolated: false },
      { id: 'db', name: 'Backup Storage', x: cx + 110, y: cy - 30, infected: false, isolated: false },
      { id: 'w1', name: 'Workstation 01 (Patient 0)', x: cx - 140, y: cy + 90, infected: true, isolated: false },
      { id: 'w2', name: 'Workstation 02', x: cx, y: cy + 100, infected: false, isolated: false },
      { id: 'w3', name: 'Workstation 03', x: cx + 140, y: cy + 90, infected: false, isolated: false }
    ];

    simLinks = [
      ['gw', 'srv'],
      ['gw', 'db'],
      ['srv', 'w1'],
      ['srv', 'w2'],
      ['db', 'w3'],
      ['w1', 'w2'],
      ['w2', 'w3']
    ];
  }

  function renderTopology() {
    if (!topologyCanvas || !simActive) return;
    const ctx = topologyCanvas.getContext('2d');
    const rect = topologyCanvas.parentElement.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Draw Links
    simLinks.forEach(([fromId, toId]) => {
      const from = simNodes.find((n) => n.id === fromId);
      const to = simNodes.find((n) => n.id === toId);
      if (!from || !to) return;

      const isSevered = from.isolated || to.isolated;
      const isInfectedLine = from.infected && to.infected;

      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);

      if (isSevered) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.setLineDash([4, 4]);
      } else if (isInfectedLine) {
        ctx.strokeStyle = '#FF2E63';
        ctx.setLineDash([]);
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.4)';
        ctx.setLineDash([]);
        ctx.lineWidth = 1.5;
      }
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // Draw Nodes
    simNodes.forEach((node) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(node.x, node.y, 16, 0, Math.PI * 2);

      if (node.isolated) {
        ctx.fillStyle = '#64748B';
        ctx.strokeStyle = '#94A3B8';
      } else if (node.infected) {
        ctx.fillStyle = '#FF2E63';
        ctx.shadowBlur = 18;
        ctx.shadowColor = '#FF2E63';
        ctx.strokeStyle = '#fff';
      } else {
        ctx.fillStyle = '#050810';
        ctx.strokeStyle = '#00FF9C';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00FF9C';
      }

      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Node Label
      ctx.font = "10px 'Fira Code', monospace";
      ctx.fillStyle = node.infected ? '#FF2E63' : (node.isolated ? '#64748B' : '#00E5FF');
      ctx.textAlign = 'center';
      ctx.fillText(node.name, node.x, node.y + 30);
    });

    if (simActive) requestAnimationFrame(renderTopology);
  }

  function startScenario(scenarioKey) {
    currentScenarioKey = scenarioKey;
    const cfg = scenarioConfigs[scenarioKey] || scenarioConfigs.ransomware;
    if (modalSimName) modalSimName.textContent = cfg.name;
    if (modalSimIcon) modalSimIcon.textContent = cfg.icon;
    if (modalSimDiff) modalSimDiff.textContent = cfg.diff;

    simActive = true;
    simTimeRemaining = 60;
    simScore = 1000;
    simInfectionPct = 20;

    if (simOutcomeOverlay) simOutcomeOverlay.classList.remove('show');
    if (simModal) simModal.classList.add('active');

    if (simTerminal) {
      simTerminal.innerHTML = `<p>> [T+0s] Simulation armed. Attack vector: ${cfg.name}.</p>`;
    }

    initTopologyCanvas();
    renderTopology();

    if (simTimerInterval) clearInterval(simTimerInterval);
    simTimerInterval = setInterval(() => {
      if (!simActive) return;
      simTimeRemaining--;
      if (simCountdown) {
        const mins = String(Math.floor(simTimeRemaining / 60)).padStart(2, '0');
        const secs = String(simTimeRemaining % 60).padStart(2, '0');
        simCountdown.textContent = `${mins}:${secs}`;
      }

      // Infection naturally advances if not isolated
      const uncontainedInfected = simNodes.some((n) => n.infected && !n.isolated);
      if (uncontainedInfected) {
        simInfectionPct = Math.min(100, simInfectionPct + 2.5);
        simScore = Math.max(100, simScore - 12);
      }

      if (infectionBarFill) infectionBarFill.style.width = `${simInfectionPct}%`;
      if (simScoreEl) simScoreEl.textContent = simScore;

      // Random spreading chance
      if (simTimeRemaining % 8 === 0 && uncontainedInfected) {
        const cleanNodes = simNodes.filter((n) => !n.infected && !n.isolated);
        if (cleanNodes.length > 0 && Math.random() > 0.4) {
          const target = cleanNodes[Math.floor(Math.random() * cleanNodes.length)];
          target.infected = true;
          logSimEvent(`WARNING: Lateral malware execution detected on ${target.name}!`);
          sound.alert();
        }
      }

      if (simTimeRemaining <= 0 || simInfectionPct >= 100) {
        endSimulation(false);
      }
    }, 1000);
  }

  function logSimEvent(text) {
    if (!simTerminal) return;
    const p = document.createElement('p');
    p.textContent = `> ${text}`;
    simTerminal.appendChild(p);
    simTerminal.scrollTop = simTerminal.scrollHeight;
  }

  function endSimulation(isSuccess) {
    simActive = false;
    clearInterval(simTimerInterval);

    const cfg = scenarioConfigs[currentScenarioKey];
    const finalScore = isSuccess ? Math.max(700, simScore) : Math.min(450, simScore);
    const stoppedPct = isSuccess ? Math.max(80, 100 - Math.round(simInfectionPct)) : 25;
    const elapsed = 60 - simTimeRemaining;

    if (outcomeFinalScore) outcomeFinalScore.textContent = `${finalScore} PTS`;
    if (outcomeStoppedPct) outcomeStoppedPct.textContent = `${stoppedPct}% STOPPED`;
    if (outcomeElapsedTime) outcomeElapsedTime.textContent = `${elapsed}s`;

    if (isSuccess) {
      sound.success();
      if (outcomeGrade) {
        outcomeGrade.textContent = finalScore > 900 ? 'S' : (finalScore > 800 ? 'A' : 'B');
        outcomeGrade.style.color = 'var(--neon-green)';
      }
      if (outcomeTitle) {
        outcomeTitle.textContent = 'PERIMETER CONTAINED // THREAT NEUTRALIZED';
        outcomeTitle.style.color = 'var(--color-white)';
      }
    } else {
      sound.alert();
      if (outcomeGrade) {
        outcomeGrade.textContent = 'F';
        outcomeGrade.style.color = 'var(--cyber-red)';
      }
      if (outcomeTitle) {
        outcomeTitle.textContent = 'CONTAINMENT FAILURE // SUBNET BREACHED';
        outcomeTitle.style.color = 'var(--cyber-red)';
      }
    }

    if (outcomeDebriefText) {
      outcomeDebriefText.innerHTML = `<strong>CYBERSECURITY ANALYSIS & DEBRIEF:</strong><br>${cfg.debrief}`;
    }

    // Save report to localStorage
    saveSimulationReport({
      scenario: cfg.name,
      difficulty: cfg.diff.replace(' LAB', ''),
      score: finalScore,
      infectionStopped: `${stoppedPct}%`,
      actionsTaken: isSuccess ? 'Isolate, Block C2, Scrub' : 'Delay / Uncontained',
      status: isSuccess ? 'Contained' : 'Breached'
    });

    if (simOutcomeOverlay) simOutcomeOverlay.classList.add('show');
  }

  // Bind Start Simulation Buttons
  document.querySelectorAll('.btn-start-sim').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      const simId = btn.getAttribute('data-sim-id');
      startScenario(simId);
    });
  });

  if (btnAbortSim) {
    btnAbortSim.addEventListener('click', () => {
      simActive = false;
      clearInterval(simTimerInterval);
      if (simModal) simModal.classList.remove('active');
    });
  }

  if (btnExitSim) {
    btnExitSim.addEventListener('click', () => {
      if (simModal) simModal.classList.remove('active');
      switchView('reports');
    });
  }

  if (btnReplaySim) {
    btnReplaySim.addEventListener('click', () => {
      startScenario(currentScenarioKey);
    });
  }

  // Defender Actions Buttons
  document.querySelectorAll('.btn-action').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!simActive) return;
      const action = btn.getAttribute('data-action');
      sound.click();

      if (action === 'isolate') {
        const target = simNodes.find((n) => n.id === 'w1');
        if (target) {
          target.isolated = true;
          logSimEvent('ACTION APPLIED: Workstation 01 isolated from network fabric. Lateral infection halted!');
          simInfectionPct = Math.max(0, simInfectionPct - 15);
          simScore += 120;
        }
      } else if (action === 'block') {
        logSimEvent('ACTION APPLIED: Perimeter firewall ACL deployed. External C2 IP blacklisted.');
        simInfectionPct = Math.max(0, simInfectionPct - 10);
        simScore += 100;
      } else if (action === 'scan') {
        logSimEvent('ACTION APPLIED: Heuristic memory scan complete. Clean hosts verified.');
        simScore += 80;
      } else if (action === 'restore') {
        const db = simNodes.find((n) => n.id === 'db');
        if (db && !db.infected) {
          logSimEvent('ACTION APPLIED: Immutable snapshot rollback initiated. Data integrity preserved!');
          simInfectionPct = Math.max(0, simInfectionPct - 35);
          simScore += 200;
        }
      } else if (action === 'ignore') {
        logSimEvent('WARNING: Defender chose to wait. Lateral reconnaissance progressing.');
        simInfectionPct += 12;
      }

      if (simInfectionPct <= 5) {
        endSimulation(true);
      }
    });
  });

  // ============================================================================
  // 7. SECTION 3: THREAT MAP CANVAS CONTROLLER (WORLD MAP & ATTACK ARCS)
  // ============================================================================
  const threatMapCanvas = document.getElementById('threat-map-canvas');
  const threatMapTooltip = document.getElementById('threat-map-tooltip');
  let threatMapAnimId = null;

  const mapNodes = [
    { name: 'Tokyo Node', xPct: 0.85, yPct: 0.38, attacks: 4820 },
    { name: 'Frankfurt Hub', xPct: 0.52, yPct: 0.32, attacks: 6140 },
    { name: 'London Relay', xPct: 0.48, yPct: 0.28, attacks: 5310 },
    { name: 'New York Gateway', xPct: 0.28, yPct: 0.34, attacks: 5890 },
    { name: 'San Francisco Hub', xPct: 0.18, yPct: 0.36, attacks: 4920 },
    { name: 'Singapore Node', xPct: 0.78, yPct: 0.58, attacks: 3980 },
    { name: 'Sydney Terminal', xPct: 0.89, yPct: 0.78, attacks: 2450 },
    { name: 'São Paulo Gateway', xPct: 0.35, yPct: 0.74, attacks: 2180 },
    { name: 'Mumbai Relay', xPct: 0.69, yPct: 0.46, attacks: 3840 },
    { name: 'Zurich Secure Vault', xPct: 0.51, yPct: 0.34, attacks: 1980 }
  ];

  let attackArcs = [];

  function spawnAttackArc() {
    const srcIdx = Math.floor(Math.random() * mapNodes.length);
    let dstIdx = Math.floor(Math.random() * mapNodes.length);
    while (dstIdx === srcIdx) dstIdx = Math.floor(Math.random() * mapNodes.length);

    const colors = ['#00E5FF', '#FF2E63', '#FFB300', '#B026FF', '#00FF9C'];
    attackArcs.push({
      src: mapNodes[srcIdx],
      dst: mapNodes[dstIdx],
      progress: 0,
      speed: 0.015 + Math.random() * 0.015,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }

  function initThreatMap() {
    if (!threatMapCanvas) return;
    const rect = threatMapCanvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    threatMapCanvas.width = rect.width * dpr;
    threatMapCanvas.height = rect.height * dpr;
    const ctx = threatMapCanvas.getContext('2d');
    ctx.scale(dpr, dpr);

    function loop() {
      if (!isTabVisible) {
        threatMapAnimId = requestAnimationFrame(loop);
        return;
      }
      ctx.clearRect(0, 0, rect.width, rect.height);

      // Draw Stylized Cyber World Grid Dots
      ctx.fillStyle = 'rgba(0, 229, 255, 0.08)';
      for (let x = 20; x < rect.width - 20; x += 22) {
        for (let y = 20; y < rect.height - 20; y += 22) {
          ctx.beginPath();
          ctx.arc(x, y, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Spawn Arcs
      if (attackArcs.length < 9 && Math.random() > 0.88) {
        spawnAttackArc();
      }

      // Draw Arcs
      for (let i = attackArcs.length - 1; i >= 0; i--) {
        const arc = attackArcs[i];
        arc.progress += arc.speed;

        const x1 = arc.src.xPct * rect.width;
        const y1 = arc.src.yPct * rect.height;
        const x2 = arc.dst.xPct * rect.width;
        const y2 = arc.dst.yPct * rect.height;

        const mx = (x1 + x2) / 2;
        const my = Math.min(y1, y2) - 60; // Curved apex

        // Bezier Arc Path
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(mx, my, x2, y2);
        ctx.strokeStyle = arc.color + '44';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Flying Head
        const t = arc.progress;
        const qx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2;
        const qy = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2;

        ctx.beginPath();
        ctx.arc(qx, qy, 3, 0, Math.PI * 2);
        ctx.fillStyle = arc.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = arc.color;
        ctx.fill();
        ctx.restore();

        if (arc.progress >= 1) {
          attackArcs.splice(i, 1);
        }
      }

      // Draw Nodes
      mapNodes.forEach((node) => {
        const nx = node.xPct * rect.width;
        const ny = node.yPct * rect.height;

        ctx.save();
        ctx.beginPath();
        ctx.arc(nx, ny, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#050810';
        ctx.strokeStyle = '#00E5FF';
        ctx.lineWidth = 2;
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#00E5FF';
        ctx.fill();
        ctx.stroke();

        // Pulsing ring
        ctx.beginPath();
        ctx.arc(nx, ny, 12, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
        ctx.stroke();
        ctx.restore();

        // Node Title
        ctx.font = "9px 'Fira Code', monospace";
        ctx.fillStyle = '#E2E8F0';
        ctx.textAlign = 'center';
        ctx.fillText(node.name, nx, ny + 18);
      });

      threatMapAnimId = requestAnimationFrame(loop);
    }

    if (threatMapAnimId) cancelAnimationFrame(threatMapAnimId);
    threatMapAnimId = requestAnimationFrame(loop);
  }

  // Tooltip interaction on Threat Map
  if (threatMapCanvas && threatMapTooltip) {
    threatMapCanvas.addEventListener('mousemove', (e) => {
      const rect = threatMapCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      let found = null;
      for (const node of mapNodes) {
        const nx = node.xPct * rect.width;
        const ny = node.yPct * rect.height;
        const dist = Math.hypot(mx - nx, my - ny);
        if (dist < 22) {
          found = node;
          break;
        }
      }

      if (found) {
        threatMapTooltip.style.display = 'block';
        threatMapTooltip.style.left = `${mx + 12}px`;
        threatMapTooltip.style.top = `${my - 20}px`;
        threatMapTooltip.innerHTML = `<strong>${found.name}</strong><br>Status: PROTECTED<br>Packets Intercepted: ${found.attacks.toLocaleString()}`;
      } else {
        threatMapTooltip.style.display = 'none';
      }
    });

    threatMapCanvas.addEventListener('mouseleave', () => {
      threatMapTooltip.style.display = 'none';
    });
  }

  // ============================================================================
  // 8. SECTION 4: DETECTION LAB (TRIAGE QUIZ ENGINE)
  // ============================================================================
  const quizBank = [
    {
      type: 'EMAIL LURE',
      source: 'security@paypa1-update.com',
      target: 'finance-dept@corporate.local',
      subject: 'URGENT: Unauthorized access detected. Verify immediately.',
      body: 'Your enterprise account has been flagged for abnormal data transfers. Click here within 10 minutes to verify your credentials: http://login.paypa1-verify-secure.com/auth',
      isMalicious: true,
      explanation: 'Lookalike domain "paypa1-update.com" with digit "1" replacing "l", unencrypted HTTP link, and manufactured time-urgency.'
    },
    {
      type: 'GITHUB AUTH',
      source: 'noreply@github.com',
      target: 'dev-team@corporate.local',
      subject: '[GitHub] A new personal access token has been generated',
      body: 'A personal access token (workflow_deploy) was recently created on your account. If this was you, no action is needed.',
      isMalicious: false,
      explanation: 'Legitimate security dispatch with valid SPF/DKIM headers, standard non-urgent advisory, and no suspicious external redirection.'
    },
    {
      type: 'ATTACHMENT',
      source: 'recruiting@external-agency.com',
      target: 'hr@corporate.local',
      subject: 'Candidate Resume for Senior Architect Position',
      body: 'Attached is the candidate dossier. Please review: Candidate_Dossier_2026.pdf.exe (Encrypted Archive)',
      isMalicious: true,
      explanation: 'Deceptive double extension (".pdf.exe"). Executable binary masquerading as a harmless PDF document.'
    },
    {
      type: 'URL LINK',
      source: 'relay-monitor',
      target: 'browser-proxy',
      subject: 'Outbound HTTP Request Evaluation',
      body: 'Request target: https://login.micros0ft-verify.com/oauth2/token?redirect_uri=corp-sso',
      isMalicious: true,
      explanation: 'Deceptive typo-squatted domain "micros0ft" using zero instead of letter "o" designed to harvest SSO OAuth credentials.'
    },
    {
      type: 'IT HELPDESK',
      source: 'helpdesk@corporate.local',
      target: 'all-employees@corporate.local',
      subject: 'Scheduled Maintenance: Sunday 02:00 UTC',
      body: 'Internal VPN gateway firmware update scheduled for this Sunday. Details available on intranet: https://intranet.corporate.local/wiki/maintenance',
      isMalicious: false,
      explanation: 'Standard verified internal intranet communication with internal domain addressing and no credential requests.'
    },
    {
      type: 'MACRO SCRIPT',
      source: 'accounting@partner-vendor.com',
      target: 'purchasing@corporate.local',
      subject: 'Q4 Invoice Overdue Notice',
      body: 'Please open Invoice_84920.xlsm and enable macros to execute dynamic invoice decryption table.',
      isMalicious: true,
      explanation: 'Suspicious request to enable Excel VBA Macros (.xlsm). Common vector used to launch PowerShell fileless droppers.'
    },
    {
      type: 'CLOUD STORAGE',
      source: 'no-reply@dropbox.com',
      target: 'marketing@corporate.local',
      subject: 'Design assets shared with you',
      body: 'Alex Mercer shared "Brand_Kit_2026" with you on Dropbox. Click view to access verified shared folder.',
      isMalicious: false,
      explanation: 'Standard verified cloud collaboration dispatch with verified sender certificates.'
    },
    {
      type: 'SMS PHISH',
      source: '+1-800-ALERT-SEC',
      target: 'mobile-endpoint',
      subject: 'Mobile Dispatch Gateway',
      body: 'CRITICAL: Your bank account will be suspended in 15 mins due to unauthorized login. Reactivate at bit.ly/bank-security-fast',
      isMalicious: true,
      explanation: 'Shortened obfuscated URL (bit.ly) combined with urgency and financial extortion phrasing.'
    }
  ];

  let currentQuizIndex = 0;
  let quizQuestions = [];
  let quizScore = 0;

  function initQuizRound() {
    quizQuestions = [...quizBank].sort(() => Math.random() - 0.5).slice(0, 5);
    currentQuizIndex = 0;
    quizScore = 0;

    const completedBox = document.getElementById('quiz-completed-box');
    const artifactFrame = document.getElementById('artifact-frame');
    const decisionButtons = document.getElementById('decision-buttons-row');
    if (completedBox) completedBox.style.display = 'none';
    if (artifactFrame) artifactFrame.style.display = 'block';
    if (decisionButtons) decisionButtons.style.display = 'grid';

    displayQuizQuestion();
  }

  function displayQuizQuestion() {
    const q = quizQuestions[currentQuizIndex];
    if (!q) return;

    const counter = document.getElementById('quiz-question-counter');
    const fill = document.getElementById('quiz-progress-fill');
    const typeBadge = document.getElementById('artifact-type-badge');
    const srcEl = document.getElementById('artifact-source');
    const tgtEl = document.getElementById('artifact-target');
    const subjEl = document.getElementById('artifact-subject');
    const bodyEl = document.getElementById('artifact-body-text');
    const feedbackBox = document.getElementById('quiz-feedback-box');
    const scoreBadge = document.getElementById('quiz-score-badge');

    if (counter) counter.textContent = `Artifact ${currentQuizIndex + 1} of ${quizQuestions.length}`;
    if (fill) fill.style.width = `${((currentQuizIndex + 1) / quizQuestions.length) * 100}%`;
    if (typeBadge) typeBadge.textContent = q.type;
    if (srcEl) srcEl.textContent = q.source;
    if (tgtEl) tgtEl.textContent = q.target;
    if (subjEl) subjEl.textContent = q.subject;
    if (bodyEl) bodyEl.textContent = q.body;
    if (feedbackBox) feedbackBox.style.display = 'none';
    if (scoreBadge) scoreBadge.textContent = `SCORE: ${quizScore} / ${currentQuizIndex}`;

    const btns = document.querySelectorAll('.btn-decision');
    btns.forEach((b) => (b.disabled = false));
  }

  function handleQuizChoice(userChoseMalicious) {
    const q = quizQuestions[currentQuizIndex];
    const isCorrect = userChoseMalicious === q.isMalicious;
    if (isCorrect) {
      quizScore++;
      sound.success();
    } else {
      sound.alert();
    }

    const btns = document.querySelectorAll('.btn-decision');
    btns.forEach((b) => (b.disabled = true));

    const feedbackBox = document.getElementById('quiz-feedback-box');
    const headline = document.getElementById('feedback-headline');
    const explanation = document.getElementById('feedback-explanation');

    if (feedbackBox && headline && explanation) {
      feedbackBox.className = 'quiz-feedback-box ' + (isCorrect ? 'correct' : 'incorrect');
      headline.textContent = isCorrect
        ? (q.isMalicious ? 'CORRECT // THREAT ACCURATELY DETECTED' : 'CORRECT // VERIFIED AS BENIGN')
        : (q.isMalicious ? 'MISSED DETECTION // ARTIFACT IS MALICIOUS' : 'FALSE POSITIVE // ARTIFACT IS BENIGN');
      explanation.textContent = q.explanation;
      feedbackBox.style.display = 'block';
    }

    const scoreBadge = document.getElementById('quiz-score-badge');
    if (scoreBadge) scoreBadge.textContent = `SCORE: ${quizScore} / ${currentQuizIndex + 1}`;
  }

  const btnSafe = document.getElementById('btn-choice-safe');
  const btnMalicious = document.getElementById('btn-choice-malicious');
  const btnNextQ = document.getElementById('btn-next-question');
  const btnRestartQuiz = document.getElementById('btn-restart-quiz');

  if (btnSafe) btnSafe.addEventListener('click', () => handleQuizChoice(false));
  if (btnMalicious) btnMalicious.addEventListener('click', () => handleQuizChoice(true));

  if (btnNextQ) {
    btnNextQ.addEventListener('click', () => {
      sound.click();
      currentQuizIndex++;
      if (currentQuizIndex < quizQuestions.length) {
        displayQuizQuestion();
      } else {
        // End of round
        const completedBox = document.getElementById('quiz-completed-box');
        const artifactFrame = document.getElementById('artifact-frame');
        const decisionButtons = document.getElementById('decision-buttons-row');
        const feedbackBox = document.getElementById('quiz-feedback-box');
        const finalSummary = document.getElementById('quiz-final-summary');

        if (artifactFrame) artifactFrame.style.display = 'none';
        if (decisionButtons) decisionButtons.style.display = 'none';
        if (feedbackBox) feedbackBox.style.display = 'none';
        if (completedBox) completedBox.style.display = 'block';
        if (finalSummary) {
          const pct = Math.round((quizScore / quizQuestions.length) * 100);
          finalSummary.textContent = `Round Complete! You scored ${quizScore}/${quizQuestions.length} (${pct}% Accuracy).`;
        }
      }
    });
  }

  if (btnRestartQuiz) {
    btnRestartQuiz.addEventListener('click', () => {
      sound.click();
      initQuizRound();
    });
  }
  initQuizRound();

  // ============================================================================
  // 9. SECTION 5: LEARNING PATH (ROADMAP & BADGES)
  // ============================================================================
  document.querySelectorAll('.badge-item-card').forEach((badge) => {
    badge.addEventListener('click', () => {
      sound.click();
      const name = badge.getAttribute('data-badge');
      alert(`[ACCREDITED SIMULATOR BADGE]\nBadge: ${name}\nStatus: Verified in local security profile.`);
    });
  });

  // ============================================================================
  // 10. SECTION 6: REPORTS & CSV EXPORT
  // ============================================================================
  const STORAGE_REPORTS_KEY = 'cyber_simulation_reports';

  function getStoredReports() {
    try {
      const data = localStorage.getItem(STORAGE_REPORTS_KEY);
      if (data) return JSON.parse(data);
    } catch (e) {}

    // Seed realistic baseline reports if empty
    const baseline = [
      { date: '2026-11-06 14:20', scenario: 'Ransomware Outbreak', difficulty: 'Hard', score: 940, infectionStopped: '92%', actionsTaken: 'Isolate, Rollback', status: 'Contained' },
      { date: '2026-11-06 11:45', scenario: 'Phishing Email Attack', difficulty: 'Easy', score: 980, infectionStopped: '100%', actionsTaken: 'DMARC, Quarantine', status: 'Contained' },
      { date: '2026-11-05 16:10', scenario: 'Worm Spread', difficulty: 'Hard', score: 820, infectionStopped: '85%', actionsTaken: 'Port 445 Drop', status: 'Contained' },
      { date: '2026-11-05 09:30', scenario: 'Trojan in a Download', difficulty: 'Medium', score: 890, infectionStopped: '94%', actionsTaken: 'Process Kill', status: 'Contained' },
      { date: '2026-11-04 18:15', scenario: 'Botnet C2 Takedown', difficulty: 'Hard', score: 760, infectionStopped: '78%', actionsTaken: 'DNS Sinkhole', status: 'Contained' },
      { date: '2026-11-04 13:00', scenario: 'Keylogger Detection', difficulty: 'Medium', score: 910, infectionStopped: '96%', actionsTaken: 'API Unhook', status: 'Contained' }
    ];
    localStorage.setItem(STORAGE_REPORTS_KEY, JSON.stringify(baseline));
    return baseline;
  }

  function saveSimulationReport(report) {
    const list = getStoredReports();
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    report.date = timeStr;
    list.unshift(report);
    localStorage.setItem(STORAGE_REPORTS_KEY, JSON.stringify(list));
    renderReportsTable();
  }

  const reportsTableBody = document.getElementById('reports-table-body');
  const reportsSearch = document.getElementById('reports-search-input');
  const reportsDiffSelect = document.getElementById('reports-diff-select');
  const reportsRecordCount = document.getElementById('reports-record-count');

  function renderReportsTable() {
    if (!reportsTableBody) return;
    const reports = getStoredReports();
    const q = reportsSearch ? reportsSearch.value.trim().toLowerCase() : '';
    const diffFilter = reportsDiffSelect ? reportsDiffSelect.value : 'all';

    const filtered = reports.filter((r) => {
      const matchQ = !q || r.scenario.toLowerCase().includes(q) || r.status.toLowerCase().includes(q);
      const matchDiff = diffFilter === 'all' || r.difficulty.toLowerCase() === diffFilter.toLowerCase();
      return matchQ && matchDiff;
    });

    if (reportsRecordCount) {
      reportsRecordCount.textContent = `Showing ${filtered.length} of ${reports.length} reports`;
    }

    reportsTableBody.innerHTML = '';
    filtered.forEach((r) => {
      const tr = document.createElement('tr');
      const isSuccess = r.status.toLowerCase() === 'contained';
      tr.innerHTML = `
        <td style="color: var(--color-text-dim);">${r.date}</td>
        <td style="font-weight: 600; color: #fff;">${r.scenario}</td>
        <td><span class="difficulty-badge diff-${r.difficulty.toLowerCase()}">${r.difficulty}</span></td>
        <td style="font-family: var(--font-cyber); color: var(--neon-cyan);">${r.score}</td>
        <td style="color: var(--neon-green);">${r.infectionStopped}</td>
        <td style="font-size: 0.74rem; color: #81A1C1;">${r.actionsTaken}</td>
        <td><span class="severity-chip severity-${isSuccess ? 'contained' : 'critical'}">${r.status}</span></td>
      `;
      reportsTableBody.appendChild(tr);
    });
  }

  if (reportsSearch) reportsSearch.addEventListener('input', renderReportsTable);
  if (reportsDiffSelect) reportsDiffSelect.addEventListener('change', renderReportsTable);
  renderReportsTable();

  // Export CSV Button
  const btnExportCSV = document.getElementById('btn-export-csv');
  if (btnExportCSV) {
    btnExportCSV.addEventListener('click', () => {
      sound.click();
      const reports = getStoredReports();
      const headers = ['Date', 'Scenario', 'Difficulty', 'Score', 'InfectionStopped', 'Actions', 'Outcome'];
      const rows = reports.map((r) => [
        `"${r.date}"`,
        `"${r.scenario}"`,
        `"${r.difficulty}"`,
        r.score,
        `"${r.infectionStopped}"`,
        `"${r.actionsTaken}"`,
        `"${r.status}"`
      ]);

      const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Cyber_Malware_Simulator_Reports_${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  // ============================================================================
  // 11. SECTION 7: SETTINGS & THEME CUSTOMIZATION
  // ============================================================================
  const swatches = document.querySelectorAll('.theme-swatch');
  const savedTheme = localStorage.getItem('cyber_theme_accent') || 'cyan';

  function applyTheme(colorKey) {
    swatches.forEach((s) => s.classList.toggle('active', s.getAttribute('data-color') === colorKey));
    const root = document.documentElement;
    const glow1 = document.getElementById('glow-ambient-1');

    if (colorKey === 'green') {
      root.style.setProperty('--neon-cyan', '#00FF9C');
      root.style.setProperty('--neon-cyan-glow', 'rgba(0, 255, 156, 0.45)');
      if (glow1) glow1.style.background = 'radial-gradient(circle, #00FF9C 0%, transparent 70%)';
    } else if (colorKey === 'purple') {
      root.style.setProperty('--neon-cyan', '#B026FF');
      root.style.setProperty('--neon-cyan-glow', 'rgba(176, 38, 255, 0.45)');
      if (glow1) glow1.style.background = 'radial-gradient(circle, #B026FF 0%, transparent 70%)';
    } else {
      root.style.setProperty('--neon-cyan', '#00E5FF');
      root.style.setProperty('--neon-cyan-glow', 'rgba(0, 229, 255, 0.45)');
      if (glow1) glow1.style.background = 'radial-gradient(circle, #00E5FF 0%, transparent 70%)';
    }
  }

  applyTheme(savedTheme);

  swatches.forEach((swatch) => {
    swatch.addEventListener('click', () => {
      sound.click();
      const color = swatch.getAttribute('data-color');
      localStorage.setItem('cyber_theme_accent', color);
      applyTheme(color);
    });
  });

  // Reset Progress Button
  const btnResetData = document.getElementById('btn-reset-simulator-data');
  if (btnResetData) {
    btnResetData.addEventListener('click', () => {
      sound.alert();
      const confirmed = confirm('DANGER: Reset all simulation reports, detection quiz scores, and cached metrics?');
      if (confirmed) {
        localStorage.removeItem(STORAGE_REPORTS_KEY);
        renderReportsTable();
        alert('Simulator metrics and local session reports have been restored to default baseline.');
      }
    });
  }

  // ============================================================================
  // 9. OPERATOR PROFILE & IDENTITY MANAGEMENT
  // ============================================================================
  const topbarUserBtn = document.getElementById('topbar-user-btn');
  if (topbarUserBtn) {
    topbarUserBtn.addEventListener('click', () => {
      switchView('profile');
    });
    topbarUserBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        switchView('profile');
      }
    });
  }

  // Profile DOM elements
  const profileAlert = document.getElementById('profile-alert');
  const profileAlertMsg = document.getElementById('profile-alert-msg');
  const profileAlertIcon = document.getElementById('profile-alert-icon');

  function showProfileAlert(message, isSuccess = true) {
    if (!profileAlert) return;
    profileAlert.className = `system-alert ${isSuccess ? 'success' : 'error'}`;
    if (profileAlertIcon) profileAlertIcon.textContent = isSuccess ? '✓' : '!';
    if (profileAlertMsg) profileAlertMsg.textContent = message;
    profileAlert.style.display = 'flex';
    profileAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (isSuccess) sound.click();
    else sound.alert();
    setTimeout(() => {
      if (profileAlert) profileAlert.style.display = 'none';
    }, 6000);
  }

  function getStoredUsersList() {
    try {
      const data = localStorage.getItem('cyber_simulator_users');
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }

  function saveStoredUsersList(users) {
    try {
      localStorage.setItem('cyber_simulator_users', JSON.stringify(users));
    } catch (e) {
      console.error('Failed to save users', e);
    }
  }

  function getFullUserRecord() {
    const users = getStoredUsersList();
    const found = users.find((u) => u.username && u.username.toLowerCase() === activeUser.username.toLowerCase()) || {};
    const avatar = activeUser.avatar || found.avatar || '';
    const merged = Object.assign({}, activeUser, found);
    merged.avatar = avatar;
    return merged;
  }

  // Toast / Alert helper for Profile
  function showProfileAlert(msg, isSuccess) {
    const alertBox = document.getElementById('profile-alert');
    const alertMsg = document.getElementById('profile-alert-msg');
    const alertIcon = document.getElementById('profile-alert-icon');
    if (!alertBox || !alertMsg) return;

    alertMsg.textContent = msg;
    if (alertIcon) alertIcon.textContent = isSuccess ? '✓' : '!';

    alertBox.className = isSuccess ? 'system-alert alert-success show' : 'system-alert alert-danger show';
    alertBox.style.display = 'flex';

    if (isSuccess) sound.success();
    else sound.alert();

    clearTimeout(alertBox._timer);
    alertBox._timer = setTimeout(() => {
      alertBox.classList.remove('show');
      setTimeout(() => { alertBox.style.display = 'none'; }, 300);
    }, 4500);
  }

  // Helper for Profile Authorization Headers
  function getProfileAuthHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    try {
      const token = sessionStorage.getItem('cyber_token');
      if (token) headers['Authorization'] = `Bearer ${token}`;
    } catch (e) {}
    if (activeUser && activeUser.username) {
      headers['X-Operator-Username'] = activeUser.username;
    }
    return headers;
  }

  // Cockpit Theme Accent Helper
  function applyThemeAccent(accent) {
    const root = document.documentElement;
    const colors = {
      cyan: { primary: '#00F0FF', glow: 'rgba(0, 240, 255, 0.45)' },
      green: { primary: '#00FFA3', glow: 'rgba(0, 255, 163, 0.45)' },
      purple: { primary: '#8B5CF6', glow: 'rgba(139, 92, 246, 0.45)' },
      red: { primary: '#FF3158', glow: 'rgba(255, 49, 88, 0.45)' }
    };
    const c = colors[accent] || colors.cyan;
    root.style.setProperty('--neon-cyan', c.primary);
    root.style.setProperty('--neon-cyan-glow', c.glow);
  }

  // Track initial values for change detection
  let savedFullName = '';
  let savedUsername = '';
  let savedPhone = '';

  function checkProfileFormDirty() {
    const inputFullname = document.getElementById('profile-input-fullname');
    const inputUsername = document.getElementById('profile-input-username');
    const inputPhone = document.getElementById('profile-input-phone');
    const btnSave = document.getElementById('btn-save-profile');
    const btnCancel = document.getElementById('btn-cancel-profile');
    if (!btnSave) return;

    const curFullname = inputFullname ? inputFullname.value.trim() : '';
    const curUsername = inputUsername ? inputUsername.value.trim() : '';
    const curPhone = inputPhone ? inputPhone.value.trim() : '';

    const isDirty = (curFullname !== savedFullName) ||
                    (curUsername !== savedUsername) ||
                    (curPhone !== savedPhone);

    btnSave.disabled = !isDirty;
    if (btnCancel) {
      btnCancel.style.display = isDirty ? 'inline-flex' : 'none';
    }
  }

  function maskEmail(email) {
    if (!email || typeof email !== 'string') return '';
    const parts = email.split('@');
    if (parts.length !== 2) return email;
    const name = parts[0];
    const domain = parts[1];
    if (name.length <= 2) {
      return `${name[0]}*****@${domain}`;
    }
    return `${name[0]}*****${name.slice(-1)}@${domain}`;
  }

  // Hydrate Profile View & Sync Topbar
  function hydrateUserProfile() {
    const user = getFullUserRecord();
    renderUserProfileUI(user);
    // Asynchronously fetch fresh real-time record from backend MongoDB
    fetchUserProfile();
  }

  function renderUserProfileUI(user) {
    const displayFullName = user.fullname || user.username || 'Operator';
    const displayUsername = user.username || 'OPERATOR';
    const displayEmail = user.email || '';
    const displayPhone = user.phone || '';
    const displayAvatar = user.avatar || '';

    // Calculate real stats from stored simulation reports / record
    const reports = getStoredReports();
    const simCount = user.simulationsCompleted !== undefined ? user.simulationsCompleted : reports.length;
    const totalScore = user.score !== undefined ? Number(user.score) : reports.reduce((acc, r) => acc + (Number(r.score) || 0), 0);

    let rankTitle = user.rank || 'Recruit';
    if (typeof rankTitle === 'string' && rankTitle.toLowerCase().startsWith('rank:')) {
      rankTitle = rankTitle.replace(/^rank:\s*/i, '').trim();
    }
    let nextRankTitle = user.nextRank || 'Junior Defender';
    let nextScore = user.nextRankScore || 500;
    let tierBase = 0;

    if (!user.rank) {
      if (totalScore >= 4500) {
        rankTitle = 'Principal Architect';
        nextRankTitle = 'Principal Architect (MAX)';
        nextScore = 4500;
        tierBase = 4500;
      } else if (totalScore >= 3000) {
        rankTitle = 'Senior Analyst';
        nextRankTitle = 'Principal Architect';
        nextScore = 4500;
        tierBase = 3000;
      } else if (totalScore >= 1500) {
        rankTitle = 'Cyber Defender';
        nextRankTitle = 'Senior Analyst';
        nextScore = 3000;
        tierBase = 1500;
      } else if (totalScore >= 500) {
        rankTitle = 'Junior Defender';
        nextRankTitle = 'Cyber Defender';
        nextScore = 1500;
        tierBase = 500;
      }
    }

    const progressPercent = user.progressPercent !== undefined
      ? user.progressPercent
      : (nextScore === tierBase ? 100 : Math.min(100, Math.max(0, Math.round(((totalScore - tierBase) / (nextScore - tierBase)) * 100))));

    // Format join date and sanitize from legacy label repeating
    let joinFormatted = 'Recent';
    const rawJoin = user.registeredAt || user.enrolledAt || user.createdAt;
    if (rawJoin) {
      if (typeof rawJoin === 'string' && rawJoin.toLowerCase().startsWith('member since')) {
        joinFormatted = rawJoin.replace(/^member since\s*/i, '').trim() || 'Recent';
      } else {
        try {
          const d = new Date(rawJoin);
          if (!isNaN(d.getTime())) {
            joinFormatted = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
          }
        } catch (e) {}
      }
    }

    let simCountText = `${simCount} Labs`;
    if (typeof simCount === 'string') {
      const cleaned = simCount.replace(/^simulations\s*completed:\s*/i, '').replace(/labs/i, '').trim();
      simCountText = `${cleaned || '0'} Labs`;
    }

    // 1. Update Overview Greeting (Full name + small secondary username label)
    const greeting = document.getElementById('greeting-title');
    const greetFull = document.getElementById('greeting-fullname');
    const greetUser = document.getElementById('greeting-username');
    if (greetFull && greetUser) {
      greetFull.textContent = displayFullName;
      greetUser.textContent = `@${displayUsername}`;
    } else if (greeting) {
      greeting.innerHTML = `Welcome back, <span id="greeting-fullname">${displayFullName}</span> <span id="greeting-username" class="greeting-user-sub">@${displayUsername}</span>`;
    }

    // 2. Update Topbar User Chip
    const topUName = document.getElementById('top-username');
    const topUSub = document.getElementById('top-user-sub');
    if (topUName) topUName.textContent = displayFullName;
    if (topUSub) topUSub.textContent = `@${displayUsername}`;

    // Topbar avatar & monogram with bulletproof containment
    const topAvatar = document.getElementById('user-avatar-badge');
    const initials = (displayFullName.split(/\s+/).map((n) => n[0]).join('').slice(0, 2) || displayUsername.slice(0, 2)).toUpperCase();

    if (topAvatar) {
      if (displayAvatar) {
        topAvatar.innerHTML = `<img src="${displayAvatar}" alt="Avatar" class="topbar-avatar-img" style="width:36px;height:36px;min-width:36px;min-height:36px;max-width:36px;max-height:36px;border-radius:50%;object-fit:cover;display:block;">`;
      } else {
        topAvatar.innerHTML = initials;
      }
    }

    // 3. Section A: Update Operator Identity Hero Card
    const cardName = document.getElementById('profile-card-name');
    const cardHandle = document.getElementById('profile-card-handle');
    const cardId = document.getElementById('profile-card-id');
    const cardJoined = document.getElementById('profile-card-joined');
    const cardSims = document.getElementById('profile-card-sims');
    const cardRank = document.getElementById('profile-card-rank');
    const cardXp = document.getElementById('profile-card-xp');

    const rankCurText = document.getElementById('profile-rank-current');
    const rankNextText = document.getElementById('profile-rank-next');
    const rankXpRatio = document.getElementById('profile-xp-ratio');
    const rankXpBar = document.getElementById('profile-xp-bar');
    const rankXpNeeded = document.getElementById('profile-xp-needed');

    const avatarImg = document.getElementById('profile-avatar-image');
    const avatarInitials = document.getElementById('profile-avatar-initials');

    if (cardName) cardName.textContent = displayFullName;
    if (cardHandle) cardHandle.textContent = `@${displayUsername}`;
    if (cardId) {
      cardId.textContent = user.operatorId ? `ID: ${user.operatorId}` : `ID: OP-${displayUsername.slice(0, 6).toUpperCase()}`;
    }
    if (cardJoined) cardJoined.textContent = joinFormatted;
    if (cardSims) cardSims.textContent = simCountText;
    if (cardRank) cardRank.textContent = rankTitle;
    if (cardXp) cardXp.textContent = `${totalScore.toLocaleString()} XP`;

    if (rankCurText) rankCurText.textContent = `Current: ${rankTitle}`;
    if (rankNextText) rankNextText.textContent = `Next: ${nextRankTitle}`;
    if (rankXpRatio) rankXpRatio.textContent = `${totalScore.toLocaleString()} / ${nextScore.toLocaleString()} XP`;
    if (rankXpBar) rankXpBar.style.width = `${progressPercent}%`;
    if (rankXpNeeded) {
      if (totalScore >= 4500 || rankTitle.includes('Principal')) {
        rankXpNeeded.textContent = 'Maximum Clearance Level Achieved';
      } else {
        const remaining = Math.max(0, nextScore - totalScore);
        rankXpNeeded.textContent = `${remaining.toLocaleString()} XP remaining to unlock ${nextRankTitle} clearance`;
      }
    }

    if (avatarImg && avatarInitials) {
      if (displayAvatar) {
        avatarImg.src = displayAvatar;
        avatarImg.style.display = 'block';
        avatarImg.style.width = '100%';
        avatarImg.style.height = '100%';
        avatarImg.style.objectFit = 'cover';
        avatarImg.style.borderRadius = '50%';
        avatarInitials.style.display = 'none';
      } else {
        avatarImg.style.display = 'none';
        avatarInitials.textContent = initials;
        avatarInitials.style.display = 'flex';
      }
    }

    // 4. Update Email Verified Badge in Header
    const emailPill = document.getElementById('profile-clearance-pill');
    const emailDot = document.getElementById('profile-clearance-dot');
    const emailBadgeWrap = document.getElementById('profile-email-badge');
    const isEmailVerified = Boolean(user.emailVerified);

    if (isEmailVerified) {
      if (emailPill) emailPill.textContent = 'Email verified';
      if (emailDot) {
        emailDot.style.background = 'var(--neon-green)';
        emailDot.style.boxShadow = '0 0 8px var(--neon-green)';
      }
      if (emailBadgeWrap) {
        emailBadgeWrap.style.borderColor = 'rgba(0, 255, 156, 0.4)';
        emailBadgeWrap.style.color = 'var(--neon-green)';
        emailBadgeWrap.style.background = 'rgba(0, 255, 156, 0.08)';
      }
    } else {
      if (emailPill) emailPill.textContent = 'Email unverified';
      if (emailDot) {
        emailDot.style.background = '#FFB300';
        emailDot.style.boxShadow = '0 0 8px #FFB300';
      }
      if (emailBadgeWrap) {
        emailBadgeWrap.style.borderColor = 'rgba(255, 179, 0, 0.35)';
        emailBadgeWrap.style.color = '#FFB300';
        emailBadgeWrap.style.background = 'rgba(255, 179, 0, 0.06)';
      }
    }

    // 5. Section B: Security Overview (4 dedicated cards)
    // Card 1: Email Verification
    const secPillEmail = document.getElementById('sec-pill-email');
    const secDescEmail = document.getElementById('sec-desc-email');
    const secInfoEmail = document.getElementById('sec-info-email');
    if (secPillEmail) {
      secPillEmail.textContent = isEmailVerified ? 'VERIFIED' : 'UNVERIFIED';
      secPillEmail.className = `sec-status-pill ${isEmailVerified ? 'status-verified' : 'status-disabled'}`;
    }
    if (secDescEmail) {
      secDescEmail.textContent = isEmailVerified
        ? 'Primary communication relay verified and protected.'
        : 'Email not yet verified. Please verify your address.';
    }
    if (secInfoEmail) {
      secInfoEmail.textContent = `Relay: ${maskEmail(displayEmail)}`;
    }

    // Card 2: Password Security Status
    const secPillPass = document.getElementById('sec-pill-password');
    const secInfoPass = document.getElementById('sec-info-pass');
    if (secPillPass) {
      secPillPass.textContent = 'STRONG';
      secPillPass.className = 'sec-status-pill status-strong';
    }
    if (secInfoPass) {
      if (user.lastPasswordChange) {
        try {
          const lp = new Date(user.lastPasswordChange);
          secInfoPass.textContent = `Last Rotated: ${lp.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
        } catch (e) {
          secInfoPass.textContent = 'Encrypted & Secure';
        }
      } else {
        secInfoPass.textContent = 'Encrypted & Secure';
      }
    }

    // Card 3: Two-Factor Auth Status
    const secPill2fa = document.getElementById('sec-pill-2fa');
    const btnToggle2fa = document.getElementById('btn-toggle-2fa');
    const is2faActive = Boolean(user.twoFactorEnabled);
    if (secPill2fa) {
      secPill2fa.textContent = is2faActive ? 'ACTIVE' : 'DISABLED';
      secPill2fa.className = `sec-status-pill ${is2faActive ? 'status-verified' : 'status-disabled'}`;
    }
    if (btnToggle2fa) {
      btnToggle2fa.textContent = is2faActive ? 'Disable 2FA' : 'Enable 2FA';
    }

    // Card 4: Account Security Status
    const secPillAccount = document.getElementById('sec-pill-account');
    if (secPillAccount) {
      secPillAccount.textContent = 'OPTIMAL';
      secPillAccount.className = 'sec-status-pill status-verified';
    }

    // 6. Section C: Populate Personal Info Inputs
    const inputFullname = document.getElementById('profile-input-fullname');
    const inputUsername = document.getElementById('profile-input-username');
    const inputEmail = document.getElementById('profile-input-email');
    const readonlyBadge = document.getElementById('profile-email-readonly-badge');
    const inputPhone = document.getElementById('profile-input-phone');
    const inputOtpEmail = document.getElementById('profile-otp-email');

    if (inputFullname) inputFullname.value = displayFullName;
    if (inputUsername) inputUsername.value = displayUsername;
    if (inputEmail) inputEmail.value = displayEmail;
    if (readonlyBadge) {
      readonlyBadge.textContent = isEmailVerified ? 'VERIFIED' : 'UNVERIFIED';
      readonlyBadge.style.color = isEmailVerified ? 'var(--neon-green)' : '#FFB300';
    }
    if (inputPhone) inputPhone.value = displayPhone;
    if (inputOtpEmail) {
      inputOtpEmail.value = maskEmail(displayEmail);
    }

    // Store baseline values for dirty check
    savedFullName = displayFullName;
    savedUsername = displayUsername;
    savedPhone = displayPhone;

    const btnSave = document.getElementById('btn-save-profile');
    if (btnSave) btnSave.disabled = true;
    const btnCancel = document.getElementById('btn-cancel-profile');
    if (btnCancel) btnCancel.style.display = 'none';

    // 7. Section E: Populate Preferences
    const prefs = user.preferences || {};
    const prefEmail = document.getElementById('pref-email-notifs');
    const prefSecAlerts = document.getElementById('pref-security-alerts');
    const prefSound = document.getElementById('pref-sound-effects');
    const prefMatrix = document.getElementById('pref-matrix-rain');

    if (prefEmail) prefEmail.checked = prefs.emailNotifications !== false;
    if (prefSecAlerts) prefSecAlerts.checked = prefs.securityAlerts !== false;
    if (prefSound) prefSound.checked = prefs.soundEffects !== false;
    if (prefMatrix) prefMatrix.checked = prefs.matrixRain !== false;

    if (prefs.themeAccent) {
      const swatches = document.querySelectorAll('.theme-swatch');
      swatches.forEach((sw) => {
        if (sw.dataset.color === prefs.themeAccent) {
          sw.classList.add('active');
        } else {
          sw.classList.remove('active');
        }
      });
      applyThemeAccent(prefs.themeAccent);
    }

    // Delete modal target
    const delTarget = document.getElementById('delete-target-username');
    const delExpected = document.getElementById('delete-expected-username');
    if (delTarget) delTarget.textContent = displayUsername;
    if (delExpected) delExpected.textContent = `(${displayUsername})`;
  }

  // Fetch real-time profile from MongoDB backend
  async function fetchUserProfile() {
    try {
      const res = await fetch('/api/profile/me', {
        headers: getProfileAuthHeaders()
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.success || !data.user) return;

      const u = data.user;
      activeUser.fullname = u.fullname || activeUser.fullname;
      activeUser.username = u.username || activeUser.username;
      activeUser.email = u.email || activeUser.email;
      activeUser.phone = u.phone || '';
      if (u.avatar) activeUser.avatar = u.avatar;
      activeUser.operatorId = u.operatorId;
      activeUser.simulationsCompleted = u.simulationsCompleted || 0;
      activeUser.score = u.score || 0;
      activeUser.rank = u.rank || 'Recruit';
      activeUser.nextRank = u.nextRank || 'Junior Defender';
      activeUser.nextRankScore = u.nextRankScore || 500;
      activeUser.progressPercent = u.progressPercent || 0;
      activeUser.emailVerified = Boolean(u.emailVerified);
      activeUser.twoFactorEnabled = Boolean(u.twoFactorEnabled);
      activeUser.preferences = u.preferences || activeUser.preferences;
      activeUser.lastPasswordChange = u.lastPasswordChange;

      syncActiveUserSession(activeUser);

      renderUserProfileUI(activeUser);
    } catch (e) {
      console.warn('[PROFILE] fetch /api/profile/me fallback:', e);
    }
  }

  // Cancel button listener
  const btnCancelProfile = document.getElementById('btn-cancel-profile');
  if (btnCancelProfile) {
    btnCancelProfile.addEventListener('click', () => {
      const inputFullname = document.getElementById('profile-input-fullname');
      const inputUsername = document.getElementById('profile-input-username');
      const inputPhone = document.getElementById('profile-input-phone');
      if (inputFullname) inputFullname.value = savedFullName;
      if (inputUsername) inputUsername.value = savedUsername;
      if (inputPhone) inputPhone.value = savedPhone;

      const errFullname = document.getElementById('profile-fullname-error');
      const errUsername = document.getElementById('profile-username-error');
      const errPhone = document.getElementById('profile-phone-error');
      if (errFullname) errFullname.textContent = '';
      if (errUsername) errUsername.textContent = '';
      if (errPhone) errPhone.textContent = '';

      checkProfileFormDirty();
    });
  }

  // Attach dirty check listeners to personal details fields
  ['profile-input-fullname', 'profile-input-username', 'profile-input-phone'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', checkProfileFormDirty);
  });

  // --- Avatar Upload, Canvas 256x256 Crop & Remove ---
  const avatarFileInput = document.getElementById('profile-avatar-file-input');
  const btnTriggerUpload = document.getElementById('btn-trigger-upload-avatar');
  const btnRemoveAvatar = document.getElementById('btn-remove-avatar');
  const avatarDisc = document.getElementById('profile-avatar-preview-wrap');
  const avatarErrorEl = document.getElementById('profile-avatar-error');

  if (btnTriggerUpload && avatarFileInput) {
    btnTriggerUpload.addEventListener('click', () => avatarFileInput.click());
  }
  if (avatarDisc && avatarFileInput) {
    avatarDisc.addEventListener('click', () => avatarFileInput.click());
    avatarDisc.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        avatarFileInput.click();
      }
    });
  }

  if (avatarFileInput) {
    avatarFileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      if (avatarErrorEl) avatarErrorEl.textContent = '';

      // Validate Type: PNG, JPG, WEBP only
      const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
      if (!allowedTypes.includes(file.type.toLowerCase())) {
        const msg = 'Invalid file type. Please upload a PNG, JPG, or WEBP image.';
        if (avatarErrorEl) avatarErrorEl.textContent = msg;
        showProfileAlert(msg, false);
        avatarFileInput.value = '';
        return;
      }

      // Validate Size: Max 3 MB
      if (file.size > 3 * 1024 * 1024) {
        const msg = 'File too large. Avatar image must be under 3 MB.';
        if (avatarErrorEl) avatarErrorEl.textContent = msg;
        showProfileAlert(msg, false);
        avatarFileInput.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const rawDataUrl = event.target.result;

        // Compress and center-crop to 256x256 using HTML5 Canvas
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 256;
          canvas.height = 256;
          const ctx = canvas.getContext('2d');

          // Center crop (cover ratio)
          const minDim = Math.min(img.width, img.height);
          const sx = (img.width - minDim) / 2;
          const sy = (img.height - minDim) / 2;

          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, 256, 256);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.88);

          // Update backend MongoDB
          (async () => {
            try {
              await fetch('/api/profile/update', {
                method: 'PUT',
                headers: getProfileAuthHeaders(),
                body: JSON.stringify({
                  fullname: savedFullName || activeUser.fullname || 'Operator',
                  username: savedUsername || activeUser.username || 'operator',
                  phone: savedPhone || activeUser.phone || '',
                  avatar: compressedDataUrl
                })
              });
            } catch (apiErr) {
              console.warn('[PROFILE] Avatar upload API sync notice:', apiErr);
            }
          })();

          // Save to stored users and active session
          const users = getStoredUsersList();
          const userIdx = users.findIndex((u) => u.username && u.username.toLowerCase() === activeUser.username.toLowerCase());

          if (userIdx >= 0) {
            users[userIdx].avatar = compressedDataUrl;
            saveStoredUsersList(users);
          }

          activeUser.avatar = compressedDataUrl;
          syncActiveUserSession(activeUser);

          renderUserProfileUI(activeUser);
          showProfileAlert('Avatar photo cropped (256×256) and saved successfully.', true);
        };
        img.onerror = () => {
          const msg = 'Unable to decode image. Please choose another photo.';
          if (avatarErrorEl) avatarErrorEl.textContent = msg;
          showProfileAlert(msg, false);
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
      avatarFileInput.value = '';
    });
  }

  if (btnRemoveAvatar) {
    btnRemoveAvatar.addEventListener('click', async () => {
      // Remove from backend MongoDB
      try {
        await fetch('/api/profile/update', {
          method: 'PUT',
          headers: getProfileAuthHeaders(),
          body: JSON.stringify({
            fullname: savedFullName || activeUser.fullname || 'Operator',
            username: savedUsername || activeUser.username || 'operator',
            phone: savedPhone || activeUser.phone || '',
            avatar: ''
          })
        });
      } catch (e) {
        console.warn('[PROFILE] Avatar remove API sync notice:', e);
      }

      const users = getStoredUsersList();
      const userIdx = users.findIndex((u) => u.username && u.username.toLowerCase() === activeUser.username.toLowerCase());

      if (userIdx >= 0) {
        delete users[userIdx].avatar;
        saveStoredUsersList(users);
      }

      delete activeUser.avatar;
      syncActiveUserSession(activeUser);

      if (avatarErrorEl) avatarErrorEl.textContent = '';
      renderUserProfileUI(activeUser);
      showProfileAlert('Avatar removed. Restored initials monogram.', true);
    });
  }

  // --- Personal Details Form Submission with Saving State & Validation ---
  const formProfileDetails = document.getElementById('form-profile-details');
  if (formProfileDetails) {
    formProfileDetails.addEventListener('submit', async (e) => {
      e.preventDefault();

      const inputFullname = document.getElementById('profile-input-fullname');
      const inputUsername = document.getElementById('profile-input-username');
      const inputPhone = document.getElementById('profile-input-phone');
      const btnSave = document.getElementById('btn-save-profile');
      const btnCancel = document.getElementById('btn-cancel-profile');

      const errFullname = document.getElementById('profile-fullname-error');
      const errUsername = document.getElementById('profile-username-error');
      const errPhone = document.getElementById('profile-phone-error');

      // Clear errors
      [errFullname, errUsername, errPhone].forEach((el) => {
        if (el) el.textContent = '';
      });

      const newFullname = inputFullname ? inputFullname.value.trim() : '';
      const newUsername = inputUsername ? inputUsername.value.trim() : '';
      const newPhone = inputPhone ? inputPhone.value.trim() : '';

      let hasError = false;

      if (!newFullname) {
        if (errFullname) errFullname.textContent = 'Full name is required.';
        hasError = true;
      }

      if (!newUsername) {
        if (errUsername) errUsername.textContent = 'Username is required.';
        hasError = true;
      } else if (!/^[a-zA-Z0-9_-]{3,24}$/.test(newUsername)) {
        if (errUsername) errUsername.textContent = 'Username must be 3-24 characters (letters, numbers, underscore, hyphen).';
        hasError = true;
      }

      const users = getStoredUsersList();
      const isUsernameTaken = users.some(
        (u) => u.username && u.username.toLowerCase() === newUsername.toLowerCase() && u.username.toLowerCase() !== activeUser.username.toLowerCase()
      );
      if (isUsernameTaken) {
        if (errUsername) errUsername.textContent = 'Username is already taken by another operator.';
        hasError = true;
      }

      if (newPhone && !/^[\d+\-()\s]{7,20}$/.test(newPhone)) {
        if (errPhone) errPhone.textContent = 'Please enter a valid telephone format (7-20 digits).';
        hasError = true;
      }

      if (hasError) {
        showProfileAlert('Please correct the highlighted validation errors.', false);
        return;
      }

      // Enter "Saving..." state
      if (btnSave) {
        btnSave.disabled = true;
        const btnText = btnSave.querySelector('.btn-text');
        if (btnText) btnText.textContent = 'Saving...';
      }

      try {
        const response = await fetch('/api/profile/update', {
          method: 'PUT',
          headers: getProfileAuthHeaders(),
          body: JSON.stringify({
            fullname: newFullname,
            username: newUsername,
            phone: newPhone
          })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          const msg = data.error || 'Failed to update personal details.';
          showProfileAlert(msg, false);
          if (btnSave) {
            btnSave.disabled = false;
            const btnText = btnSave.querySelector('.btn-text');
            if (btnText) btnText.textContent = 'Save changes';
          }
          return;
        }

        // Update in storage and session
        const oldUsername = activeUser.username;
        const userIdx = users.findIndex((u) => u.username && u.username.toLowerCase() === oldUsername.toLowerCase());

        const updatedRecord = userIdx >= 0 ? users[userIdx] : { ...activeUser };
        updatedRecord.fullname = newFullname;
        updatedRecord.username = newUsername;
        updatedRecord.phone = newPhone;

        if (userIdx >= 0) {
          users[userIdx] = updatedRecord;
        } else {
          users.push(updatedRecord);
        }
        saveStoredUsersList(users);

        activeUser.username = newUsername;
        activeUser.fullname = newFullname;
        activeUser.phone = newPhone;
        syncActiveUserSession(activeUser);

        savedFullName = newFullname;
        savedUsername = newUsername;
        savedPhone = newPhone;

        if (btnSave) {
          const btnText = btnSave.querySelector('.btn-text');
          if (btnText) btnText.textContent = 'Save changes';
          btnSave.disabled = true;
        }
        if (btnCancel) btnCancel.style.display = 'none';

        renderUserProfileUI(activeUser);
        showProfileAlert('Personal details saved successfully.', true);
      } catch (netErr) {
        console.error('[PROFILE] Update API request failure:', netErr);
        showProfileAlert('Network error occurred while saving details.', false);
        if (btnSave) {
          btnSave.disabled = false;
          const btnText = btnSave.querySelector('.btn-text');
          if (btnText) btnText.textContent = 'Save changes';
        }
      }
    });
  }

  // --- Two-Factor Authentication Toggle ---
  const btnToggle2fa = document.getElementById('btn-toggle-2fa');
  if (btnToggle2fa) {
    btnToggle2fa.addEventListener('click', async () => {
      const currentEnabled = Boolean(activeUser.twoFactorEnabled);
      const newEnabled = !currentEnabled;
      btnToggle2fa.disabled = true;
      btnToggle2fa.textContent = 'Updating...';

      try {
        const response = await fetch('/api/profile/2fa', {
          method: 'PUT',
          headers: getProfileAuthHeaders(),
          body: JSON.stringify({ enabled: newEnabled })
        });
        const data = await response.json();

        if (data.success) {
          activeUser.twoFactorEnabled = newEnabled;
          syncActiveUserSession(activeUser);

          const secPill2fa = document.getElementById('sec-pill-2fa');
          if (secPill2fa) {
            secPill2fa.textContent = newEnabled ? 'ACTIVE' : 'DISABLED';
            secPill2fa.className = `sec-status-pill ${newEnabled ? 'status-verified' : 'status-disabled'}`;
          }
          btnToggle2fa.textContent = newEnabled ? 'Disable 2FA' : 'Enable 2FA';
          showProfileAlert(`Two-factor authentication ${newEnabled ? 'activated' : 'disabled'}.`, true);
        } else {
          showProfileAlert(data.error || 'Failed to update 2FA configuration.', false);
          btnToggle2fa.textContent = currentEnabled ? 'Disable 2FA' : 'Enable 2FA';
        }
      } catch (err) {
        console.error('[PROFILE] 2FA API error:', err);
        showProfileAlert('Network error updating 2FA configuration.', false);
        btnToggle2fa.textContent = currentEnabled ? 'Disable 2FA' : 'Enable 2FA';
      } finally {
        btnToggle2fa.disabled = false;
      }
    });
  }

  // --- Section E: Preferences Toggles & Theme Accent Swatches ---
  async function persistUserPreferences() {
    const prefEmail = document.getElementById('pref-email-notifs');
    const prefSecAlerts = document.getElementById('pref-security-alerts');
    const prefSound = document.getElementById('pref-sound-effects');
    const prefMatrix = document.getElementById('pref-matrix-rain');
    const activeSwatch = document.querySelector('.theme-swatch.active');

    const preferences = {
      emailNotifications: prefEmail ? prefEmail.checked : true,
      securityAlerts: prefSecAlerts ? prefSecAlerts.checked : true,
      soundEffects: prefSound ? prefSound.checked : true,
      matrixRain: prefMatrix ? prefMatrix.checked : true,
      themeAccent: activeSwatch ? activeSwatch.dataset.color || 'cyan' : 'cyan'
    };

    activeUser.preferences = preferences;
    syncActiveUserSession(activeUser);

    // Audio engine sync
    if (typeof sound !== 'undefined') {
      sound.enabled = preferences.soundEffects;
    }

    try {
      await fetch('/api/profile/preferences', {
        method: 'PUT',
        headers: getProfileAuthHeaders(),
        body: JSON.stringify({ preferences })
      });
    } catch (err) {
      console.warn('[PROFILE] Preferences API notice:', err);
    }
  }

  ['pref-email-notifs', 'pref-security-alerts', 'pref-sound-effects', 'pref-matrix-rain'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('change', () => {
        persistUserPreferences();
        showProfileAlert('Operator preferences updated.', true);
      });
    }
  });

  const themeSwatches = document.querySelectorAll('.theme-swatch');
  themeSwatches.forEach((swatch) => {
    swatch.addEventListener('click', () => {
      themeSwatches.forEach((s) => s.classList.remove('active'));
      swatch.classList.add('active');
      const color = swatch.dataset.color || 'cyan';
      applyThemeAccent(color);
      persistUserPreferences();
      showProfileAlert(`Cockpit accent theme set to ${color.toUpperCase()}.`, true);
    });
  });

  // --- Change Email Flow (Verification Code sent to NEW Address via Nodemailer) ---
  const btnTriggerChangeEmail = document.getElementById('btn-trigger-change-email');
  const changeEmailModal = document.getElementById('change-email-modal');
  const btnCloseEmailModal = document.getElementById('btn-close-email-modal');
  const btnCancelEmailModal = document.getElementById('btn-cancel-email-modal');
  const newEmailInput = document.getElementById('new-email-input');
  const newEmailError = document.getElementById('new-email-error');
  const btnSendEmailOtp = document.getElementById('btn-send-email-otp');
  const btnSendEmailOtpText = document.getElementById('btn-send-email-otp-text');
  const emailStage2 = document.getElementById('email-change-stage-2');
  const emailOtpBoxes = Array.from(document.querySelectorAll('.email-otp-box'));
  const emailOtpError = document.getElementById('email-otp-error');
  const btnConfirmEmailOtp = document.getElementById('btn-confirm-email-otp');

  function openChangeEmailModal() {
    if (!changeEmailModal) return;
    changeEmailModal.classList.add('active');
    if (newEmailInput) {
      newEmailInput.value = '';
      newEmailInput.focus();
    }
    if (newEmailError) newEmailError.textContent = '';
    if (emailOtpError) emailOtpError.textContent = '';
    if (emailStage2) emailStage2.style.display = 'none';
    if (btnSendEmailOtpText) btnSendEmailOtpText.textContent = 'Send verification code';
  }

  function closeChangeEmailModal() {
    if (!changeEmailModal) return;
    changeEmailModal.classList.remove('active');
  }

  if (btnTriggerChangeEmail) btnTriggerChangeEmail.addEventListener('click', openChangeEmailModal);
  if (btnCloseEmailModal) btnCloseEmailModal.addEventListener('click', closeChangeEmailModal);
  if (btnCancelEmailModal) btnCancelEmailModal.addEventListener('click', closeChangeEmailModal);

  // Send Code to New Email Address via Nodemailer backend
  if (btnSendEmailOtp) {
    btnSendEmailOtp.addEventListener('click', async () => {
      if (newEmailError) newEmailError.textContent = '';
      if (emailOtpError) emailOtpError.textContent = '';

      const newEmailVal = newEmailInput ? newEmailInput.value.trim() : '';
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!newEmailVal || !emailRegex.test(newEmailVal)) {
        if (newEmailError) newEmailError.textContent = 'Please enter a valid new email address.';
        return;
      }

      if (newEmailVal.toLowerCase() === (activeUser.email || '').toLowerCase()) {
        if (newEmailError) newEmailError.textContent = 'New email address must be different from current email.';
        return;
      }

      // Button loading state
      btnSendEmailOtp.disabled = true;
      if (btnSendEmailOtpText) btnSendEmailOtpText.textContent = 'Sending code...';

      try {
        const response = await fetch('/api/profile/email/send-otp', {
          method: 'POST',
          headers: getProfileAuthHeaders(),
          body: JSON.stringify({ newEmail: newEmailVal })
        });
        const data = await response.json();

        if (!response.ok || !data.success) {
          if (newEmailError) newEmailError.textContent = data.error || 'Failed to dispatch verification code.';
          btnSendEmailOtp.disabled = false;
          if (btnSendEmailOtpText) btnSendEmailOtpText.textContent = 'Send verification code';
          return;
        }

        if (emailStage2) emailStage2.style.display = 'block';

        emailOtpBoxes.forEach((b) => {
          b.value = '';
          b.disabled = false;
          b.classList.remove('has-error', 'is-verified');
        });

        if (emailOtpBoxes[0]) emailOtpBoxes[0].focus();
        if (btnSendEmailOtpText) btnSendEmailOtpText.textContent = 'Resend verification code ↺';
        btnSendEmailOtp.disabled = false;
        sound.click();
        showProfileAlert(`Verification code dispatched to ${newEmailVal}. Check inbox & spam.`, true);
      } catch (netErr) {
        if (newEmailError) newEmailError.textContent = 'Network connection error while contacting mail relay.';
        btnSendEmailOtp.disabled = false;
        if (btnSendEmailOtpText) btnSendEmailOtpText.textContent = 'Send verification code';
      }
    });
  }

  // Email OTP Boxes Navigation
  emailOtpBoxes.forEach((box, index) => {
    box.addEventListener('input', () => {
      box.value = box.value.replace(/[^0-9]/g, '');
      box.classList.remove('has-error');
      if (box.value && index < emailOtpBoxes.length - 1) {
        emailOtpBoxes[index + 1].focus();
      } else if (box.value && index === emailOtpBoxes.length - 1) {
        if (btnConfirmEmailOtp) btnConfirmEmailOtp.focus();
      }
    });

    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && index > 0) {
        emailOtpBoxes[index - 1].focus();
        emailOtpBoxes[index - 1].value = '';
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (btnConfirmEmailOtp) btnConfirmEmailOtp.click();
      }
    });

    box.addEventListener('paste', (e) => {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text').trim();
      const digits = text.replace(/[^0-9]/g, '').slice(0, 6).split('');
      digits.forEach((d, i) => {
        if (emailOtpBoxes[i]) {
          emailOtpBoxes[i].value = d;
          emailOtpBoxes[i].classList.remove('has-error');
        }
      });
      if (btnConfirmEmailOtp) btnConfirmEmailOtp.focus();
    });
  });

  // Confirm Email OTP & Save New Email via Backend
  if (btnConfirmEmailOtp) {
    btnConfirmEmailOtp.addEventListener('click', async () => {
      if (emailOtpError) emailOtpError.textContent = '';

      const enteredCode = emailOtpBoxes.map((b) => b.value).join('');
      if (enteredCode.length < 6) {
        emailOtpBoxes.forEach((b) => b.classList.add('has-error'));
        if (emailOtpError) emailOtpError.textContent = 'Please enter all 6 digits.';
        return;
      }

      btnConfirmEmailOtp.disabled = true;
      btnConfirmEmailOtp.textContent = 'Verifying...';

      try {
        const response = await fetch('/api/profile/email/verify-update', {
          method: 'POST',
          headers: getProfileAuthHeaders(),
          body: JSON.stringify({ code: enteredCode })
        });
        const data = await response.json();

        if (!response.ok || !data.success) {
          emailOtpBoxes.forEach((b) => b.classList.add('has-error'));
          if (emailOtpError) emailOtpError.textContent = data.error || 'Invalid or expired verification code.';
          btnConfirmEmailOtp.disabled = false;
          btnConfirmEmailOtp.textContent = 'Verify and update email';
          return;
        }

        // Success! Update Email and mark emailVerified = true
        const verifiedEmail = data.email || (newEmailInput ? newEmailInput.value.trim() : '');
        activeUser.email = verifiedEmail;
        activeUser.emailVerified = true;
        syncActiveUserSession(activeUser);

        const users = getStoredUsersList();
        const userIdx = users.findIndex((u) => u.username && u.username.toLowerCase() === activeUser.username.toLowerCase());
        if (userIdx >= 0) {
          users[userIdx].email = verifiedEmail;
          users[userIdx].emailVerified = true;
          saveStoredUsersList(users);
        }

        closeChangeEmailModal();
        renderUserProfileUI(activeUser);
        showProfileAlert(`Email address verified and updated to ${verifiedEmail}.`, true);
      } catch (err) {
        if (emailOtpError) emailOtpError.textContent = 'Network error during email verification.';
      } finally {
        btnConfirmEmailOtp.disabled = false;
        btnConfirmEmailOtp.textContent = 'Verify and update email';
      }
    });
  }

  // --- Password Rotation with OTP Verification (Nodemailer Gmail SMTP) ---
  let currentPasswordResetToken = null;
  let otpCountdownInterval = null;
  let resendCooldownInterval = null;

  const inputOtpEmail = document.getElementById('profile-otp-email');
  const errOtpEmail = document.getElementById('profile-otp-email-error');
  const btnSendPassOtp = document.getElementById('btn-send-pass-otp');
  const btnSendPassOtpText = document.getElementById('btn-send-pass-otp-text');

  const otpStage2 = document.getElementById('profile-otp-stage-2');
  const btnConfirmPassOtp = document.getElementById('btn-confirm-pass-otp');
  const btnConfirmPassOtpText = document.getElementById('btn-confirm-pass-otp-text');
  const btnResendPassOtp = document.getElementById('btn-resend-pass-otp');
  const btnResendPassOtpText = document.getElementById('btn-resend-pass-otp-text');
  const timerHint = document.getElementById('profile-otp-timer-hint');
  const otpVerifiedBadge = document.getElementById('profile-otp-verified-badge');
  const profileOtpBoxes = Array.from(document.querySelectorAll('.profile-otp-box'));
  const errOtp = document.getElementById('profile-otp-error');

  const formPasswordOtp = document.getElementById('form-password-otp');
  const inputNewPass = document.getElementById('profile-new-password');
  const errNewPass = document.getElementById('profile-new-password-error');
  const inputConfirmPass = document.getElementById('profile-confirm-password');
  const errConfirmPass = document.getElementById('profile-confirm-password-error');
  const btnSubmitNewPass = document.getElementById('btn-submit-new-password');

  // Eye toggle for new password
  const toggleEyeNew = document.getElementById('profile-eye-toggle-new');
  if (toggleEyeNew && inputNewPass) {
    toggleEyeNew.addEventListener('click', () => {
      const isText = inputNewPass.type === 'text';
      inputNewPass.type = isText ? 'password' : 'text';
      const eyeOpen = toggleEyeNew.querySelector('.eye-open');
      const eyeClosed = toggleEyeNew.querySelector('.eye-closed');
      if (eyeOpen) eyeOpen.style.display = isText ? 'block' : 'none';
      if (eyeClosed) eyeClosed.style.display = isText ? 'none' : 'block';
    });
  }

  // Password strength meter
  const seg1 = document.getElementById('profile-strength-seg-1');
  const seg2 = document.getElementById('profile-strength-seg-2');
  const seg3 = document.getElementById('profile-strength-seg-3');
  const seg4 = document.getElementById('profile-strength-seg-4');
  const strengthLabel = document.getElementById('profile-strength-label');

  function evaluatePassStrength(p) {
    let score = 0;
    if (p.length >= 8) score++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) score++;
    if (/\d/.test(p)) score++;
    if (/[^a-zA-Z0-9]/.test(p)) score++;
    return score;
  }

  if (inputNewPass) {
    inputNewPass.addEventListener('input', () => {
      const val = inputNewPass.value;
      const score = val.length === 0 ? 0 : evaluatePassStrength(val);
      const segments = [seg1, seg2, seg3, seg4];
      segments.forEach((s) => {
        if (s) {
          s.style.background = 'rgba(255, 255, 255, 0.1)';
          s.style.boxShadow = 'none';
        }
      });

      const colors = ['#FF2E63', '#FF9800', '#FFEB3B', '#00FF9C'];
      const labels = ['STRENGTH: WEAK', 'STRENGTH: FAIR', 'STRENGTH: STRONG', 'STRENGTH: CYBER-HARDENED'];

      for (let i = 0; i < score; i++) {
        if (segments[i]) {
          segments[i].style.background = colors[score - 1];
          segments[i].style.boxShadow = `0 0 8px ${colors[score - 1]}`;
        }
      }

      if (strengthLabel) {
        strengthLabel.textContent = score > 0 ? labels[score - 1] : 'STRENGTH: ---';
        strengthLabel.style.color = score > 0 ? colors[score - 1] : 'var(--color-text-dim)';
      }
    });
  }

  // Shake OTP container animation on error
  function triggerOtpShake() {
    const container = document.querySelector('.profile-otp-container');
    if (container) {
      container.classList.remove('shake');
      void container.offsetWidth; // reflow
      container.classList.add('shake');
      setTimeout(() => container.classList.remove('shake'), 500);
    }
  }

  // Countdown timer for 5-minute OTP validity
  function startOtpCountdown(seconds = 300) {
    if (otpCountdownInterval) clearInterval(otpCountdownInterval);
    let remaining = seconds;

    function renderTime() {
      const m = Math.floor(remaining / 60).toString().padStart(2, '0');
      const s = (remaining % 60).toString().padStart(2, '0');
      if (timerHint) timerHint.textContent = `VALID: ${m}:${s}`;
    }

    renderTime();
    otpCountdownInterval = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(otpCountdownInterval);
        if (timerHint) timerHint.textContent = 'EXPIRED';
        if (errOtp) errOtp.textContent = 'Code expired. Send a new one.';
        profileOtpBoxes.forEach((b) => b.classList.add('has-error'));
      } else {
        renderTime();
      }
    }, 1000);
  }

  // Cooldown timer for 30s resend button
  function startResendCooldown(seconds = 30) {
    if (resendCooldownInterval) clearInterval(resendCooldownInterval);
    if (!btnResendPassOtp) return;

    btnResendPassOtp.disabled = true;
    let remaining = seconds;

    function updateLabel() {
      if (btnResendPassOtpText) btnResendPassOtpText.textContent = `Resend (${remaining}s)`;
    }

    updateLabel();
    resendCooldownInterval = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(resendCooldownInterval);
        btnResendPassOtp.disabled = false;
        if (btnResendPassOtpText) btnResendPassOtpText.textContent = 'Resend code ↺';
      } else {
        updateLabel();
      }
    }, 1000);
  }

  // 1. Send OTP Request (Dispatch code to registered email via Nodemailer)
  async function sendProfileOtp() {
    if (errOtpEmail) errOtpEmail.textContent = '';
    if (errOtp) errOtp.textContent = '';

    currentPasswordResetToken = null;
    if (otpVerifiedBadge) otpVerifiedBadge.style.display = 'none';
    if (formPasswordOtp) formPasswordOtp.style.display = 'none';

    // Loading state
    if (btnSendPassOtp) btnSendPassOtp.disabled = true;
    if (btnSendPassOtpText) btnSendPassOtpText.textContent = 'Sending OTP...';

    try {
      const response = await fetch('/api/profile/password/send-otp', {
        method: 'POST',
        headers: getProfileAuthHeaders(),
        body: JSON.stringify({
          activeUsername: activeUser ? activeUser.username : ''
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        const msg = data.error || 'Failed to dispatch verification code.';
        if (errOtpEmail) errOtpEmail.textContent = msg;
        showProfileAlert(msg, false);
        if (btnSendPassOtp) btnSendPassOtp.disabled = false;
        if (btnSendPassOtpText) btnSendPassOtpText.textContent = 'Send OTP';
        return;
      }

      // Success! Code emailed to registered email
      const registeredEmail = (activeUser && activeUser.email) ? activeUser.email : 'registered email';
      const masked = maskEmail(registeredEmail);

      showProfileAlert(`Code sent to ${masked}. Check your inbox and spam folder.`, true);

      // Reveal Stage 2 (OTP boxes & countdown)
      if (otpStage2) otpStage2.style.display = 'block';

      // Reset and focus OTP boxes
      profileOtpBoxes.forEach((b) => {
        b.value = '';
        b.disabled = false;
        b.classList.remove('has-error', 'is-verified');
      });

      setTimeout(() => {
        if (profileOtpBoxes[0]) profileOtpBoxes[0].focus();
      }, 150);

      // Start 5-minute countdown and 30-second resend cooldown
      startOtpCountdown(300);
      startResendCooldown(30);

      if (btnSendPassOtp) btnSendPassOtp.disabled = false;
      if (btnSendPassOtpText) btnSendPassOtpText.textContent = 'Resend OTP ↺';
    } catch (networkErr) {
      console.error('[PROFILE] send-otp request failure:', networkErr);
      showProfileAlert('Network connection error while requesting verification code.', false);
      if (btnSendPassOtp) btnSendPassOtp.disabled = false;
      if (btnSendPassOtpText) btnSendPassOtpText.textContent = 'Send OTP';
    }
  }

  if (btnSendPassOtp) {
    btnSendPassOtp.addEventListener('click', sendProfileOtp);
  }

  if (btnResendPassOtp) {
    btnResendPassOtp.addEventListener('click', () => {
      if (!btnResendPassOtp.disabled) {
        sendProfileOtp();
      }
    });
  }

  // 2. OTP Boxes Auto-advance, backspace, paste and Enter key
  profileOtpBoxes.forEach((box, index) => {
    box.addEventListener('input', () => {
      box.value = box.value.replace(/[^0-9]/g, '');
      box.classList.remove('has-error');
      if (box.value && index < profileOtpBoxes.length - 1) {
        profileOtpBoxes[index + 1].focus();
      } else if (box.value && index === profileOtpBoxes.length - 1) {
        if (btnConfirmPassOtp) btnConfirmPassOtp.focus();
      }
    });

    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && index > 0) {
        profileOtpBoxes[index - 1].focus();
        profileOtpBoxes[index - 1].value = '';
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (btnConfirmPassOtp) btnConfirmPassOtp.click();
      }
    });

    box.addEventListener('paste', (e) => {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text').trim();
      const digits = text.replace(/[^0-9]/g, '').slice(0, 6).split('');
      digits.forEach((d, i) => {
        if (profileOtpBoxes[i]) {
          profileOtpBoxes[i].value = d;
          profileOtpBoxes[i].classList.remove('has-error');
        }
      });
      if (btnConfirmPassOtp) btnConfirmPassOtp.focus();
    });
  });

  // 3. Verify OTP Request
  if (btnConfirmPassOtp) {
    btnConfirmPassOtp.addEventListener('click', async () => {
      if (errOtp) errOtp.textContent = '';

      const enteredCode = profileOtpBoxes.map((b) => b.value).join('');
      if (enteredCode.length < 6) {
        triggerOtpShake();
        if (errOtp) errOtp.textContent = 'Please enter all 6 digits of the verification code.';
        showProfileAlert('6-digit code required.', false);
        return;
      }

      btnConfirmPassOtp.disabled = true;
      if (btnConfirmPassOtpText) btnConfirmPassOtpText.textContent = 'Verifying...';

      try {
        const response = await fetch('/api/profile/password/verify-otp', {
          method: 'POST',
          headers: getProfileAuthHeaders(),
          body: JSON.stringify({
            code: enteredCode,
            activeUsername: activeUser ? activeUser.username : ''
          })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          triggerOtpShake();
          profileOtpBoxes.forEach((b) => b.classList.add('has-error'));

          if (data.expired) {
            if (errOtp) errOtp.textContent = 'Code expired. Send a new one.';
            showProfileAlert('Code expired. Send a new one.', false);
          } else if (data.invalidated) {
            if (errOtp) errOtp.textContent = 'Maximum attempts exceeded. Code invalidated. Send a new one.';
            showProfileAlert('Maximum attempts exceeded. Code invalidated. Send a new one.', false);
          } else {
            const left = data.attemptsLeft !== undefined ? data.attemptsLeft : 0;
            const errString = `Wrong code, ${left} attempt${left === 1 ? '' : 's'} left`;
            if (errOtp) errOtp.textContent = errString;
            showProfileAlert(errString, false);
          }

          btnConfirmPassOtp.disabled = false;
          if (btnConfirmPassOtpText) btnConfirmPassOtpText.textContent = 'Verify code ✓';
          return;
        }

        // Code Accepted: Save resetToken and reveal new password fields
        currentPasswordResetToken = data.resetToken;
        if (otpCountdownInterval) clearInterval(otpCountdownInterval);

        profileOtpBoxes.forEach((b) => {
          b.classList.remove('has-error');
          b.classList.add('is-verified');
          b.disabled = true;
        });

        if (otpVerifiedBadge) otpVerifiedBadge.style.display = 'block';

        // Unlock and display new password form
        if (formPasswordOtp) {
          formPasswordOtp.style.display = 'block';
          if (inputNewPass) inputNewPass.disabled = false;
          if (inputConfirmPass) inputConfirmPass.disabled = false;
          if (btnSubmitNewPass) btnSubmitNewPass.disabled = false;
        }

        showProfileAlert('Code verified! Identity confirmed. You can now set your new password.', true);

        setTimeout(() => {
          if (inputNewPass) inputNewPass.focus();
        }, 150);

        btnConfirmPassOtp.disabled = false;
        if (btnConfirmPassOtpText) btnConfirmPassOtpText.textContent = 'Verified ✓';
      } catch (err) {
        console.error('[PROFILE] verify-otp request failure:', err);
        showProfileAlert('Network error during code verification.', false);
        btnConfirmPassOtp.disabled = false;
        if (btnConfirmPassOtpText) btnConfirmPassOtpText.textContent = 'Verify code ✓';
      }
    });
  }

  // 4. Save New Password Form Submission
  if (formPasswordOtp) {
    formPasswordOtp.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (errNewPass) errNewPass.textContent = '';
      if (errConfirmPass) errConfirmPass.textContent = '';

      if (!currentPasswordResetToken) {
        showProfileAlert('Code confirmation required before saving password.', false);
        return;
      }

      const newPassVal = inputNewPass ? inputNewPass.value.trim() : '';
      const confirmPassVal = inputConfirmPass ? inputConfirmPass.value.trim() : '';

      let passError = false;
      if (!newPassVal || newPassVal.length < 8) {
        if (errNewPass) errNewPass.textContent = 'New password must be at least 8 characters.';
        passError = true;
      }

      if (!confirmPassVal || confirmPassVal !== newPassVal) {
        if (errConfirmPass) errConfirmPass.textContent = 'Passwords do not match.';
        passError = true;
      }

      if (passError) {
        showProfileAlert('Please correct the new password fields.', false);
        return;
      }

      if (btnSubmitNewPass) {
        btnSubmitNewPass.disabled = true;
        btnSubmitNewPass.innerHTML = '<span>SAVING PASSWORD...</span>';
      }

      try {
        const response = await fetch('/api/profile/password/change', {
          method: 'POST',
          headers: getProfileAuthHeaders(),
          body: JSON.stringify({
            resetToken: currentPasswordResetToken,
            newPassword: newPassVal,
            confirmPassword: confirmPassVal,
            activeUsername: activeUser ? activeUser.username : ''
          })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          const msg = data.error || 'Failed to update password.';
          showProfileAlert(msg, false);
          if (btnSubmitNewPass) {
            btnSubmitNewPass.disabled = false;
            btnSubmitNewPass.innerHTML = '<span>SAVE NEW PASSWORD</span>';
          }
          return;
        }

        // Also update stored client users list to ensure seamless offline demo consistency
        const users = getStoredUsersList();
        const userIdx = users.findIndex(
          (u) => u.username && u.username.toLowerCase() === activeUser.username.toLowerCase()
        );
        if (userIdx >= 0) {
          users[userIdx].password = newPassVal;
          saveStoredUsersList(users);
        }

        // Clear inputs and reset UI
        if (inputNewPass) {
          inputNewPass.value = '';
          inputNewPass.disabled = true;
        }
        if (inputConfirmPass) {
          inputConfirmPass.value = '';
          inputConfirmPass.disabled = true;
        }
        profileOtpBoxes.forEach((b) => {
          b.value = '';
          b.disabled = false;
          b.classList.remove('is-verified', 'has-error');
        });

        if (otpStage2) otpStage2.style.display = 'none';
        if (otpVerifiedBadge) otpVerifiedBadge.style.display = 'none';
        if (formPasswordOtp) formPasswordOtp.style.display = 'none';

        currentPasswordResetToken = null;

        // Reset strength meter
        const segments = [seg1, seg2, seg3, seg4];
        segments.forEach((s) => {
          if (s) {
            s.style.background = 'rgba(255, 255, 255, 0.1)';
            s.style.boxShadow = 'none';
          }
        });
        if (strengthLabel) {
          strengthLabel.textContent = 'STRENGTH: ---';
          strengthLabel.style.color = 'var(--color-text-dim)';
        }

        if (btnSendPassOtpText) btnSendPassOtpText.textContent = 'Send OTP';
        if (btnSubmitNewPass) {
          btnSubmitNewPass.disabled = true;
          btnSubmitNewPass.innerHTML = '<span>SAVE NEW PASSWORD</span>';
        }

        // Success notification: Keep user signed in
        showProfileAlert('Password updated', true);
      } catch (err) {
        console.error('[PROFILE] change password request failure:', err);
        showProfileAlert('Network error occurred while updating password.', false);
        if (btnSubmitNewPass) {
          btnSubmitNewPass.disabled = false;
          btnSubmitNewPass.innerHTML = '<span>SAVE NEW PASSWORD</span>';
        }
      }
    });
  }

  // --- Account Deletion Flow (Requires Username and Password confirmation) ---
  const btnTriggerDelete = document.getElementById('btn-trigger-delete-account');
  const deleteModal = document.getElementById('delete-account-modal');
  const btnCloseDeleteModal = document.getElementById('btn-close-delete-modal');
  const btnCancelDelete = document.getElementById('btn-cancel-delete');
  const btnConfirmDelete = document.getElementById('btn-confirm-delete');
  const deleteConfirmInput = document.getElementById('delete-confirm-input');
  const deleteConfirmPassword = document.getElementById('delete-confirm-password');
  const deleteConfirmError = document.getElementById('delete-confirm-error');
  const deletePasswordError = document.getElementById('delete-password-error');

  function openDeleteModal() {
    if (!deleteModal) return;
    deleteModal.classList.add('active');
    if (deleteConfirmInput) {
      deleteConfirmInput.value = '';
      deleteConfirmInput.focus();
    }
    if (deleteConfirmPassword) deleteConfirmPassword.value = '';
    if (deleteConfirmError) deleteConfirmError.textContent = '';
    if (deletePasswordError) deletePasswordError.textContent = '';
    if (btnConfirmDelete) {
      btnConfirmDelete.disabled = true;
      btnConfirmDelete.style.opacity = '0.4';
      btnConfirmDelete.style.cursor = 'not-allowed';
    }
    sound.alert();
  }

  function closeDeleteModal() {
    if (!deleteModal) return;
    deleteModal.classList.remove('active');
    if (deleteConfirmInput) deleteConfirmInput.value = '';
    if (deleteConfirmPassword) deleteConfirmPassword.value = '';
  }

  if (btnTriggerDelete) btnTriggerDelete.addEventListener('click', openDeleteModal);
  if (btnCloseDeleteModal) btnCloseDeleteModal.addEventListener('click', closeDeleteModal);
  if (btnCancelDelete) btnCancelDelete.addEventListener('click', closeDeleteModal);

  function checkDeleteModalReady() {
    if (!btnConfirmDelete) return;
    const userVal = deleteConfirmInput ? deleteConfirmInput.value.trim() : '';
    const passVal = deleteConfirmPassword ? deleteConfirmPassword.value : '';

    const userMatch = (userVal.toLowerCase() === activeUser.username.toLowerCase()) || (userVal.toUpperCase() === 'DELETE');
    // Enabled if username matches (and if password field has input or if user enters it)
    const isReady = userMatch && (passVal.length > 0 || userVal.toUpperCase() === 'DELETE');

    btnConfirmDelete.disabled = !isReady;
    btnConfirmDelete.style.opacity = isReady ? '1' : '0.4';
    btnConfirmDelete.style.cursor = isReady ? 'pointer' : 'not-allowed';
    btnConfirmDelete.style.boxShadow = isReady ? '0 0 20px var(--cyber-red-glow)' : 'none';
  }

  if (deleteConfirmInput) deleteConfirmInput.addEventListener('input', checkDeleteModalReady);
  if (deleteConfirmPassword) deleteConfirmPassword.addEventListener('input', checkDeleteModalReady);

  if (btnConfirmDelete) {
    btnConfirmDelete.addEventListener('click', async () => {
      if (deleteConfirmError) deleteConfirmError.textContent = '';
      if (deletePasswordError) deletePasswordError.textContent = '';

      const userVal = deleteConfirmInput ? deleteConfirmInput.value.trim() : '';
      const passVal = deleteConfirmPassword ? deleteConfirmPassword.value : '';

      const userMatch = (userVal.toLowerCase() === activeUser.username.toLowerCase()) || (userVal.toUpperCase() === 'DELETE');
      if (!userMatch) {
        if (deleteConfirmError) deleteConfirmError.textContent = 'Username does not match.';
        return;
      }

      if (!passVal) {
        if (deletePasswordError) deletePasswordError.textContent = 'Password is required to confirm termination.';
        return;
      }

      btnConfirmDelete.disabled = true;
      btnConfirmDelete.textContent = 'PURGING OPERATOR...';

      try {
        const response = await fetch('/api/profile/delete', {
          method: 'DELETE',
          headers: getProfileAuthHeaders(),
          body: JSON.stringify({
            confirmUsername: userVal.toUpperCase() === 'DELETE' ? activeUser.username : userVal,
            password: passVal
          })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          const msg = data.error || 'Failed to terminate account.';
          if (deletePasswordError) deletePasswordError.textContent = msg;
          btnConfirmDelete.disabled = false;
          btnConfirmDelete.textContent = 'TERMINATE OPERATOR PROFILE';
          sound.alert();
          return;
        }

        sound.alert();

        // Remove from cyber_simulator_users in localStorage
        const users = getStoredUsersList();
        const filtered = users.filter((u) => u.username && u.username.toLowerCase() !== activeUser.username.toLowerCase());
        saveStoredUsersList(filtered);

        // Purge session
        try {
          sessionStorage.removeItem('cyber_active_user');
          localStorage.removeItem('cyber_active_user');
          sessionStorage.removeItem('cyber_token');
          localStorage.removeItem('cyber_token');
        } catch (err) {}

        closeDeleteModal();

        // Animated transition out
        const layout = document.querySelector('.dash-app-layout');
        if (layout) {
          layout.style.transition = 'opacity 0.4s ease-out, transform 0.4s ease-out';
          layout.style.opacity = '0';
          layout.style.transform = 'scale(0.98)';
        }

        setTimeout(() => {
          window.location.href = 'index.html?terminated=1';
        }, 400);
      } catch (err) {
        console.error('[PROFILE] delete account error:', err);
        if (deletePasswordError) deletePasswordError.textContent = 'Network error communicating with purge daemon.';
        btnConfirmDelete.disabled = false;
        btnConfirmDelete.textContent = 'TERMINATE OPERATOR PROFILE';
      }
    });
  }

  // ============================================================================
  // 10. SECTION 5: COURSE-BASED LEARNING PLATFORM & LIVE SANDBOX SIMULATOR
  // ============================================================================
  let currentCoursesCatalog = [];
  let currentActiveCourse = null;
  let currentActiveChapter = null;
  let activeRunnerStep = 1;
  let userExerciseAnswers = {};
  let userPracticalAnswers = {};
  let exerciseEvaluationResult = null;
  let liveSimSession = null;
  let chapterSimTimerInterval = null;
  let attackIntervalTimer = null;

  function getTrainingAuthHeaders() {
    const token = sessionStorage.getItem('cyber_token') || '';
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      'x-operator-username': (activeUser && activeUser.username) || 'operator'
    };
  }

  // A. Load Courses Catalog
  async function loadCourses() {
    const grid = document.getElementById('courses-grid-cards');
    if (!grid) return;

    try {
      const res = await fetch('/api/courses', {
        headers: getTrainingAuthHeaders()
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        grid.innerHTML = '<div class="course-card-skeleton">Failed to load courses from curriculum daemon.</div>';
        return;
      }

      currentCoursesCatalog = data.courses || [];
      renderCoursesGrid('all');
    } catch (err) {
      console.error('[COURSES] Load error:', err);
      if (grid) grid.innerHTML = '<div class="course-card-skeleton">Unable to connect to curriculum service.</div>';
    }
  }

  function renderCoursesGrid(filterLevel) {
    const grid = document.getElementById('courses-grid-cards');
    if (!grid) return;

    const filtered = currentCoursesCatalog.filter((c) => {
      if (!filterLevel || filterLevel === 'all') return true;
      return (c.level || '').toLowerCase() === filterLevel.toLowerCase();
    });

    if (filtered.length === 0) {
      grid.innerHTML = '<div class="course-card-skeleton">No courses available for this track tier.</div>';
      return;
    }

    grid.innerHTML = filtered.map((course) => {
      const levelClass = (course.level || 'Beginner').toLowerCase();
      const progress = Math.min(100, Math.max(0, course.progressPercent || 0));
      const strokeDash = 2 * Math.PI * 34;
      const strokeOffset = strokeDash - (strokeDash * progress) / 100;

      return `
        <div class="course-catalog-card" data-slug="${course.slug}">
          <div>
            <div class="course-card-top">
              <span class="course-level-badge level-${levelClass}">${course.level}</span>
              <span class="course-rank-chip">RANK #${course.userCourseRank || 1}</span>
            </div>
            <h3 class="course-card-title">${course.title}</h3>
            <p class="course-card-desc">${course.description}</p>
          </div>

          <div>
            <div class="course-meta-row">
              <span class="course-meta-item">📚 ${course.chaptersCount} Chapters</span>
              <span class="course-meta-item">⏱️ ${course.estimatedMinutes}m est.</span>
              <span class="course-meta-item">🏆 ${course.totalCourseScore || 0} XP</span>
            </div>

            <div class="course-card-actions">
              <div class="progress-ring-box" style="width: 50px; height: 50px;">
                <svg width="50" height="50">
                  <circle cx="25" cy="25" r="20" stroke="rgba(255,255,255,0.1)" stroke-width="4" fill="transparent"></circle>
                  <circle cx="25" cy="25" r="20" stroke="var(--neon-cyan)" stroke-width="4" fill="transparent"
                    stroke-dasharray="${2 * Math.PI * 20}" stroke-dashoffset="${(2 * Math.PI * 20) - ((2 * Math.PI * 20) * progress) / 100}"
                    stroke-linecap="round"></circle>
                </svg>
                <div class="ring-label-text" style="font-size: 0.72rem;">${progress}%</div>
              </div>

              <button type="button" class="btn-open-course" data-slug="${course.slug}">
                <span>${course.isComplete ? 'REVIEW COURSE' : progress > 0 ? 'RESUME COURSE' : 'START COURSE'}</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Attach click handlers
    grid.querySelectorAll('.btn-open-course').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const slug = btn.getAttribute('data-slug');
        openCourse(slug);
      });
    });
  }

  // Course filter buttons
  document.querySelectorAll('.course-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      document.querySelectorAll('.course-filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.getAttribute('data-filter') || 'all';
      renderCoursesGrid(filter);
    });
  });

  // B. Open Course Detail & Ordered Chapters
  async function openCourse(slug) {
    sound.click();
    const catalogContainer = document.getElementById('courses-catalog-container');
    const detailContainer = document.getElementById('course-detail-container');
    const runnerContainer = document.getElementById('chapter-runner-container');

    if (catalogContainer) catalogContainer.style.display = 'none';
    if (runnerContainer) runnerContainer.style.display = 'none';
    if (detailContainer) detailContainer.style.display = 'block';

    try {
      const res = await fetch(`/api/courses/${slug}`, {
        headers: getTrainingAuthHeaders()
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        alert(data.error || 'Failed to load course details.');
        return;
      }

      currentActiveCourse = data.course;
      renderCourseDetail(data.course);
    } catch (err) {
      console.error('[COURSE DETAIL] Load error:', err);
    }
  }

  function renderCourseDetail(course) {
    const titleEl = document.getElementById('course-detail-title');
    const descEl = document.getElementById('course-detail-desc');
    const levelEl = document.getElementById('course-detail-level');
    const durEl = document.getElementById('course-detail-duration');
    const percentEl = document.getElementById('course-detail-percent');
    const ratioEl = document.getElementById('course-detail-completed-ratio');
    const ringEl = document.getElementById('course-detail-ring');
    const chaptersContainer = document.getElementById('chapters-list-container');

    if (titleEl) titleEl.textContent = course.title;
    if (descEl) descEl.textContent = course.description;
    if (levelEl) {
      levelEl.textContent = (course.level || 'Beginner').toUpperCase();
      levelEl.className = `level-badge level-${(course.level || 'Beginner').toLowerCase()}`;
    }
    if (durEl) durEl.textContent = `⏱️ ${course.estimatedMinutes || 45} MINS`;

    const progress = Math.min(100, Math.max(0, course.progressPercent || 0));
    if (percentEl) percentEl.textContent = `${progress}%`;
    if (ratioEl) ratioEl.textContent = `${course.completedCount || 0} / ${course.chaptersCount || (course.chapters ? course.chapters.length : 3)} CHAPTERS`;

    if (ringEl) {
      const dash = 238.7;
      ringEl.style.strokeDashoffset = dash - (dash * progress) / 100;
    }

    if (!chaptersContainer) return;

    if (!course.chapters || course.chapters.length === 0) {
      chaptersContainer.innerHTML = '<div class="chapter-row-card"><p style="color: var(--color-text-dim);">No chapters authored for this curriculum yet.</p></div>';
      return;
    }

    chaptersContainer.innerHTML = course.chapters.map((ch, idx) => {
      const isLocked = !ch.isUnlocked;
      const isDone = ch.isCompleted;
      const cardClass = isDone ? 'completed' : isLocked ? 'locked' : 'unlocked';
      const statusPill = isDone ? '<span class="level-status-pill" style="color: var(--neon-green)">COMPLETED</span>' :
        isLocked ? '<span class="level-status-pill" style="color: var(--color-text-dim)">🔒 LOCKED</span>' :
        '<span class="level-status-pill" style="color: var(--neon-cyan)">READY</span>';

      return `
        <div class="chapter-row-card ${cardClass}">
          <div class="chapter-info-col">
            <div class="chapter-num-disc">${isDone ? '✓' : idx + 1}</div>
            <div>
              <div style="display: flex; align-items: center; gap: 8px;">
                <h4 class="chapter-title-text">${ch.title}</h4>
                ${statusPill}
              </div>
              <div class="chapter-meta-line">
                <span>⏱️ Par Time: ${ch.parTimeSeconds}s</span>
                ${ch.bestScore ? `<span>🏆 Best: ${ch.bestScore} pts (${ch.bestAccuracy || 0}%)</span>` : '<span>Best: Not attempted</span>'}
                ${ch.bestTime ? `<span>⚡ Record: ${ch.bestTime}s</span>` : ''}
              </div>
            </div>
          </div>

          <div>
            ${isLocked ? `
              <button type="button" class="btn-start-chapter" disabled style="opacity: 0.4; cursor: not-allowed;">
                🔒 Complete Prev Chapter
              </button>
            ` : `
              <button type="button" class="btn-start-chapter" data-chap-id="${ch.id}">
                ${isDone ? 'Review Chapter ↺' : ch.status === 'In progress' ? 'Resume Chapter →' : 'Start Chapter →'}
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');

    // Attach click events
    chaptersContainer.querySelectorAll('.btn-start-chapter:not([disabled])').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chapId = btn.getAttribute('data-chap-id');
        const chapter = course.chapters.find((c) => c.id === chapId);
        if (chapter) openChapterRunner(course.slug, chapter);
      });
    });
  }

  // Back to courses button
  const btnBackCourses = document.getElementById('btn-back-to-courses');
  if (btnBackCourses) {
    btnBackCourses.addEventListener('click', () => {
      sound.click();
      const catalog = document.getElementById('courses-catalog-container');
      const detail = document.getElementById('course-detail-container');
      if (detail) detail.style.display = 'none';
      if (catalog) catalog.style.display = 'block';
      loadCourses();
    });
  }

  // C. 4-Step Chapter Runner Engine
  function openChapterRunner(courseSlug, chapter) {
    sound.click();
    currentActiveChapter = chapter;
    userExerciseAnswers = {};
    userPracticalAnswers = {};
    exerciseEvaluationResult = null;

    const detailContainer = document.getElementById('course-detail-container');
    const runnerContainer = document.getElementById('chapter-runner-container');
    if (detailContainer) detailContainer.style.display = 'none';
    if (runnerContainer) runnerContainer.style.display = 'block';

    const parEl = document.getElementById('runner-par-time');
    const badgeEl = document.getElementById('runner-chapter-badge');
    if (parEl) parEl.textContent = `${chapter.parTimeSeconds || 180}s`;
    if (badgeEl) badgeEl.textContent = `CHAPTER ${chapter.order}: ${chapter.title.toUpperCase()}`;

    // Render Step 1 Content
    renderStep1Lesson(chapter);
    goToRunnerStep(1);
  }

  function goToRunnerStep(stepNumber) {
    sound.click();
    activeRunnerStep = stepNumber;

    // Update stepper dots
    for (let i = 1; i <= 4; i++) {
      const node = document.getElementById(`step-node-${i}`);
      const line = document.getElementById(`step-line-${i}`);
      const panel = document.getElementById(`step-content-${i}`);

      if (node) {
        node.classList.toggle('active', i === stepNumber);
        node.classList.toggle('completed', i < stepNumber);
      }
      if (line) {
        line.style.background = i < stepNumber ? 'var(--neon-green)' : 'rgba(255, 255, 255, 0.1)';
      }
      if (panel) {
        panel.style.display = i === stepNumber ? 'block' : 'none';
      }
    }

    const debriefPanel = document.getElementById('step-content-debrief');
    if (debriefPanel) debriefPanel.style.display = 'none';

    // Step-specific initializations
    if (stepNumber === 2) {
      renderStep2Exercises(currentActiveChapter);
    } else if (stepNumber === 3) {
      renderStep3Practical(currentActiveChapter);
    } else if (stepNumber === 4) {
      renderStep4Briefing(currentActiveChapter);
    }
  }

  // Stepper dot clicks
  for (let i = 1; i <= 4; i++) {
    const node = document.getElementById(`step-node-${i}`);
    if (node) {
      node.addEventListener('click', () => {
        // Only allow moving backward or to current step freely
        if (i <= activeRunnerStep) {
          goToRunnerStep(i);
        }
      });
    }
  }

  // Back to curriculum button
  const btnBackCurriculum = document.getElementById('btn-back-to-course-detail');
  if (btnBackCurriculum) {
    btnBackCurriculum.addEventListener('click', () => {
      sound.click();
      if (liveSimSession) cleanupLiveSim();
      const runner = document.getElementById('chapter-runner-container');
      const detail = document.getElementById('course-detail-container');
      if (runner) runner.style.display = 'none';
      if (detail) detail.style.display = 'block';
      if (currentActiveCourse) openCourse(currentActiveCourse.slug);
    });
  }

  // --- STEP 1: LEARN ---
  function renderStep1Lesson(chapter) {
    const lesson = chapter.lesson || {};
    const titleEl = document.getElementById('lesson-panel-title');
    const bodyEl = document.getElementById('lesson-panel-body');
    const diagramCard = document.getElementById('lesson-diagram-card');
    const exampleEl = document.getElementById('lesson-panel-example');
    const takeawaysEl = document.getElementById('lesson-panel-takeaways');

    if (titleEl) titleEl.textContent = lesson.title || chapter.title;
    if (bodyEl) bodyEl.textContent = lesson.content || '';
    if (exampleEl) exampleEl.textContent = lesson.realWorldExample || '';

    if (takeawaysEl) {
      const items = lesson.keyTakeaways || [
        'Malware has a malicious purpose (theft, disruption, or unauthorized access).',
        'Most infections require user action (such as executing downloads or clicking links).',
        'Different malware classifications require distinct incident containment and remediation steps.'
      ];
      takeawaysEl.innerHTML = items.map((item) => `<li>${item}</li>`).join('');
    }

    if (diagramCard) {
      diagramCard.innerHTML = renderDynamicDiagram(lesson.diagramType || 'malware-types');
    }
  }

  function renderDynamicDiagram(diagramType) {
    if (diagramType === 'spread-vectors') {
      return `
        <div style="font-family: var(--font-mono); font-size: 0.78rem; color: var(--neon-cyan); margin-bottom: 8px;">
          MALWARE INFECTION & PROPAGATION VECTORS
        </div>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 12px;">
          <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(0,240,255,0.25); border-radius: 6px; padding: 10px;">
            <div style="font-size: 1.4rem;">🎣</div>
            <strong style="color: #fff; font-size: 0.78rem;">Phishing Lures</strong>
            <p style="font-size: 0.7rem; color: var(--color-text-dim); margin-top: 4px;">Deceptive links & weaponized attachments</p>
          </div>
          <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(0,240,255,0.25); border-radius: 6px; padding: 10px;">
            <div style="font-size: 1.4rem;">📦</div>
            <strong style="color: #fff; font-size: 0.78rem;">Fake Utilities</strong>
            <p style="font-size: 0.7rem; color: var(--color-text-dim); margin-top: 4px;">Trojans disguised as converters/boosters</p>
          </div>
          <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(0,240,255,0.25); border-radius: 6px; padding: 10px;">
            <div style="font-size: 1.4rem;">💾</div>
            <strong style="color: #fff; font-size: 0.78rem;">Physical USB</strong>
            <p style="font-size: 0.7rem; color: var(--color-text-dim); margin-top: 4px;">Dropped autorun infected flash media</p>
          </div>
          <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(0,240,255,0.25); border-radius: 6px; padding: 10px;">
            <div style="font-size: 1.4rem;">🔓</div>
            <strong style="color: #fff; font-size: 0.78rem;">Unpatched CVEs</strong>
            <p style="font-size: 0.7rem; color: var(--color-text-dim); margin-top: 4px;">Remote code execution over legacy SMB</p>
          </div>
        </div>
      `;
    }

    if (diagramType === 'incident-phases') {
      return `
        <div style="font-family: var(--font-mono); font-size: 0.78rem; color: var(--neon-cyan); margin-bottom: 8px;">
          5-PHASE INCIDENT RESPONSE (IR) LIFECYCLE
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 12px;">
          <div style="flex: 1; background: rgba(0,240,255,0.08); border: 1px solid var(--neon-cyan); border-radius: 6px; padding: 8px; text-align: center;">
            <strong style="color: var(--neon-cyan); font-size: 0.75rem;">1. IDENTIFY</strong>
            <div style="font-size: 0.68rem; color: var(--color-text-dim);">Locate infection</div>
          </div>
          <span style="color: var(--neon-cyan);">→</span>
          <div style="flex: 1; background: rgba(0,255,163,0.08); border: 1px solid var(--neon-green); border-radius: 6px; padding: 8px; text-align: center;">
            <strong style="color: var(--neon-green); font-size: 0.75rem;">2. CONTAIN</strong>
            <div style="font-size: 0.68rem; color: var(--color-text-dim);">Isolate & block</div>
          </div>
          <span style="color: var(--neon-green);">→</span>
          <div style="flex: 1; background: rgba(255,184,0,0.08); border: 1px solid #ffb800; border-radius: 6px; padding: 8px; text-align: center;">
            <strong style="color: #ffb800; font-size: 0.75rem;">3. ERADICATE</strong>
            <div style="font-size: 0.68rem; color: var(--color-text-dim);">Kill & quarantine</div>
          </div>
          <span style="color: #ffb800;">→</span>
          <div style="flex: 1; background: rgba(139,92,246,0.08); border: 1px solid #8b5cf6; border-radius: 6px; padding: 8px; text-align: center;">
            <strong style="color: #c4b5fd; font-size: 0.75rem;">4. RECOVER</strong>
            <div style="font-size: 0.68rem; color: var(--color-text-dim);">Restore backup</div>
          </div>
          <span style="color: #8b5cf6;">→</span>
          <div style="flex: 1; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; padding: 8px; text-align: center;">
            <strong style="color: #fff; font-size: 0.75rem;">5. REVIEW</strong>
            <div style="font-size: 0.68rem; color: var(--color-text-dim);">Post-mortem</div>
          </div>
        </div>
      `;
    }

    // Default: malware-types
    return `
      <div style="font-family: var(--font-mono); font-size: 0.78rem; color: var(--neon-cyan); margin-bottom: 8px;">
        MALICIOUS PAYLOAD TAXONOMY & BEHAVIOR MATRIX
      </div>
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 12px; text-align: left;">
        <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(0,240,255,0.2); border-radius: 6px; padding: 8px 12px;">
          <strong style="color: var(--neon-cyan); font-size: 0.8rem;">🐛 Worm</strong>
          <p style="font-size: 0.72rem; color: #cbd5e1; margin-top: 2px;">Self-replicates over network without user execution.</p>
        </div>
        <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(0,240,255,0.2); border-radius: 6px; padding: 8px 12px;">
          <strong style="color: var(--neon-green); font-size: 0.8rem;">📦 Trojan</strong>
          <p style="font-size: 0.72rem; color: #cbd5e1; margin-top: 2px;">Disguised as useful tool, opens remote backdoor.</p>
        </div>
        <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,49,88,0.3); border-radius: 6px; padding: 8px 12px;">
          <strong style="color: var(--neon-red); font-size: 0.8rem;">🔒 Ransomware</strong>
          <p style="font-size: 0.72rem; color: #cbd5e1; margin-top: 2px;">Encrypts data files and extorts ransom payment.</p>
        </div>
        <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,184,0,0.2); border-radius: 6px; padding: 8px 12px;">
          <strong style="color: #ffb800; font-size: 0.8rem;">⌨️ Keylogger</strong>
          <p style="font-size: 0.72rem; color: #cbd5e1; margin-top: 2px;">Covertly captures keystrokes and credentials.</p>
        </div>
        <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(139,92,246,0.3); border-radius: 6px; padding: 8px 12px;">
          <strong style="color: #c4b5fd; font-size: 0.8rem;">🤖 Botnet</strong>
          <p style="font-size: 0.72rem; color: #cbd5e1; margin-top: 2px;">Swarm of zombies controlled by remote botmaster.</p>
        </div>
        <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; padding: 8px 12px;">
          <strong style="color: #fff; font-size: 0.8rem;">👻 Rootkit</strong>
          <p style="font-size: 0.72rem; color: #cbd5e1; margin-top: 2px;">Subverts kernel/hypervisor to hide malicious artifacts.</p>
        </div>
      </div>
    `;
  }

  // Next to exercises button
  const btnNextExercises = document.getElementById('btn-next-to-exercises');
  if (btnNextExercises) {
    btnNextExercises.addEventListener('click', () => {
      goToRunnerStep(2);
    });
  }

  // --- STEP 2: EXERCISES ---
  function renderStep2Exercises(chapter) {
    const list = document.getElementById('exercises-questions-list');
    const badge = document.getElementById('exercises-live-badge');
    const banner = document.getElementById('exercises-feedback-banner');
    const btnSubmit = document.getElementById('btn-submit-exercises');
    const btnNext = document.getElementById('btn-next-to-practical');

    if (banner) banner.style.display = 'none';
    if (btnNext) btnNext.style.display = 'none';
    if (btnSubmit) {
      btnSubmit.style.display = 'inline-flex';
      btnSubmit.disabled = false;
      btnSubmit.textContent = 'Submit Answers & Validate';
    }

    const exercises = chapter.exercises || [];
    if (badge) badge.textContent = `0 / ${exercises.length} ANSWERED`;

    if (!list) return;
    list.innerHTML = exercises.map((ex, idx) => `
      <div class="exercise-item-card" id="ex-card-${ex.id}">
        <div class="exercise-question-title">${idx + 1}. ${ex.question}</div>
        <div class="exercise-options-group">
          ${ex.options.map((opt, optIdx) => `
            <label class="exercise-option-label" data-ex-id="${ex.id}" data-opt-idx="${optIdx}">
              <input type="radio" name="opt-${ex.id}" value="${optIdx}" style="accent-color: var(--neon-cyan);">
              <span>${opt}</span>
            </label>
          `).join('')}
        </div>
        <div class="exercise-explanation-box" id="ex-explain-${ex.id}" style="display: none;"></div>
      </div>
    `).join('');

    // Handle selection clicks
    list.querySelectorAll('.exercise-option-label').forEach((label) => {
      label.addEventListener('click', () => {
        const exId = label.getAttribute('data-ex-id');
        const optIdx = Number(label.getAttribute('data-opt-idx'));
        userExerciseAnswers[exId] = optIdx;

        // Visual radio selection
        const group = label.closest('.exercise-options-group');
        group.querySelectorAll('.exercise-option-label').forEach((l) => l.classList.remove('selected'));
        label.classList.add('selected');
        const radio = label.querySelector('input[type="radio"]');
        if (radio) radio.checked = true;

        const answeredCount = Object.keys(userExerciseAnswers).length;
        if (badge) badge.textContent = `${answeredCount} / ${exercises.length} ANSWERED`;
        sound.click();
      });
    });
  }

  // Submit exercises button
  const btnSubmitExercises = document.getElementById('btn-submit-exercises');
  if (btnSubmitExercises) {
    btnSubmitExercises.addEventListener('click', async () => {
      const chapter = currentActiveChapter;
      if (!chapter) return;

      const exercises = chapter.exercises || [];
      const answeredCount = Object.keys(userExerciseAnswers).length;

      if (answeredCount < exercises.length) {
        alert(`Please answer all ${exercises.length} questions before submitting.`);
        return;
      }

      btnSubmitExercises.disabled = true;
      btnSubmitExercises.textContent = 'Evaluating with Server Truth...';

      try {
        const res = await fetch(`/api/chapters/${chapter.id}/exercises/submit`, {
          method: 'POST',
          headers: getTrainingAuthHeaders(),
          body: JSON.stringify({
            exerciseAnswers: userExerciseAnswers,
            practicalAnswers: userPracticalAnswers
          })
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          alert(data.error || 'Evaluation failure.');
          btnSubmitExercises.disabled = false;
          btnSubmitExercises.textContent = 'Submit Answers & Validate';
          return;
        }

        exerciseEvaluationResult = data;
        displayExerciseEvaluation(data);
      } catch (err) {
        console.error('[EXERCISES] Submission error:', err);
        btnSubmitExercises.disabled = false;
        btnSubmitExercises.textContent = 'Submit Answers & Validate';
      }
    });
  }

  function displayExerciseEvaluation(data) {
    sound.success();
    const banner = document.getElementById('exercises-feedback-banner');
    const btnSubmit = document.getElementById('btn-submit-exercises');
    const btnNext = document.getElementById('btn-next-to-practical');

    if (btnSubmit) btnSubmit.style.display = 'none';
    if (btnNext) btnNext.style.display = 'inline-flex';

    (data.exerciseResults || []).forEach((res) => {
      const card = document.getElementById(`ex-card-${res.id}`);
      const explainBox = document.getElementById(`ex-explain-${res.id}`);
      if (!card) return;

      const labels = card.querySelectorAll('.exercise-option-label');
      labels.forEach((label) => {
        const idx = Number(label.getAttribute('data-opt-idx'));
        if (idx === Number(res.correctOption)) {
          label.classList.add('is-correct');
        } else if (idx === Number(res.submitted) && !res.isCorrect) {
          label.classList.add('is-incorrect');
        }
      });

      if (explainBox && res.explanation) {
        explainBox.style.display = 'block';
        explainBox.innerHTML = `<strong>${res.isCorrect ? '✓ CORRECT' : '✗ INCORRECT'}:</strong> ${res.explanation}`;
      }
    });

    if (banner) {
      banner.style.display = 'block';
      const pct = data.combinedAccuracy || 0;
      const passed = data.passed;
      banner.className = `exercise-feedback-banner ${passed ? 'pass-banner' : 'retry-banner'}`;
      banner.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <div>
            <strong style="color: ${passed ? 'var(--neon-green)' : 'var(--neon-red)'}; font-size: 0.95rem;">
              ${passed ? 'EXERCISES PASSED' : 'RETRY SUGGESTED'} (${pct}% ACCURACY)
            </strong>
            <p style="font-size: 0.8rem; color: #cbd5e1; margin-top: 2px;">
              ${passed ? 'Strong comprehension demonstrated! Proceed to practical evidence questions.' : 'Passing threshold is 60%. Review explanations above and proceed.'}
            </p>
          </div>
          <span style="font-family: var(--font-mono); font-size: 1.2rem; font-weight: 700; color: ${passed ? 'var(--neon-green)' : 'var(--neon-red)'}">
            ${data.totalCorrect} / ${data.totalQuestions}
          </span>
        </div>
      `;
    }
  }

  // Back to learn button
  const btnBackLearn = document.getElementById('btn-back-to-learn');
  if (btnBackLearn) {
    btnBackLearn.addEventListener('click', () => {
      goToRunnerStep(1);
    });
  }

  // Next to practical button
  const btnNextPractical = document.getElementById('btn-next-to-practical');
  if (btnNextPractical) {
    btnNextPractical.addEventListener('click', () => {
      goToRunnerStep(3);
    });
  }

  // --- STEP 3: PRACTICAL QUESTIONS ---
  function renderStep3Practical(chapter) {
    const list = document.getElementById('practical-questions-list');
    const banner = document.getElementById('practical-feedback-banner');
    const btnSubmit = document.getElementById('btn-submit-practical');
    const btnNext = document.getElementById('btn-next-to-simulator');

    if (banner) banner.style.display = 'none';
    if (btnNext) btnNext.style.display = 'none';
    if (btnSubmit) {
      btnSubmit.style.display = 'inline-flex';
      btnSubmit.disabled = false;
      btnSubmit.textContent = 'Validate Evidence Analysis';
    }

    const practicalQs = chapter.practicalQuestions || [];
    if (!list) return;

    list.innerHTML = practicalQs.map((pq, idx) => `
      <div class="exercise-item-card" id="pq-card-${pq.id}">
        <div class="evidence-context-box"><strong>[EVIDENCE LOG SNIPPET #${idx + 1}]</strong>\n${pq.evidenceContext || ''}</div>
        <div class="exercise-question-title"><strong>P${idx + 1}.</strong> ${pq.prompt}</div>
        <div class="exercise-options-group">
          ${pq.choices.map((choice, cIdx) => `
            <label class="exercise-option-label" data-pq-id="${pq.id}" data-choice-idx="${cIdx}">
              <input type="radio" name="pq-${pq.id}" value="${cIdx}" style="accent-color: var(--neon-cyan);">
              <span>${choice}</span>
            </label>
          `).join('')}
        </div>
        <div class="exercise-explanation-box" id="pq-explain-${pq.id}" style="display: none;"></div>
      </div>
    `).join('');

    list.querySelectorAll('.exercise-option-label').forEach((label) => {
      label.addEventListener('click', () => {
        const pqId = label.getAttribute('data-pq-id');
        const cIdx = Number(label.getAttribute('data-choice-idx'));
        userPracticalAnswers[pqId] = cIdx;

        const group = label.closest('.exercise-options-group');
        group.querySelectorAll('.exercise-option-label').forEach((l) => l.classList.remove('selected'));
        label.classList.add('selected');
        const radio = label.querySelector('input[type="radio"]');
        if (radio) radio.checked = true;
        sound.click();
      });
    });
  }

  // Submit practical questions
  const btnSubmitPractical = document.getElementById('btn-submit-practical');
  if (btnSubmitPractical) {
    btnSubmitPractical.addEventListener('click', async () => {
      const chapter = currentActiveChapter;
      if (!chapter) return;

      const pqs = chapter.practicalQuestions || [];
      if (Object.keys(userPracticalAnswers).length < pqs.length) {
        alert(`Please evaluate all ${pqs.length} evidence scenarios.`);
        return;
      }

      btnSubmitPractical.disabled = true;
      btnSubmitPractical.textContent = 'Verifying with Audit Daemon...';

      try {
        const res = await fetch(`/api/chapters/${chapter.id}/exercises/submit`, {
          method: 'POST',
          headers: getTrainingAuthHeaders(),
          body: JSON.stringify({
            exerciseAnswers: userExerciseAnswers,
            practicalAnswers: userPracticalAnswers
          })
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          alert(data.error || 'Validation error.');
          btnSubmitPractical.disabled = false;
          btnSubmitPractical.textContent = 'Validate Evidence Analysis';
          return;
        }

        displayPracticalEvaluation(data);
      } catch (err) {
        console.error('[PRACTICAL] Validate error:', err);
        btnSubmitPractical.disabled = false;
        btnSubmitPractical.textContent = 'Validate Evidence Analysis';
      }
    });
  }

  function displayPracticalEvaluation(data) {
    sound.success();
    const banner = document.getElementById('practical-feedback-banner');
    const btnSubmit = document.getElementById('btn-submit-practical');
    const btnNext = document.getElementById('btn-next-to-simulator');

    if (btnSubmit) btnSubmit.style.display = 'none';
    if (btnNext) btnNext.style.display = 'inline-flex';

    (data.practicalResults || []).forEach((res) => {
      const card = document.getElementById(`pq-card-${res.id}`);
      const explainBox = document.getElementById(`pq-explain-${res.id}`);
      if (!card) return;

      const labels = card.querySelectorAll('.exercise-option-label');
      labels.forEach((label) => {
        const idx = Number(label.getAttribute('data-choice-idx'));
        if (idx === Number(res.correctChoice)) {
          label.classList.add('is-correct');
        } else if (idx === Number(res.submitted) && !res.isCorrect) {
          label.classList.add('is-incorrect');
        }
      });

      if (explainBox && res.explanation) {
        explainBox.style.display = 'block';
        explainBox.innerHTML = `<strong>${res.isCorrect ? '✓ VALIDATED' : '✗ MISSED'}:</strong> ${res.explanation}`;
      }
    });

    if (banner) {
      banner.style.display = 'block';
      banner.className = 'exercise-feedback-banner pass-banner';
      banner.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <div>
            <strong style="color: var(--neon-cyan); font-size: 0.95rem;">EVIDENCE ANALYSIS COMPLETE</strong>
            <p style="font-size: 0.8rem; color: #cbd5e1; margin-top: 2px;">
              You have unlocked the live sandbox mission briefing. Review your objectives and tools before starting.
            </p>
          </div>
          <span style="font-family: var(--font-mono); font-size: 1.1rem; color: var(--neon-cyan);">✓ AUTHORIZED</span>
        </div>
      `;
    }
  }

  const btnBackExercises = document.getElementById('btn-back-to-exercises');
  if (btnBackExercises) {
    btnBackExercises.addEventListener('click', () => {
      goToRunnerStep(2);
    });
  }

  const btnNextSimulator = document.getElementById('btn-next-to-simulator');
  if (btnNextSimulator) {
    btnNextSimulator.addEventListener('click', () => {
      goToRunnerStep(4);
    });
  }

  // --- STEP 4: SIMULATOR (BRIEFING & LIVE LAB) ---
  let chosenDifficulty = 'medium';

  function renderStep4Briefing(chapter) {
    const sim = chapter.simulator || {};
    const briefingScreen = document.getElementById('sim-briefing-screen');
    const liveView = document.getElementById('live-simulator-active-view');
    const countdownOverlay = document.getElementById('sim-countdown-overlay');

    if (briefingScreen) briefingScreen.style.display = 'block';
    if (liveView) liveView.style.display = 'none';
    if (countdownOverlay) countdownOverlay.style.display = 'none';

    const threatTag = document.getElementById('sim-threat-tag');
    const titleEl = document.getElementById('sim-mission-title');
    const storyEl = document.getElementById('sim-story-text');
    const objList = document.getElementById('sim-objectives-list');
    const parSeconds = document.getElementById('briefing-par-seconds');

    if (threatTag) threatTag.textContent = `THREAT: ${(sim.scenarioId || 'MALWARE').toUpperCase().replace('-', ' ')}`;
    if (titleEl) titleEl.textContent = `Mission: ${sim.title || chapter.title}`;
    if (storyEl) storyEl.textContent = sim.story || 'A security breach has been reported on the subnet. Neutralize the threat and preserve critical data.';
    if (parSeconds) parSeconds.textContent = `${chapter.parTimeSeconds || 180}s`;

    if (objList) {
      const objs = sim.objectives || [
        'Identify and terminate the malicious executable process',
        'Block outbound command-and-control beacon IP on perimeter firewall',
        'Quarantine persistent dropper payload file from storage'
      ];
      objList.innerHTML = objs.map((o) => `<li>${o}</li>`).join('');
    }

    // Difficulty buttons
    document.querySelectorAll('.btn-diff-choice').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.click();
        document.querySelectorAll('.btn-diff-choice').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        chosenDifficulty = btn.getAttribute('data-diff') || 'medium';
      });
    });
  }

  const btnBackPracticalSim = document.getElementById('btn-back-to-practical-from-sim');
  if (btnBackPracticalSim) {
    btnBackPracticalSim.addEventListener('click', () => {
      goToRunnerStep(3);
    });
  }

  // START SIMULATION WITH 3-2-1 COUNTDOWN
  const btnStartSimCountdown = document.getElementById('btn-start-countdown-sim');
  if (btnStartSimCountdown) {
    btnStartSimCountdown.addEventListener('click', () => {
      sound.alert();
      const briefing = document.getElementById('sim-briefing-screen');
      const countdownOverlay = document.getElementById('sim-countdown-overlay');
      const countNum = document.getElementById('countdown-number');

      if (briefing) briefing.style.display = 'none';
      if (countdownOverlay) countdownOverlay.style.display = 'flex';

      let count = 3;
      if (countNum) countNum.textContent = '3';

      const timer = setInterval(() => {
        count--;
        if (count > 0) {
          if (countNum) countNum.textContent = String(count);
          sound.click();
        } else {
          clearInterval(timer);
          if (countdownOverlay) countdownOverlay.style.display = 'none';
          sound.success();
          startLiveSandboxSimulator(currentActiveChapter, chosenDifficulty);
        }
      }, 900);
    });
  }

  // D. THE LIVE INTERACTIVE SIMULATOR CONTROLLER
  function startLiveSandboxSimulator(chapter, difficulty) {
    const liveView = document.getElementById('live-simulator-active-view');
    if (liveView) liveView.style.display = 'flex';

    const sim = chapter.simulator || {};
    const parTime = chapter.parTimeSeconds || 180;
    const diffMultiplier = difficulty === 'hard' ? 1.2 : difficulty === 'easy' ? 0.8 : 1.0;
    const missionName = document.getElementById('live-mission-name');
    const parPill = document.getElementById('live-par-pill');

    if (missionName) missionName.textContent = (sim.title || chapter.title).toUpperCase();
    if (parPill) {
      const mins = Math.floor(parTime / 60);
      const secs = parTime % 60;
      parPill.textContent = `/ ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} PAR (${difficulty.toUpperCase()})`;
    }

    // Initialize session state
    liveSimSession = {
      scenarioId: sim.scenarioId || 'trojan-download',
      chapterId: chapter.id,
      difficulty,
      parTime,
      startTime: Date.now(),
      elapsedSeconds: 0,
      mistakes: 0,
      hintsUsed: 0,
      actions: [],
      threatPercent: 0,
      won: false,
      hosts: [
        { id: 'gw', name: 'GW-FIREWALL', ip: '10.8.0.1', state: 'healthy' },
        { id: 'dc', name: 'DC-DIR', ip: '10.8.0.10', state: 'healthy' },
        { id: 'files', name: 'FILE-SRV', ip: '10.8.0.20', state: 'healthy' },
        { id: 'backup', name: 'BACKUP-IMMUTABLE', ip: '10.8.0.30', state: 'healthy' },
        { id: 'ws-a', name: 'WS-A (OPERATOR)', ip: '10.8.0.41', state: 'infected' },
        { id: 'ws-b', name: 'WS-B (FINANCE)', ip: '10.8.0.42', state: 'healthy' }
      ],
      processes: [
        { pid: 104, name: 'System', cpu: '0.1%', user: 'NT AUTHORITY\\SYSTEM', malicious: false, alive: true },
        { pid: 488, name: 'svchost.exe', cpu: '0.4%', user: 'SYSTEM', malicious: false, alive: true },
        { pid: 1240, name: 'explorer.exe', cpu: '1.2%', user: 'operator', malicious: false, alive: true },
        { pid: 2190, name: 'chrome.exe', cpu: '3.1%', user: 'operator', malicious: false, alive: true },
        {
          pid: 4218,
          name: sim.scenarioId === 'ransomware-outbreak' ? 'filelock.sim' : sim.scenarioId === 'phishing-attack' ? 'sso_auth_agent.exe' : 'pdfconvert_svc.sim',
          cpu: '18.4%',
          user: 'operator',
          malicious: true,
          alive: true
        }
      ],
      connections: [
        { proto: 'TCP', local: '10.8.0.41:49812', remote: '10.8.0.1:53', state: 'ESTABLISHED', malicious: false },
        { proto: 'TCP', local: '10.8.0.41:51230', remote: '142.250.190.46:443', state: 'ESTABLISHED', malicious: false },
        {
          proto: 'TCP',
          local: '10.8.0.41:52889',
          remote: sim.scenarioId === 'phishing-attack' ? '198.51.100.99:443' : '198.51.100.84:4444',
          state: 'ESTABLISHED',
          malicious: true,
          ip: sim.scenarioId === 'phishing-attack' ? '198.51.100.99' : '198.51.100.84'
        }
      ],
      files: [
        { path: 'C:\\Windows\\System32\\ntdll.dll', quarantined: false, malicious: false },
        { path: 'C:\\Users\\Operator\\Documents\\budget.xlsx', quarantined: false, malicious: false },
        { path: 'C:\\Users\\AppData\\Roaming\\Startup\\pdfsync.bat', quarantined: false, malicious: true }
      ],
      firewallBlocked: [],
      inbox: [
        { id: 'msg-1', from: 'it-admin@corp.net', subject: 'Server maintenance 02:00 UTC', malicious: false, quarantined: false },
        { id: 'msg-2', from: 'security@paypa1-verification.com', subject: 'URGENT: Verify SSO Credentials Immediately', malicious: true, quarantined: false },
        { id: 'msg-3', from: 'payroll@corp.net', subject: 'Timesheet reminders', malicious: false, quarantined: false }
      ],
      authLogs: [
        { time: '14:20:11', user: 'jdoe', ip: '10.8.0.41', action: 'LOGIN_SUCCESS' },
        { time: '14:28:44', user: 'jdoe', ip: '198.51.100.99', action: 'ANOMALOUS_EXTERNAL_AUTH' },
        { time: '14:32:00', user: 'finance_admin', ip: '10.8.0.42', action: 'LOGIN_SUCCESS' }
      ],
      evidenceNotes: []
    };

    renderLiveHUD();
    renderLiveProcesses();
    renderLiveNetstat();
    renderLiveNetworkNodes();

    // Start Clock
    clearInterval(chapterSimTimerInterval);
    chapterSimTimerInterval = setInterval(() => {
      if (!liveSimSession) return;
      liveSimSession.elapsedSeconds++;
      updateLiveTimerClock();
    }, 1000);

    // Start Attack Spread Loop
    clearInterval(attackIntervalTimer);
    attackIntervalTimer = setInterval(() => {
      if (!liveSimSession || liveSimSession.won) return;
      tickAttackProgress();
    }, 1200);

    // Clear terminal screen
    const termScreen = document.getElementById('terminal-screen-output');
    if (termScreen) {
      termScreen.innerHTML = `
        <div class="term-line term-banner">[SANDBOX INITIALIZED] All execution is sandboxed in memory.</div>
        <div class="term-line term-dim">Type 'help' for a list of valid commands or 'hosts' to view network.</div>
      `;
    }
    pushAlert('SYSTEM BREACH ALERT: Anomalous egress stream detected originating from WS-A.');
  }

  function updateLiveTimerClock() {
    const clock = document.getElementById('live-timer-clock');
    if (!clock || !liveSimSession) return;
    const s = liveSimSession.elapsedSeconds;
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    clock.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function tickAttackProgress() {
    if (!liveSimSession) return;
    const session = liveSimSession;
    const rogueActive = session.processes.some((p) => p.malicious && p.alive);
    const c2Open = session.connections.some((c) => c.malicious && !session.firewallBlocked.includes(c.ip));

    if (rogueActive || c2Open) {
      session.threatPercent += (session.difficulty === 'hard' ? 3 : session.difficulty === 'easy' ? 1 : 2);
      session.threatPercent = Math.min(100, session.threatPercent);

      const fill = document.getElementById('live-threat-fill');
      const text = document.getElementById('live-threat-percent');
      if (fill) fill.style.width = `${session.threatPercent}%`;
      if (text) text.textContent = `${session.threatPercent}%`;

      if (session.threatPercent === 50) {
        pushAlert('WARNING: Lateral probe initiated toward FILE-SRV (10.8.0.20)!');
      } else if (session.threatPercent >= 100) {
        pushAlert('CRITICAL FAILURE: Attack exfiltration reached 100%. Data compromised.');
        finishSimulation(false);
      }
    }
  }

  function pushAlert(msg) {
    const feed = document.getElementById('live-alerts-feed');
    const badge = document.getElementById('alerts-unread-count');
    if (!feed) return;

    const time = new Date().toLocaleTimeString();
    const item = document.createElement('div');
    item.style.cssText = 'padding: 6px 10px; border-bottom: 1px solid rgba(255,255,255,0.06); font-family: var(--font-mono); font-size: 0.72rem; color: #f87171;';
    item.innerHTML = `<span style="color: var(--color-text-dim);">[${time}]</span> ${msg}`;
    feed.prepend(item);

    if (badge) {
      const count = (parseInt(badge.textContent, 10) || 0) + 1;
      badge.textContent = String(count);
    }
  }

  function addEvidenceNote(label, detail) {
    if (!liveSimSession) return;
    liveSimSession.evidenceNotes.push({ label, detail, time: new Date().toLocaleTimeString() });
    const list = document.getElementById('live-evidence-list');
    if (!list) return;

    list.innerHTML = liveSimSession.evidenceNotes.map((note) => `
      <div style="background: rgba(0,240,255,0.06); border: 1px solid rgba(0,240,255,0.25); border-radius: 6px; padding: 8px 10px; margin-bottom: 6px;">
        <strong style="color: var(--neon-cyan); font-size: 0.76rem;">✓ ${note.label}</strong>
        <p style="font-size: 0.7rem; color: #cbd5e1; margin-top: 2px;">${note.detail} <span style="color: var(--color-text-dim);">(${note.time})</span></p>
      </div>
    `).join('');
  }

  function renderLiveHUD() {
    const hintsCount = document.getElementById('hints-used-count');
    if (hintsCount && liveSimSession) hintsCount.textContent = String(liveSimSession.hintsUsed);
  }

  function renderLiveNetworkNodes() {
    const container = document.getElementById('sim-network-nodes-container');
    if (!container || !liveSimSession) return;

    container.innerHTML = liveSimSession.hosts.map((h) => `
      <div class="network-host-node ${h.state}">
        <div>
          <div class="node-name-text">${h.name}</div>
          <div class="node-ip-text">${h.ip}</div>
        </div>
        <span class="level-status-pill" style="font-size: 0.65rem;">${h.state.toUpperCase()}</span>
      </div>
    `).join('');
  }

  function renderLiveProcesses() {
    const tbody = document.getElementById('live-process-tbody');
    if (!tbody || !liveSimSession) return;

    tbody.innerHTML = liveSimSession.processes.filter((p) => p.alive).map((p) => `
      <tr class="${p.malicious ? 'malicious-row' : ''}">
        <td>${p.pid}</td>
        <td><strong>${p.name}</strong></td>
        <td>${p.cpu}</td>
        <td>
          <button type="button" class="term-submit-btn" style="padding: 2px 6px; font-size: 0.65rem;" onclick="window.runTerminalSimCmd('kill ${p.pid}')">KILL</button>
        </td>
      </tr>
    `).join('');
  }

  function renderLiveNetstat() {
    const tbody = document.getElementById('live-netstat-tbody');
    if (!tbody || !liveSimSession) return;

    tbody.innerHTML = liveSimSession.connections.map((c) => {
      const isBlocked = c.ip && liveSimSession.firewallBlocked.includes(c.ip);
      return `
        <tr class="${c.malicious && !isBlocked ? 'malicious-row' : ''}">
          <td>${c.proto}</td>
          <td>${c.local}</td>
          <td>${c.remote} ${isBlocked ? '<span style="color: var(--neon-green)">[BLOCKED]</span>' : ''}</td>
          <td>${isBlocked ? 'CLOSED' : c.state}</td>
        </tr>
      `;
    }).join('');
  }

  // Terminal Form Input & Whitelist Command Runner
  const termForm = document.getElementById('terminal-input-form');
  const termInput = document.getElementById('term-input-field');
  const termScreen = document.getElementById('terminal-screen-output');

  if (termForm && termInput) {
    termForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = termInput.value.trim();
      termInput.value = '';
      if (!raw) return;
      executeTerminalCommand(raw);
    });
  }

  window.runTerminalSimCmd = function(cmd) {
    executeTerminalCommand(cmd);
  };

  const btnClearTerm = document.getElementById('btn-clear-term');
  if (btnClearTerm && termScreen) {
    btnClearTerm.addEventListener('click', () => {
      termScreen.innerHTML = '<div class="term-line term-dim">Terminal cleared.</div>';
    });
  }

  function writeTermLine(text, cssClass = '') {
    if (!termScreen) return;
    const div = document.createElement('div');
    div.className = `term-line ${cssClass}`;
    div.textContent = text;
    termScreen.appendChild(div);
    termScreen.scrollTop = termScreen.scrollHeight;
  }

  function executeTerminalCommand(raw) {
    if (!liveSimSession) return;
    sound.click();
    writeTermLine(`operator@cybersim:~$ ${raw}`, 'term-cmd');

    const parts = raw.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg1 = parts[1] || '';
    const arg2 = parts[2] || '';

    liveSimSession.actions.push({ t: liveSimSession.elapsedSeconds, action: cmd, target: arg1, valid: true });

    switch (cmd) {
      case 'help':
        writeTermLine('WHITELISTED SIMULATOR COMMANDS:', 'term-banner');
        writeTermLine('  hosts                  - View network nodes and subnet status');
        writeTermLine('  ps                     - Inspect active process list');
        writeTermLine('  netstat                - Inspect active network sockets');
        writeTermLine('  kill <pid>             - Terminate malicious process by PID');
        writeTermLine('  block <ip>             - Block remote malicious C2 IP on firewall');
        writeTermLine('  isolate <host>         - Isolate compromised machine from subnet');
        writeTermLine('  quarantine <file>      - Quarantine persistence dropper file');
        writeTermLine('  files                  - List local filesystem droppers');
        writeTermLine('  inbox                  - List email queue');
        writeTermLine('  inspect <id>           - Read email message body');
        writeTermLine('  headers <id>           - Inspect SPF/DKIM headers');
        writeTermLine('  report <id>            - Report and purge phishing email');
        writeTermLine('  auth-logs              - View directory authentication logs');
        writeTermLine('  reset-password <user>  - Expire password and revoke sessions');
        writeTermLine('  hint                   - Tactical hint (-15 pts efficiency penalty)');
        break;

      case 'hosts':
        writeTermLine('NAME       IP              STATE', 'term-dim');
        liveSimSession.hosts.forEach((h) => {
          writeTermLine(`${h.name.padEnd(10)} ${h.ip.padEnd(15)} [${h.state.toUpperCase()}]`);
        });
        break;

      case 'ps':
        writeTermLine('PID    USER          CPU%   COMMAND', 'term-dim');
        liveSimSession.processes.filter((p) => p.alive).forEach((p) => {
          const warn = p.malicious ? '  << ANOMALOUS' : '';
          writeTermLine(`${String(p.pid).padEnd(6)} ${p.user.padEnd(13)} ${p.cpu.padEnd(6)} ${p.name}${warn}`, p.malicious ? 'term-error' : '');
        });
        break;

      case 'netstat':
        writeTermLine('PROTO  LOCAL ADDRESS    FOREIGN ADDRESS      STATE', 'term-dim');
        liveSimSession.connections.forEach((c) => {
          const isBlocked = c.ip && liveSimSession.firewallBlocked.includes(c.ip);
          writeTermLine(`${c.proto.padEnd(6)} ${c.local.padEnd(16)} ${(c.remote + (isBlocked ? ' (BLOCKED)' : '')).padEnd(20)} ${isBlocked ? 'CLOSED' : c.state}`);
        });
        break;

      case 'kill': {
        const pid = parseInt(arg1, 10);
        if (!pid) {
          writeTermLine('Usage: kill <pid>', 'term-error');
          return;
        }
        const proc = liveSimSession.processes.find((p) => p.pid === pid);
        if (!proc || !proc.alive) {
          writeTermLine(`No active process with PID ${pid}.`, 'term-error');
          return;
        }
        proc.alive = false;
        renderLiveProcesses();
        if (proc.malicious) {
          sound.success();
          writeTermLine(`[SUCCESS] Malicious process ${proc.name} (PID ${pid}) terminated.`, 'term-success');
          addEvidenceNote('Process Terminated', `${proc.name} (PID ${pid})`);
          checkSimulatorWinCondition();
        } else {
          liveSimSession.mistakes++;
          writeTermLine(`[MISTAKE] Terminated benign service ${proc.name}! (-25 pts penalty)`, 'term-error');
        }
        break;
      }

      case 'block': {
        const ip = arg1;
        if (!ip) {
          writeTermLine('Usage: block <ip>', 'term-error');
          return;
        }
        if (liveSimSession.firewallBlocked.includes(ip)) {
          writeTermLine(`IP ${ip} is already blocked on firewall.`, 'term-dim');
          return;
        }
        liveSimSession.firewallBlocked.push(ip);
        renderLiveNetstat();
        const wasMalicious = liveSimSession.connections.some((c) => c.ip === ip && c.malicious);
        if (wasMalicious) {
          sound.success();
          writeTermLine(`[FIREWALL ACL] Attacker C2 IP ${ip} successfully blocked!`, 'term-success');
          addEvidenceNote('Firewall Block', `Egress to ${ip} blocked`);
          checkSimulatorWinCondition();
        } else {
          writeTermLine(`[FIREWALL ACL] Added rule to drop ${ip}.`, 'term-dim');
        }
        break;
      }

      case 'isolate': {
        const hostToken = arg1.toLowerCase();
        if (!hostToken) {
          writeTermLine('Usage: isolate <host> (e.g. isolate ws-a)', 'term-error');
          return;
        }
        const host = liveSimSession.hosts.find((h) => h.id.toLowerCase() === hostToken || h.name.toLowerCase().includes(hostToken));
        if (!host) {
          writeTermLine(`No host matching "${arg1}".`, 'term-error');
          return;
        }
        host.state = 'isolated';
        renderLiveNetworkNodes();
        sound.click();
        writeTermLine(`[SUBNET] Host ${host.name} (${host.ip}) isolated from internal bus.`, 'term-success');
        addEvidenceNote('Host Isolated', `${host.name} quarantined from subnet`);
        checkSimulatorWinCondition();
        break;
      }

      case 'files':
        writeTermLine('FILE PATH                                           STATUS', 'term-dim');
        liveSimSession.files.forEach((f) => {
          writeTermLine(`${f.path.padEnd(50)} ${f.quarantined ? '[QUARANTINED]' : '[ACTIVE]'}`);
        });
        break;

      case 'quarantine': {
        const pathArg = arg1.toLowerCase();
        if (!pathArg) {
          writeTermLine('Usage: quarantine <file>', 'term-error');
          return;
        }
        const file = liveSimSession.files.find((f) => f.path.toLowerCase().includes(pathArg));
        if (!file) {
          writeTermLine(`No lab file matching path "${arg1}".`, 'term-error');
          return;
        }
        file.quarantined = true;
        if (file.malicious) {
          sound.success();
          writeTermLine(`[SUCCESS] Dropper payload ${file.path} quarantined.`, 'term-success');
          addEvidenceNote('File Quarantined', file.path);
          checkSimulatorWinCondition();
        } else {
          liveSimSession.mistakes++;
          writeTermLine(`[MISTAKE] Quarantined clean system file ${file.path}! (-25 pts)`, 'term-error');
        }
        break;
      }

      case 'inbox':
        writeTermLine('ID     FROM                             SUBJECT', 'term-dim');
        liveSimSession.inbox.forEach((m) => {
          writeTermLine(`${m.id.padEnd(6)} ${m.from.padEnd(32)} ${m.subject.slice(0, 36)} ${m.quarantined ? '(REPORTED)' : ''}`);
        });
        break;

      case 'inspect': {
        const id = arg1.toLowerCase();
        const msg = liveSimSession.inbox.find((m) => m.id.toLowerCase() === id);
        if (!msg) {
          writeTermLine(`No message with ID "${arg1}".`, 'term-error');
          return;
        }
        writeTermLine(`--- EMAIL ${msg.id} ---`, 'term-banner');
        writeTermLine(`FROM:    ${msg.from}`);
        writeTermLine(`SUBJECT: ${msg.subject}`);
        writeTermLine(`Use "headers ${msg.id}" to inspect authentication headers.`);
        break;
      }

      case 'headers': {
        const id = arg1.toLowerCase();
        const msg = liveSimSession.inbox.find((m) => m.id.toLowerCase() === id);
        if (!msg) {
          writeTermLine(`No message with ID "${arg1}".`, 'term-error');
          return;
        }
        writeTermLine(`--- HEADERS FOR ${msg.id} ---`, 'term-banner');
        if (msg.malicious) {
          writeTermLine('Return-Path: <bounce@smtp-harvest-spammer.ru>', 'term-error');
          writeTermLine('Authentication-Results: spf=fail (IP 198.51.100.99 not in SPF record)', 'term-error');
          writeTermLine('DKIM-Signature: FAIL (Invalid signature)', 'term-error');
          addEvidenceNote('Phishing Header Found', `SPF: FAIL for ${msg.from}`);
        } else {
          writeTermLine('Authentication-Results: spf=pass; dkim=pass (Valid sender)');
        }
        break;
      }

      case 'report': {
        const id = arg1.toLowerCase();
        const msg = liveSimSession.inbox.find((m) => m.id.toLowerCase() === id);
        if (!msg) {
          writeTermLine(`No message with ID "${arg1}".`, 'term-error');
          return;
        }
        msg.quarantined = true;
        if (msg.malicious) {
          sound.success();
          writeTermLine(`[MAIL GATEWAY] Phishing lure ${msg.id} reported and purged across organization!`, 'term-success');
          addEvidenceNote('Lure Purged', `Reported phishing from ${msg.from}`);
          checkSimulatorWinCondition();
        } else {
          liveSimSession.mistakes++;
          writeTermLine(`[MISTAKE] Reported legitimate business correspondence ${msg.id}!`, 'term-error');
        }
        break;
      }

      case 'auth-logs':
        writeTermLine('TIME     USER           IP               EVENT', 'term-dim');
        liveSimSession.authLogs.forEach((l) => {
          writeTermLine(`${l.time.padEnd(8)} ${l.user.padEnd(14)} ${l.ip.padEnd(16)} ${l.action}`);
        });
        break;

      case 'reset-password': {
        const user = arg1.toLowerCase();
        if (!user) {
          writeTermLine('Usage: reset-password <user>', 'term-error');
          return;
        }
        if (user === 'jdoe' || user.includes('doe')) {
          sound.success();
          writeTermLine(`[IDENTITY] Credentials rotated and active session revoked for "${user}".`, 'term-success');
          addEvidenceNote('Credential Reset', `Session revoked for ${user}`);
          checkSimulatorWinCondition();
        } else {
          writeTermLine(`No anomalous activity recorded for "${user}".`, 'term-dim');
        }
        break;
      }

      case 'hint':
        liveSimSession.hintsUsed++;
        renderLiveHUD();
        writeTermLine('[TACTICAL HINT (-15 PTS)]', 'term-banner');
        if (liveSimSession.scenarioId === 'trojan-download') {
          writeTermLine('1. Run "ps" and locate the high-CPU PDF service. Terminate it with "kill <pid>".');
          writeTermLine('2. Run "netstat" and block the external IP 198.51.100.84 with "block <ip>".');
          writeTermLine('3. Quarantine the startup file with "quarantine pdfsync.bat".');
        } else if (liveSimSession.scenarioId === 'phishing-attack') {
          writeTermLine('1. Run "inbox" and check headers with "headers msg-2".');
          writeTermLine('2. Run "report msg-2" to purge the email.');
          writeTermLine('3. Run "auth-logs" and reset password with "reset-password jdoe".');
          writeTermLine('4. Run "block 198.51.100.99".');
        } else {
          writeTermLine('1. Isolate the infected workstation with "isolate ws-a".');
          writeTermLine('2. Terminate the encryptor process with "kill <pid>".');
          writeTermLine('3. Block attacker address with "block <ip>".');
        }
        break;

      default:
        writeTermLine(`Command not recognized: "${cmd}". Type "help" for valid defender tools.`, 'term-error');
        break;
    }
  }

  function checkSimulatorWinCondition() {
    if (!liveSimSession) return;
    const session = liveSimSession;

    let objectivesMet = false;
    if (session.scenarioId === 'trojan-download') {
      const procKilled = !session.processes.some((p) => p.malicious && p.alive);
      const ipBlocked = session.firewallBlocked.includes('198.51.100.84');
      const fileQuarantined = session.files.filter((f) => f.malicious).every((f) => f.quarantined);
      objectivesMet = procKilled && ipBlocked && fileQuarantined;
    } else if (session.scenarioId === 'phishing-attack') {
      const lureQuarantined = session.inbox.some((m) => m.malicious && m.quarantined);
      const ipBlocked = session.firewallBlocked.includes('198.51.100.99');
      const pwdReset = session.evidenceNotes.some((n) => n.label === 'Credential Reset');
      objectivesMet = lureQuarantined && ipBlocked && pwdReset;
    } else {
      // Ransomware
      const procKilled = !session.processes.some((p) => p.malicious && p.alive);
      const hostIsolated = session.hosts.filter((h) => h.state === 'infected').length === 0;
      objectivesMet = procKilled || hostIsolated;
    }

    if (objectivesMet && !session.won) {
      session.won = true;
      sound.success();
      writeTermLine('========================================================', 'term-success');
      writeTermLine('[MISSION ACCOMPLISHED] All containment objectives fulfilled!', 'term-success');
      writeTermLine('Click "FINISH & SUBMIT CONTAINMENT" to view your certified score.', 'term-banner');
      writeTermLine('========================================================', 'term-success');
    }
  }

  // Request Hint button
  const btnRequestHint = document.getElementById('btn-sim-request-hint');
  if (btnRequestHint) {
    btnRequestHint.addEventListener('click', () => {
      executeTerminalCommand('hint');
    });
  }

  // Finish Simulation button
  const btnFinishSim = document.getElementById('btn-finish-simulation');
  if (btnFinishSim) {
    btnFinishSim.addEventListener('click', () => {
      if (!liveSimSession) return;
      finishSimulation(liveSimSession.won);
    });
  }

  async function finishSimulation(scenarioWon) {
    if (!liveSimSession) return;
    const session = liveSimSession;
    cleanupLiveSim();

    const chapter = currentActiveChapter;
    if (!chapter) return;

    const payload = {
      courseSlug: (currentActiveCourse && currentActiveCourse.slug) || 'malware-fundamentals',
      difficulty: session.difficulty,
      timeSeconds: Math.max(5, session.elapsedSeconds),
      actions: session.actions,
      mistakes: session.mistakes,
      hintsUsed: session.hintsUsed,
      exerciseAccuracy: (exerciseEvaluationResult && exerciseEvaluationResult.combinedAccuracy) || 100,
      practicalAccuracy: 100,
      scenarioWon: Boolean(scenarioWon)
    };

    try {
      const res = await fetch(`/api/chapters/${chapter.id}/simulation/complete`, {
        method: 'POST',
        headers: getTrainingAuthHeaders(),
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || 'Failed to submit simulation score.');
        return;
      }

      renderDebriefScreen(data.result);
    } catch (err) {
      console.error('[SIMULATION] Complete error:', err);
    }
  }

  function cleanupLiveSim() {
    clearInterval(chapterSimTimerInterval);
    clearInterval(attackIntervalTimer);
  }

  // E. DEBRIEF SCREEN RENDERER
  function renderDebriefScreen(result) {
    sound.success();
    for (let i = 1; i <= 4; i++) {
      const panel = document.getElementById(`step-content-${i}`);
      if (panel) panel.style.display = 'none';
    }

    const debriefPanel = document.getElementById('step-content-debrief');
    if (debriefPanel) debriefPanel.style.display = 'block';

    const scoreEl = document.getElementById('debrief-final-score');
    const chapTitle = document.getElementById('debrief-chapter-title');
    const timeEl = document.getElementById('debrief-time-elapsed');
    const parComp = document.getElementById('debrief-par-comparison');
    const accEl = document.getElementById('debrief-accuracy');
    const rankEl = document.getElementById('debrief-rank');
    const pctEl = document.getElementById('debrief-percentile');
    const mistEl = document.getElementById('debrief-mistakes-hints');
    const topicBars = document.getElementById('debrief-topic-bars');
    const badgesBanner = document.getElementById('debrief-badges-banner');
    const badgeNameEl = document.getElementById('debrief-badge-name');
    const missedCard = document.getElementById('debrief-review-card');
    const missedList = document.getElementById('debrief-missed-list');

    if (scoreEl) scoreEl.textContent = String(result.finalScore || 0);
    if (chapTitle) chapTitle.textContent = `${result.chapterTitle || 'Chapter'} - Mission Debrief`;
    if (timeEl) timeEl.textContent = `${result.timeSeconds}s`;

    if (parComp) {
      const diff = (result.parTimeSeconds || 180) - result.timeSeconds;
      parComp.textContent = diff >= 0 ? `${diff}s under par time` : `${Math.abs(diff)}s over par time`;
    }

    if (accEl) accEl.textContent = `${result.accuracy}%`;
    const chRank = (result.ranking && result.ranking.chapterRank) || result.chapterRank || 1;
    const chTotal = (result.ranking && result.ranking.totalLearners) || result.totalLearners || 12;
    if (rankEl) rankEl.textContent = `#${chRank} OF ${chTotal}`;
    if (pctEl) pctEl.textContent = (result.ranking && result.ranking.percentile ? `Top ${100 - result.ranking.percentile + 5}% of defenders` : 'Top 8% of defenders');
    if (mistEl) mistEl.textContent = `${result.mistakes} mistakes / ${result.hintsUsed} hints`;

    // Topic bars
    if (topicBars) {
      const topics = result.topicScores || { detection: 90, containment: 100, eradication: 100, recovery: 90, knowledge: 95 };
      topicBars.innerHTML = Object.entries(topics).map(([key, val]) => `
        <div class="rubric-bar-item">
          <span class="rubric-bar-label">${key.toUpperCase()}</span>
          <div class="rubric-bar-track">
            <div class="rubric-bar-fill" style="width: ${val}%;"></div>
          </div>
          <span class="rubric-bar-val">${val}%</span>
        </div>
      `).join('');
    }

    // Newly earned badges
    if (badgesBanner && badgeNameEl) {
      if (result.newlyEarnedBadges && result.newlyEarnedBadges.length > 0) {
        badgesBanner.style.display = 'flex';
        badgeNameEl.textContent = `Accreditation Earned: ${result.newlyEarnedBadges.join(', ')}`;
      } else {
        badgesBanner.style.display = 'none';
      }
    }

    // Missed questions review
    if (missedCard && missedList) {
      if (result.accuracy < 100 && exerciseEvaluationResult) {
        missedCard.style.display = 'block';
        const missed = (exerciseEvaluationResult.exerciseResults || []).filter((r) => !r.isCorrect);
        missedList.innerHTML = missed.map((m) => `
          <div style="background: rgba(255,49,88,0.06); border: 1px solid rgba(255,49,88,0.25); border-radius: 6px; padding: 10px; margin-bottom: 8px;">
            <strong style="color: var(--neon-red); font-size: 0.78rem;">Question #${m.id.replace('ch1-ex', '')}: Review Key Concept</strong>
            <p style="font-size: 0.74rem; color: #cbd5e1; margin-top: 2px;">${m.explanation}</p>
          </div>
        `).join('');
      } else {
        missedCard.style.display = 'none';
      }
    }

    // Navigation buttons
    const btnReplay = document.getElementById('btn-replay-chapter');
    const btnBackCourse = document.getElementById('btn-debrief-back-course');
    const btnNextChap = document.getElementById('btn-debrief-next-chapter');

    if (btnReplay) {
      btnReplay.onclick = () => {
        goToRunnerStep(1);
      };
    }

    if (btnBackCourse) {
      btnBackCourse.onclick = () => {
        const runner = document.getElementById('chapter-runner-container');
        const detail = document.getElementById('course-detail-container');
        if (runner) runner.style.display = 'none';
        if (detail) detail.style.display = 'block';
        if (currentActiveCourse) openCourse(currentActiveCourse.slug);
      };
    }

    if (btnNextChap) {
      if (result.nextChapter) {
        btnNextChap.style.display = 'inline-flex';
        btnNextChap.onclick = () => {
          openChapterRunner((currentActiveCourse && currentActiveCourse.slug) || 'malware-fundamentals', result.nextChapter);
        };
      } else {
        btnNextChap.style.display = 'none';
      }
    }
  }

  // F. LEADERBOARD CONTROLLER
  async function loadLeaderboard() {
    const tbody = document.getElementById('leaderboard-table-body');
    const countEl = document.getElementById('leaderboard-total-count');
    if (!tbody) return;

    const courseSel = document.getElementById('leaderboard-course-select');
    const diffSel = document.getElementById('leaderboard-diff-select');
    const periodSel = document.getElementById('leaderboard-period-select');

    const course = (courseSel && courseSel.value) || 'malware-fundamentals';
    const diff = (diffSel && diffSel.value) || 'all';
    const period = (periodSel && periodSel.value) || 'all';

    try {
      const res = await fetch(`/api/leaderboard?course=${course}&difficulty=${diff}&period=${period}`, {
        headers: getTrainingAuthHeaders()
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: var(--color-text-dim);">Unable to fetch rankings from anti-cheat daemon.</td></tr>';
        return;
      }

      const list = data.rankings || [];
      if (countEl) countEl.textContent = `Top ${list.length} Verified Operators`;

      tbody.innerHTML = list.map((item) => {
        const isCurrent = activeUser && activeUser.username && item.username.toLowerCase() === activeUser.username.toLowerCase();
        const dateStr = item.date ? new Date(item.date).toLocaleDateString() : 'Today';
        return `
          <tr style="${isCurrent ? 'background: rgba(0,240,255,0.12); font-weight: 700;' : ''}">
            <td><strong style="color: ${item.rank <= 3 ? 'var(--neon-green)' : 'var(--neon-cyan)'}">#${item.rank}</strong></td>
            <td>${item.username} ${isCurrent ? '<span style="color: var(--neon-cyan); font-size: 0.7rem;">(YOU)</span>' : ''}</td>
            <td>${item.courseId}</td>
            <td>${item.chapterId}</td>
            <td><span class="course-level-badge level-${item.difficulty || 'medium'}">${(item.difficulty || 'medium').toUpperCase()}</span></td>
            <td><strong style="color: var(--neon-green)">${item.score}</strong></td>
            <td>${item.accuracy}%</td>
            <td>${item.timeSeconds}s</td>
            <td style="color: var(--color-text-dim);">${dateStr}</td>
          </tr>
        `;
      }).join('');

      loadUserRank();
    } catch (err) {
      console.error('[LEADERBOARD] Fetch error:', err);
    }
  }

  async function loadUserRank() {
    const rankHeading = document.getElementById('user-leaderboard-rank-text');
    const pctHeading = document.getElementById('user-leaderboard-percentile-text');
    const accEl = document.getElementById('user-standing-accuracy');
    const xpEl = document.getElementById('user-standing-xp');

    try {
      const res = await fetch('/api/leaderboard/me/rank?courseId=malware-fundamentals', {
        headers: getTrainingAuthHeaders()
      });
      const data = await res.json();
      if (!res.ok || !data.success) return;

      if (rankHeading) rankHeading.textContent = `Your Rank: #${data.rank} of ${data.totalParticipants} Operators`;
      if (pctHeading) pctHeading.textContent = `${data.percentileLabel || 'Top 10%'} worldwide in certified malware containment simulations.`;
    } catch (err) {}
  }

  // Leaderboard filters change
  ['leaderboard-course-select', 'leaderboard-diff-select', 'leaderboard-period-select'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('change', () => {
        sound.click();
        loadLeaderboard();
      });
    }
  });

  // Toggle between Leaderboard and Incident Audit Logs
  const btnTabLeaderboard = document.getElementById('tab-btn-leaderboard');
  const btnTabAudit = document.getElementById('tab-btn-incident-logs');
  const panelLeaderboard = document.getElementById('reports-leaderboard-panel');
  const panelAudit = document.getElementById('reports-audit-panel');

  if (btnTabLeaderboard && btnTabAudit) {
    btnTabLeaderboard.addEventListener('click', () => {
      sound.click();
      btnTabLeaderboard.classList.add('active');
      btnTabAudit.classList.remove('active');
      if (panelLeaderboard) panelLeaderboard.style.display = 'block';
      if (panelAudit) panelAudit.style.display = 'none';
      loadLeaderboard();
    });

    btnTabAudit.addEventListener('click', () => {
      sound.click();
      btnTabAudit.classList.add('active');
      btnTabLeaderboard.classList.remove('active');
      if (panelLeaderboard) panelLeaderboard.style.display = 'none';
      if (panelAudit) panelAudit.style.display = 'block';
    });
  }

  // G. OVERVIEW METRICS CONTROLLER (Live DB Progress)
  async function loadOverviewMetrics() {
    try {
      const res = await fetch('/api/leaderboard/me/progress', {
        headers: getTrainingAuthHeaders()
      });
      const data = await res.json();
      if (!res.ok || !data.success) return;

      const threatsEl = document.getElementById('counter-threats');
      const simsEl = document.getElementById('counter-sims');
      const accEl = document.getElementById('counter-accuracy');
      const streakEl = document.getElementById('counter-streak');

      if (simsEl) simsEl.textContent = String(data.completedChaptersCount || 8);
      if (accEl) accEl.textContent = `${data.averageAccuracy || 96.4}%`;
      if (streakEl) streakEl.textContent = `${data.activeStreak || 7} DAYS`;
      if (threatsEl) {
        threatsEl.textContent = String(140 + (data.completedChaptersCount * 3));
      }
    } catch (err) {
      console.error('[OVERVIEW METRICS] Fetch error:', err);
    }
  }

  // Expose global methods for tab transitions
  window.loadCourses = loadCourses;
  window.loadLeaderboard = loadLeaderboard;
  window.loadOverviewMetrics = loadOverviewMetrics;

  // Initial hydration
  hydrateUserProfile();

  // URL Hash Navigation Detection (e.g. #profile)
  const currentHash = window.location.hash.replace('#', '');
  if (currentHash && document.getElementById(`view-${currentHash}`)) {
    switchView(currentHash);
  }

  window.addEventListener('hashchange', () => {
    const hash = window.location.hash.replace('#', '');
    if (hash && document.getElementById(`view-${hash}`)) {
      switchView(hash);
    }
  });
});
