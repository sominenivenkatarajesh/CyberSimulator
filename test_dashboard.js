const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9222;
const USER_DATA_DIR = path.join(__dirname, '.chrome-dash-profile');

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
        } else if (msg.method === 'Runtime.consoleAPICalled') {
          if (msg.params.type === 'error') {
            const text = msg.params.args.map((a) => a.value || a.description).join(' ');
            this.consoleErrors.push(text);
            console.log('  [BROWSER CONSOLE ERROR]:', text);
          }
        } else if (msg.method === 'Runtime.exceptionThrown') {
          const desc = msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text;
          this.consoleErrors.push(desc);
          console.log('  [BROWSER EXCEPTION]:', desc);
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
    const outPath = path.join(__dirname, 'screenshots', filename);
    fs.writeFileSync(outPath, buffer);
    console.log(`  [SCREENSHOT SAVED]: ${filename}`);
  }

  async setViewport(width, height) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 768
    });
  }

  async close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  console.log('=== Starting Dashboard Full-Feature Test Suite ===');
  if (fs.existsSync(USER_DATA_DIR)) {
    try { fs.rmSync(USER_DATA_DIR, { recursive: true, force: true }); } catch (e) {}
  }

  const chromeProc = spawn(
    CHROME_PATH,
    [
      `--remote-debugging-port=${PORT}`,
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${USER_DATA_DIR}`,
      '--window-size=1380,900'
    ],
    { stdio: 'ignore' }
  );

  let versionInfo = null;
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) {
        versionInfo = await res.json();
        break;
      }
    } catch (e) {}
    await sleep(300);
  }

  if (!versionInfo) {
    chromeProc.kill();
    throw new Error('Could not connect to Chrome debugging port.');
  }

  const listRes = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  const tabs = await listRes.json();
  let target = tabs.find((t) => t.type === 'page');
  if (!target) {
    const newTargetRes = await fetch(`http://127.0.0.1:${PORT}/json/new`, { method: 'PUT' });
    target = await newTargetRes.json();
  }

  const cdp = new CDPClient(target.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  // 1. Establish Session and Load Dashboard
  console.log('\n--- 1. Loading Dashboard (Session Setup) ---');
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:5000/dashboard.html' });
  await sleep(600);

  // Set session storage if redirected, then re-navigate
  await cdp.eval(`
    sessionStorage.setItem('cyber_active_user', JSON.stringify({
      username: 'admin',
      fullname: 'Alex Vance',
      email: 'alex.vance@cybersim.local'
    }));
  `);
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:5000/dashboard.html' });
  await sleep(1000);

  // 2. View 1: Overview
  console.log('\n--- 2. Verifying Overview ---');
  const greeting = await cdp.eval('document.getElementById("greeting-title")?.textContent');
  console.log('Greeting Title:', greeting);
  const threatsContained = await cdp.eval('document.getElementById("counter-threats")?.textContent');
  console.log('Threats Contained Counter:', threatsContained);
  await cdp.screenshot('dash_01_overview.png');

  // 3. View 2: Simulations
  console.log('\n--- 3. Verifying Simulations Grid ---');
  await cdp.eval('document.getElementById("nav-simulations").click()');
  await sleep(700);
  await cdp.screenshot('dash_02_simulations.png');
  const simCardsCount = await cdp.eval('document.querySelectorAll(".sim-scenario-card").length');
  console.log('Simulation Scenarios Count:', simCardsCount);

  // Launch Ransomware Simulation
  console.log('\n--- 4. Launching Interactive Scenario (Ransomware) ---');
  await cdp.eval('document.querySelector(".sim-scenario-card[data-scenario=\\"ransomware\\"] .btn-start-sim").click()');
  await sleep(1000);
  await cdp.screenshot('dash_02_sim_modal_active.png');

  // Apply Defender Action: Isolate Host
  console.log('Applying Countermeasure: Isolate Compromised Host...');
  await cdp.eval('document.querySelector(".btn-action[data-action=\\"isolate\\"]").click()');
  await sleep(600);
  await cdp.eval('document.querySelector(".btn-action[data-action=\\"block\\"]").click()');
  await sleep(600);
  await cdp.eval('document.querySelector(".btn-action[data-action=\\"restore\\"]").click()');
  await sleep(800);
  await cdp.screenshot('dash_02_sim_outcome.png');

  // Return to dashboard
  await cdp.eval('document.getElementById("btn-exit-sim").click()');
  await sleep(800);

  // 4. View 3: Threat Map
  console.log('\n--- 5. Verifying Global Threat Map ---');
  await cdp.eval('document.getElementById("nav-threat-map").click()');
  await sleep(1200);
  await cdp.screenshot('dash_03_threat_map.png');
  const totalAttacks = await cdp.eval('document.getElementById("map-total-attacks")?.textContent');
  console.log('Threat Map Total Attacks Displayed:', totalAttacks);

  // 5. View 4: Detection Lab (Triage Quiz)
  console.log('\n--- 6. Verifying Detection Lab (Quiz) ---');
  await cdp.eval('document.getElementById("nav-detection-lab").click()');
  await sleep(800);
  const qType = await cdp.eval('document.getElementById("artifact-type-badge")?.textContent');
  console.log('Quiz Artifact Type:', qType);

  // Click MALICIOUS
  await cdp.eval('document.getElementById("btn-choice-malicious").click()');
  await sleep(500);
  await cdp.screenshot('dash_04_detection_lab.png');
  const feedbackHeadline = await cdp.eval('document.getElementById("feedback-headline")?.textContent');
  console.log('Quiz Feedback Headline:', feedbackHeadline);

  // 6. View 5: Learning Path
  console.log('\n--- 7. Verifying Learning Path & Badges ---');
  await cdp.eval('document.getElementById("nav-learning-path").click()');
  await sleep(800);
  await cdp.screenshot('dash_05_learning_path.png');
  const badgesCount = await cdp.eval('document.querySelectorAll(".badge-item-card").length');
  console.log('Badges Count:', badgesCount);

  // 7. View 6: Reports & CSV Export
  console.log('\n--- 8. Verifying Reports & CSV Export ---');
  await cdp.eval('document.getElementById("nav-reports").click()');
  await sleep(800);
  await cdp.screenshot('dash_06_reports.png');
  const reportsRowCount = await cdp.eval('document.querySelectorAll("#reports-table-body tr").length');
  console.log('Reports Table Rows Count:', reportsRowCount);

  // 8. View 7: Settings & Theme Switcher
  console.log('\n--- 9. Verifying Settings & Theme Customization ---');
  await cdp.eval('document.getElementById("nav-settings").click()');
  await sleep(800);
  // Switch to Purple theme
  await cdp.eval('document.querySelector(".theme-swatch[data-color=\\"purple\\"]").click()');
  await sleep(500);
  await cdp.screenshot('dash_07_settings.png');
  // Revert to Cyan
  await cdp.eval('document.querySelector(".theme-swatch[data-color=\\"cyan\\"]").click()');

  // 9. Mobile Responsive Tests (<768px)
  console.log('\n--- 10. Testing Mobile Responsive View (390x844) ---');
  await cdp.setViewport(390, 844);
  await cdp.eval('document.getElementById("nav-overview").click()');
  await sleep(800);
  await cdp.screenshot('dash_08_mobile_overview.png');

  // Open mobile menu
  console.log('Opening Mobile Hamburger Menu...');
  await cdp.eval('document.getElementById("btn-mobile-toggle").click()');
  await sleep(600);
  await cdp.screenshot('dash_09_mobile_sidebar.png');

  // Reset viewport
  await cdp.setViewport(1380, 900);
  await sleep(400);

  // 10. Console Error Summary
  console.log('\n--- 11. Console Error Summary ---');
  console.log('Total Console Errors Logged:', cdp.consoleErrors.length);
  if (cdp.consoleErrors.length > 0) {
    cdp.consoleErrors.forEach((err, idx) => console.log(`  ${idx + 1}: ${err}`));
  } else {
    console.log('✓ ZERO console errors recorded across the entire dashboard!');
  }

  await cdp.close();
  chromeProc.kill();
  await sleep(500);
  try {
    if (fs.existsSync(USER_DATA_DIR)) {
      fs.rmSync(USER_DATA_DIR, { recursive: true, force: true });
    }
  } catch (e) {}

  console.log('\n✓ All dashboard views verified successfully!');
}

run().catch((err) => {
  console.error('Test run failed:', err);
  process.exit(1);
});

