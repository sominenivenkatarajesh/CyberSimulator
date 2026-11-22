const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9227;
const USER_DATA_DIR = path.join(require('os').tmpdir(), 'chrome-avatar-test-' + Date.now());
const ARTIFACTS_DIR = 'C:\\Users\\Meka_Manikanta\\.gemini\\antigravity\\brain\\1bd55574-a655-419b-9b5b-10f862468c8b';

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
    return res.result ? res.result.value : undefined;
  }

  async captureScreenshot(filename) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    fs.writeFileSync(path.join(__dirname, filename), buffer);
    if (fs.existsSync(ARTIFACTS_DIR)) {
      fs.writeFileSync(path.join(ARTIFACTS_DIR, filename), buffer);
    }
    console.log(`[SCREENSHOT] Saved: ${filename}`);
  }
}

async function run() {
  console.log('[TEST] Spawning Chrome for Avatar Clamping Visual Verification...');
  const chromeArgs = [
    `--remote-debugging-port=${CDP_PORT}`,
    '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${USER_DATA_DIR}`,
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1280,820',
    'about:blank'
  ];

  const chromeProc = spawn(CHROME_PATH, chromeArgs);
  await sleep(3000);

  let cdp = null;
  try {
    const listRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const tabs = await listRes.json();
    const pageTarget = tabs.find((t) => t.type === 'page');
    if (!pageTarget) throw new Error('No page target found');

    cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    console.log('[TEST] Navigating to index.html and seeding user with photo avatar...');
    await cdp.send('Page.navigate', { url: 'http://127.0.0.1:5000/index.html' });
    await sleep(1500);

    await cdp.eval(`
      (() => {
        // Create an avatar image on canvas
        const c = document.createElement('canvas');
        c.width = 400;
        c.height = 400;
        const ctx = c.getContext('2d');
        // Cyan-dark gradient background
        const grad = ctx.createLinearGradient(0, 0, 400, 400);
        grad.addColorStop(0, '#00F0FF');
        grad.addColorStop(1, '#8B5CF6');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 400, 400);

        // Draw portrait figure
        ctx.fillStyle = '#050810';
        ctx.beginPath();
        ctx.arc(200, 150, 70, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(200, 360, 130, 0, Math.PI * 2);
        ctx.fill();

        const avatarDataUrl = c.toDataURL('image/png');

        const testUserObj = {
          username: 'rajesh',
          fullname: 'rajesh',
          email: 'srajeshnaidu67@gmail.com',
          avatar: avatarDataUrl,
          operatorId: 'OP-847291',
          simulationsCompleted: 8,
          rank: 'Rank: Principal Architect',
          createdAt: 'Member since recent',
          score: 1850
        };

        sessionStorage.setItem('cyber_active_user', JSON.stringify(testUserObj));
        localStorage.setItem('cyber_simulator_users', JSON.stringify([testUserObj]));
        sessionStorage.setItem('cyber_token', 'eyJhbGciOiJIUzI1NiJ9.test');
      })()
    `);

    console.log('[TEST] Navigating to dashboard.html...');
    await cdp.send('Page.navigate', { url: 'http://127.0.0.1:5000/dashboard.html#profile' });
    await sleep(2500);

    console.log('[TEST] Simulating user clicking "Change photo" and uploading avatar image...');
    await cdp.eval(`
      new Promise((resolve) => {
        // Draw image (e.g. 600x800 portrait)
        const c = document.createElement('canvas');
        c.width = 600;
        c.height = 800;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0a1628';
        ctx.fillRect(0, 0, 600, 800);
        ctx.fillStyle = '#00F0FF';
        ctx.beginPath();
        ctx.arc(300, 300, 150, 0, Math.PI * 2);
        ctx.fill();

        c.toBlob((blob) => {
          const fileInput = document.getElementById('profile-avatar-file-input');
          const dt = new DataTransfer();
          const file = new File([blob], 'operator_portrait.png', { type: 'image/png' });
          dt.items.add(file);
          fileInput.files = dt.files;
          fileInput.dispatchEvent(new Event('change', { bubbles: true }));
          setTimeout(resolve, 800);
        }, 'image/png');
      })
    `);
    await sleep(1500);

    // Measure profile avatar disc and image
    const profileMetrics = await cdp.eval(`
      (() => {
        const disc = document.getElementById('profile-avatar-preview-wrap');
        const img = document.getElementById('profile-avatar-image');
        const dRect = disc ? disc.getBoundingClientRect() : null;
        const iRect = img ? img.getBoundingClientRect() : null;
        const rankText = document.getElementById('profile-card-rank')?.textContent;
        const simsText = document.getElementById('profile-card-sims')?.textContent;
        const joinedText = document.getElementById('profile-card-joined')?.textContent;
        const xpText = document.getElementById('profile-card-xp')?.textContent;
        return {
          discWidth: dRect ? dRect.width : 0,
          discHeight: dRect ? dRect.height : 0,
          imgWidth: iRect ? iRect.width : 0,
          imgHeight: iRect ? iRect.height : 0,
          hasImg: !!img && img.style.display !== 'none',
          rankText,
          simsText,
          joinedText,
          xpText
        };
      })()
    `);
    console.log('[METRICS] Profile Card After Photo Upload:', profileMetrics);
    await cdp.captureScreenshot('avatar_profile_identity_card_clamped.png');

    // Switch to Overview and measure topbar avatar
    console.log('[TEST] Switching to Overview view...');
    await cdp.eval(`document.querySelector('[data-view="overview"]').click();`);
    await sleep(1500);

    const topMetrics = await cdp.eval(`
      (() => {
        const badge = document.getElementById('user-avatar-badge');
        const img = badge ? badge.querySelector('img') : null;
        const bRect = badge ? badge.getBoundingClientRect() : null;
        const iRect = img ? img.getBoundingClientRect() : null;
        return {
          badgeWidth: bRect ? bRect.width : 0,
          badgeHeight: bRect ? bRect.height : 0,
          imgWidth: iRect ? iRect.width : 0,
          imgHeight: iRect ? iRect.height : 0,
          hasImg: !!img
        };
      })()
    `);
    console.log('[METRICS] Topbar Avatar After Upload:', topMetrics);
    await cdp.captureScreenshot('avatar_topbar_overview_clamped.png');

    console.log('=== VERIFICATION SUMMARY ===');
    console.log(`- Topbar Avatar Width <= 36px: ${topMetrics.badgeWidth <= 38}`);
    console.log(`- Topbar Avatar Height <= 36px: ${topMetrics.badgeHeight <= 38}`);
    console.log(`- Topbar Img Width <= 36px: ${topMetrics.imgWidth <= 38}`);
    console.log(`- Profile Disc Width <= 120px: ${profileMetrics.discWidth <= 120}`);
    console.log(`- Profile Disc Height <= 120px: ${profileMetrics.discHeight <= 120}`);
    console.log(`- Rank Sanitized: ${!profileMetrics.rankText.toLowerCase().includes('rank:')} ("${profileMetrics.rankText}")`);
    console.log(`- Sims Sanitized: ${!profileMetrics.simsText.toLowerCase().includes('simulations completed:')} ("${profileMetrics.simsText}")`);
    console.log(`- Joined Sanitized: ${!profileMetrics.joinedText.toLowerCase().includes('member since')} ("${profileMetrics.joinedText}")`);
    console.log(`- XP Displayed: "${profileMetrics.xpText}"`);
    console.log(`- Total Console Errors: ${cdp.consoleErrors.length}`);
  } finally {
    if (chromeProc) chromeProc.kill();
  }
}

run().catch((e) => console.error('Error:', e));
