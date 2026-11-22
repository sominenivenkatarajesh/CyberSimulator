const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9225;
const USER_DATA_DIR = path.join(__dirname, '.chrome-avatar-verify');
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
    const localPath = path.join(__dirname, filename);
    fs.writeFileSync(localPath, buffer);
    if (fs.existsSync(ARTIFACTS_DIR)) {
      fs.writeFileSync(path.join(ARTIFACTS_DIR, filename), buffer);
    }
    console.log(`[SCREENSHOT] Saved: ${filename}`);
  }
}

async function run() {
  console.log('=== STARTING AVATAR & PROFILE FIX VERIFICATION ===');
  const chromeArgs = [
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${USER_DATA_DIR}`,
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--window-size=1280,820',
    'http://127.0.0.1:5000/dashboard.html'
  ];

  const chromeProc = spawn(CHROME_PATH, chromeArgs);
  chromeProc.on('error', (err) => console.error('Failed to spawn Chrome:', err));

  let cdp = null;
  try {
    let wsUrl = null;
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      try {
        const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json`);
        const targets = await res.json();
        const pageTarget = targets.find((t) => t.type === 'page');
        if (pageTarget) {
          wsUrl = pageTarget.webSocketDebuggerUrl;
          break;
        }
      } catch (e) {}
    }

    if (!wsUrl) throw new Error('Chrome CDP websocket not available');

    cdp = new CDPClient(wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    console.log('1. Setting authenticated session with profile photo & edge cases...');
    await cdp.eval(`
      (() => {
        // Create an avatar image with extreme aspect ratio / dimensions
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#00F0FF';
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#050810';
        ctx.beginPath();
        ctx.arc(128, 90, 50, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(128, 220, 80, 0, Math.PI * 2);
        ctx.fill();
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);

        const testUser = {
          fullname: 'rajesh',
          username: 'srajesh',
          email: 'rajesh@cybersim.local',
          phone: '+1 555-0199',
          role: 'operator',
          avatar: dataUrl,
          operatorId: 'OP-847291',
          simulationsCompleted: 8,
          rank: 'Rank: Principal Architect',
          createdAt: 'Member since recent',
          score: 1850,
          emailVerified: true
        };
        sessionStorage.setItem('cyber_active_user', JSON.stringify(testUser));
      })()
    `);

    // Reload page to apply session
    console.log('2. Reloading page with active session...');
    await cdp.send('Page.navigate', { url: 'http://127.0.0.1:5000/dashboard.html#overview' });
    await sleep(1500);

    console.log('3. Verifying Overview page avatar clamping in topbar...');
    const topbarMetrics = await cdp.eval(`
      (() => {
        const badge = document.getElementById('user-avatar-badge');
        const img = badge ? badge.querySelector('img') : null;
        const badgeRect = badge ? badge.getBoundingClientRect() : null;
        const imgRect = img ? img.getBoundingClientRect() : null;
        const badgeStyles = badge ? window.getComputedStyle(badge) : null;
        const imgStyles = img ? window.getComputedStyle(img) : null;
        return {
          badgeWidth: badgeRect ? badgeRect.width : 0,
          badgeHeight: badgeRect ? badgeRect.height : 0,
          badgeOverflow: badgeStyles ? badgeStyles.overflow : null,
          badgeRadius: badgeStyles ? badgeStyles.borderRadius : null,
          hasImg: !!img,
          imgWidth: imgRect ? imgRect.width : 0,
          imgHeight: imgRect ? imgRect.height : 0,
          imgFit: imgStyles ? imgStyles.objectFit : null,
          imgRadius: imgStyles ? imgStyles.borderRadius : null
        };
      })()
    `);
    console.log('  Topbar Avatar Metrics:', JSON.stringify(topbarMetrics, null, 2));

    await cdp.captureScreenshot('verify_overview_avatar_clamped.png');

    console.log('4. Navigating to Profile page...');
    await cdp.eval(`
      (() => {
        const profileLink = document.getElementById('nav-profile') || document.querySelector('a[href="#profile"]');
        if (profileLink) profileLink.click();
      })()
    `);
    await sleep(1200);

    console.log('5. Verifying Profile page layout and sanitized stats...');
    const profileData = await cdp.eval(`
      (() => {
        const name = document.getElementById('profile-card-name')?.textContent;
        const handle = document.getElementById('profile-card-handle')?.textContent;
        const id = document.getElementById('profile-card-id')?.textContent;
        const joined = document.getElementById('profile-card-joined')?.textContent;
        const sims = document.getElementById('profile-card-sims')?.textContent;
        const rank = document.getElementById('profile-card-rank')?.textContent;
        const xp = document.getElementById('profile-card-xp')?.textContent;

        const disc = document.getElementById('profile-avatar-preview-wrap');
        const discImg = document.getElementById('profile-avatar-image');
        const discRect = disc ? disc.getBoundingClientRect() : null;
        const discImgRect = discImg ? discImg.getBoundingClientRect() : null;

        return {
          name, handle, id, joined, sims, rank, xp,
          discWidth: discRect ? discRect.width : 0,
          discHeight: discRect ? discRect.height : 0,
          discImgWidth: discImgRect ? discImgRect.width : 0,
          discImgHeight: discImgRect ? discImgRect.height : 0
        };
      })()
    `);
    console.log('  Profile Card Data:', JSON.stringify(profileData, null, 2));

    await cdp.captureScreenshot('verify_profile_clean.png');

    console.log('=== VERIFICATION CHECKS ===');
    const badgeOk = topbarMetrics.badgeWidth <= 38 && topbarMetrics.badgeHeight <= 38 && topbarMetrics.badgeOverflow === 'hidden';
    const imgOk = topbarMetrics.hasImg && topbarMetrics.imgWidth <= 38 && topbarMetrics.imgHeight <= 38;
    const statsClean = !profileData.rank.toLowerCase().includes('rank:') &&
                       !profileData.sims.toLowerCase().includes('simulations completed:') &&
                       !profileData.joined.toLowerCase().includes('member since');

    console.log(`[CHECK 1] Topbar avatar clamped to 36px: ${badgeOk && imgOk ? 'PASS' : 'FAIL'}`);
    console.log(`[CHECK 2] Profile disc clamped cleanly: ${profileData.discWidth <= 120 && profileData.discHeight <= 120 ? 'PASS' : 'FAIL'}`);
    console.log(`[CHECK 3] Profile stats clean & unrepeated: ${statsClean ? 'PASS' : 'FAIL'}`);
    console.log(`[CHECK 4] Console Errors: ${cdp.consoleErrors.length}`);

    if (cdp.consoleErrors.length > 0) {
      console.log('Errors:', cdp.consoleErrors);
    }
  } finally {
    if (chromeProc) {
      try { chromeProc.kill(); } catch (e) {}
    }
  }
}

run().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
