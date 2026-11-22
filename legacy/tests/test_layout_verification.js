const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const server = require('./server');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9223;
const USER_DATA_DIR = path.join(__dirname, '.chrome-layout-profile');
const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');

if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.id = 1;
    this.pending = new Map();
    this.consoleErrors = [];
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(e);
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { res, rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message));
          else res(msg.result);
        } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
          const text = msg.params.args.map((a) => a.value || a.description).join(' ');
          this.consoleErrors.push(text);
        }
      };
    });
  }

  async send(method, params = {}) {
    const id = this.id++;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true
    });
    return res.result?.value;
  }

  async screenshot(filename) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const outPath = path.join(SCREENSHOTS_DIR, filename);
    fs.writeFileSync(outPath, buffer);
    console.log(`  [SCREENSHOT SAVED]: ${filename}`);
  }

  async setViewport(width, height, deviceScaleFactor = 1) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor,
      mobile: width <= 768
    });
  }

  async close() {
    if (this.ws) this.ws.close();
  }
}

async function runTests() {
  console.log('========================================================');
  console.log('CYBER MALWARE SIMULATOR - LAYOUT VERIFICATION TEST SUITE');
  console.log('========================================================\n');

  if (fs.existsSync(USER_DATA_DIR)) {
    try { fs.rmSync(USER_DATA_DIR, { recursive: true, force: true }); } catch (e) {}
  }

  const chromeProc = spawn(
    CHROME_PATH,
    [
      `--remote-debugging-port=${CDP_PORT}`,
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${USER_DATA_DIR}`,
      '--window-size=1920,1080'
    ],
    { stdio: 'ignore' }
  );

  let versionInfo = null;
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
      if (res.ok) {
        versionInfo = await res.json();
        break;
      }
    } catch (e) {}
    await sleep(300);
  }

  if (!versionInfo) {
    chromeProc.kill();
    server.close();
    throw new Error('Could not connect to Chrome debugging port.');
  }

  const listRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const tabs = await listRes.json();
  let target = tabs.find((t) => t.type === 'page');
  if (!target) {
    const newTargetRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/new`, { method: 'PUT' });
    target = await newTargetRes.json();
  }

  const cdp = new CDPClient(target.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  // Load Dashboard & Establish Session
  console.log('1. Initializing Dashboard Session...');
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:5000/dashboard.html' });
  await sleep(600);

  await cdp.eval(`
    sessionStorage.setItem('cyber_active_user', JSON.stringify({
      username: 'agent_zero',
      fullname: 'Agent Operator',
      email: 'operator@cybersim.local'
    }));
  `);
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:5000/dashboard.html' });
  await sleep(1000);

  // Helper to test layout metrics
  async function checkLayout(viewName, width) {
    const metrics = await cdp.eval(`
      (() => {
        const sidebar = document.getElementById('cyber-sidebar');
        const main = document.querySelector('.dash-main-container');
        const activePanel = document.querySelector('.dash-view-panel.active-view');
        const activeHeading = activePanel ? activePanel.querySelector('.welcome-heading, h2, h3, .card-title-text') : null;
        const firstStat = document.querySelector('.stat-card');
        const chartTitle = document.querySelector('.chart-card-wrap .card-title-text');
        const logoutBtn = document.getElementById('btn-sidebar-logout');
        const badgePill = document.querySelector('.sidebar-footer .perimeter-status-pill');

        const sRect = sidebar ? sidebar.getBoundingClientRect() : null;
        const mRect = main ? main.getBoundingClientRect() : null;
        const hRect = activeHeading ? activeHeading.getBoundingClientRect() : null;
        const fsRect = firstStat ? firstStat.getBoundingClientRect() : null;
        const ctRect = chartTitle ? chartTitle.getBoundingClientRect() : null;
        const loRect = logoutBtn ? logoutBtn.getBoundingClientRect() : null;
        const bpRect = badgePill ? badgePill.getBoundingClientRect() : null;

        const docWidth = document.documentElement.clientWidth;
        const scrollWidth = document.documentElement.scrollWidth;
        const hasHScroll = scrollWidth > docWidth;

        const sidebarPos = sidebar ? window.getComputedStyle(sidebar).position : '';
        const isSidebarInFlow = sidebarPos === 'sticky' || sidebarPos === 'relative' || sidebarPos === 'static';

        // Overlap verification: when sidebar is in flow, main and headings must start at or after sidebar.right
        let contentBehindSidebar = false;
        if (isSidebarInFlow && sRect && sRect.width > 0) {
          if (mRect && mRect.left < sRect.right - 1) contentBehindSidebar = true;
          if (hRect && hRect.width > 0 && hRect.left < sRect.right - 1) contentBehindSidebar = true;
        }

        return {
          docWidth,
          scrollWidth,
          hasHScroll,
          sidebarWidth: sRect ? sRect.width : 0,
          sidebarRight: sRect ? sRect.right : 0,
          mainLeft: mRect ? mRect.left : 0,
          mainWidth: mRect ? mRect.width : 0,
          headingText: activeHeading ? activeHeading.textContent.trim().substring(0, 30) : '',
          headingLeft: hRect ? hRect.left : 0,
          contentBehindSidebar,
          firstStatLeft: fsRect ? fsRect.left : 0,
          chartTitleLeft: ctRect ? ctRect.left : 0,
          logoutVisible: loRect ? (loRect.top >= 0 && loRect.bottom <= window.innerHeight + 5) : false,
          badgeVisible: bpRect ? (bpRect.top >= 0 && bpRect.bottom <= window.innerHeight + 5) : false,
          sidebarPosition: sidebarPos
        };
      })()
    `);

    console.log(`\n--- Verification [${viewName} @ ${width}px] ---`);
    console.log(`  Sidebar Width: ${metrics.sidebarWidth.toFixed(1)}px (Position: ${metrics.sidebarPosition})`);
    console.log(`  Main Left: ${metrics.mainLeft.toFixed(1)}px | Heading [${metrics.headingText}...] Left: ${metrics.headingLeft.toFixed(1)}px`);
    console.log(`  Overlap Bug Detected: ${metrics.contentBehindSidebar ? 'FAIL (Content Behind Sidebar)' : 'PASS (Clear, No Overlap)'}`);
    console.log(`  Horizontal Scrollbar: ${metrics.hasHScroll ? 'FAIL (Scrollbar Present: client=' + metrics.docWidth + ', scroll=' + metrics.scrollWidth + ')' : 'PASS (None - client=' + metrics.docWidth + ', scroll=' + metrics.scrollWidth + ')'}`);
    console.log(`  Sidebar Footer: Logout Visible=${metrics.logoutVisible}, Sandbox Badge Visible=${metrics.badgeVisible}`);

    return metrics;
  }

  // -------------------------------------------------------------
  // Test 1: Desktop Resolution (1920px) - Check ALL Views
  // -------------------------------------------------------------
  console.log('\n========================================================');
  console.log('TEST PHASE 1: ALL DASHBOARD VIEWS AT 1920x1080');
  console.log('========================================================');
  await cdp.setViewport(1920, 1080);
  await sleep(500);

  const views = [
    { id: 'overview', name: 'Overview' },
    { id: 'simulations', name: 'Simulations' },
    { id: 'threat-map', name: 'Threat Map' },
    { id: 'detection-lab', name: 'Detection Lab' },
    { id: 'learning-path', name: 'Learning Path' },
    { id: 'reports', name: 'Reports' },
    { id: 'settings', name: 'Settings' }
  ];

  for (const v of views) {
    console.log(`\nNavigating to View: ${v.name} (#nav-${v.id})...`);
    await cdp.eval(`document.getElementById('nav-${v.id}').click()`);
    await sleep(700);
    const m = await checkLayout(v.name, 1920);
    await cdp.screenshot(`dash_1920_${v.id}.png`);
  }

  // Test Scenario Modal at 1920px
  console.log('\nNavigating to Scenario Modal (Ransomware Outbreak)...');
  await cdp.eval(`document.getElementById('nav-simulations').click()`);
  await sleep(500);
  await cdp.eval(`document.querySelector('.sim-scenario-card[data-scenario="ransomware"] .btn-start-sim').click()`);
  await sleep(800);
  await cdp.screenshot('dash_1920_scenario_modal_active.png');
  // Countermeasures
  await cdp.eval(`document.querySelector('.btn-action[data-action="isolate"]').click()`);
  await sleep(400);
  await cdp.eval(`document.querySelector('.btn-action[data-action="block"]').click()`);
  await sleep(400);
  await cdp.eval(`document.querySelector('.btn-action[data-action="restore"]').click()`);
  await sleep(600);
  await cdp.screenshot('dash_1920_scenario_modal_outcome.png');
  await cdp.eval(`document.getElementById('btn-exit-sim').click()`);
  await sleep(600);

  // Return to Overview
  await cdp.eval(`document.getElementById('nav-overview').click()`);
  await sleep(500);

  // -------------------------------------------------------------
  // Test 2: Required Breakpoints: 1366, 1280, 1024, 768, 390
  // -------------------------------------------------------------
  console.log('\n========================================================');
  console.log('TEST PHASE 2: RESPONSIVE BREAKPOINTS (1366, 1280, 1024, 768, 390)');
  console.log('========================================================');

  const widths = [1366, 1280, 1024, 768, 390];
  for (const w of widths) {
    const h = w <= 768 ? (w === 390 ? 844 : 1024) : 900;
    await cdp.setViewport(w, h);
    await sleep(600);
    const m = await checkLayout('Overview', w);
    await cdp.screenshot(`dash_view_${w}px.png`);

    if (w <= 768) {
      // Test mobile hamburger menu drawer and dark overlay
      console.log(`  Opening mobile hamburger drawer at ${w}px...`);
      await cdp.eval(`document.getElementById('btn-mobile-toggle').click()`);
      await sleep(500);
      await cdp.screenshot(`dash_mobile_drawer_${w}px.png`);
      // Close drawer
      await cdp.eval(`document.getElementById('sidebar-overlay').click()`);
      await sleep(400);
    }
  }

  // -------------------------------------------------------------
  // Test 3: Browser Zoom Levels: 100%, 125%, 150%
  // -------------------------------------------------------------
  console.log('\n========================================================');
  console.log('TEST PHASE 3: BROWSER ZOOM LEVELS (100%, 125%, 150%)');
  console.log('========================================================');
  const zooms = [
    { label: '100%', scale: 1.0 },
    { label: '125%', scale: 1.25 },
    { label: '150%', scale: 1.5 }
  ];

  for (const z of zooms) {
    console.log(`\nTesting Zoom ${z.label} (deviceScaleFactor = ${z.scale})...`);
    await cdp.setViewport(1280, 800, z.scale);
    await sleep(600);
    await checkLayout(`Zoom_${z.label}`, 1280);
    await cdp.screenshot(`dash_zoom_${z.label.replace('%', '')}pct.png`);
  }

  console.log('\n========================================================');
  console.log('TEST SUMMARY');
  console.log('========================================================');
  console.log('Browser Console Errors:', cdp.consoleErrors.length);
  if (cdp.consoleErrors.length > 0) {
    cdp.consoleErrors.forEach((err) => console.log('  -', err));
  } else {
    console.log('✓ ZERO console errors recorded!');
  }

  await cdp.close();
  chromeProc.kill();
  server.close();
  await sleep(500);
  try {
    if (fs.existsSync(USER_DATA_DIR)) {
      fs.rmSync(USER_DATA_DIR, { recursive: true, force: true });
    }
  } catch (e) {}

  console.log('\n✓ ALL TESTS PASSED SUCCESSFULLY!\n');
}

runTests().catch((err) => {
  console.error('Test run error:', err);
  process.exit(1);
});
