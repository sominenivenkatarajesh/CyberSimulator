const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9222;
const USER_DATA_DIR = path.join(__dirname, '.chrome-test-profile');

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

  async close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  console.log('=== Starting Cyber Malware Simulator E2E Flow Test ===');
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
      '--window-size=1280,840'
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

  // Connect to active page or create one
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

  // --------------------------------------------------------------------------
  // STEP 1: LOGIN PAGE
  // --------------------------------------------------------------------------
  console.log('\n--- 1. Testing Login Page (index.html) ---');
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:5000/' });
  await sleep(1000);
  await cdp.screenshot('01_login_page.png');

  const titleLogin = await cdp.eval('document.querySelector(".glitch-title")?.textContent.trim()');
  console.log('Title on login page:', titleLogin);

  // --------------------------------------------------------------------------
  // STEP 2: REGISTER PAGE & ACCOUNT CREATION
  // --------------------------------------------------------------------------
  console.log('\n--- 2. Testing Register Page & Account Creation ---');
  await cdp.eval('document.getElementById("link-create-account").click()');
  await sleep(1000);
  await cdp.screenshot('02_register_page.png');

  const titleRegister = await cdp.eval('document.querySelector(".glitch-title")?.textContent.trim()');
  console.log('Title on register page:', titleRegister);

  // Fill in registration form
  await cdp.eval(`
    document.getElementById('reg-fullname').value = 'Marcus Vance';
    document.getElementById('reg-username').value = 'marcus_cyber';
    document.getElementById('reg-email').value = 'marcus@cybersim.local';
    document.getElementById('reg-password').value = 'InitialKey999!';
    document.getElementById('reg-password').dispatchEvent(new Event('input'));
    document.getElementById('reg-confirm').value = 'InitialKey999!';
  `);
  await sleep(300);

  const strength = await cdp.eval('document.getElementById("strength-label")?.textContent');
  console.log('Password Strength Meter:', strength);

  // Submit registration
  await cdp.eval('document.getElementById("register-form").dispatchEvent(new Event("submit"))');
  await sleep(600);
  await cdp.screenshot('03_account_registered.png');
  const regAlert = await cdp.eval('document.getElementById("alert-msg")?.textContent');
  console.log('Registration Alert:', regAlert);

  console.log('Waiting for automatic 1.5s redirect to login page...');
  await sleep(1800);
  console.log('Current URL after redirect:', await cdp.eval('window.location.href'));

  // --------------------------------------------------------------------------
  // STEP 3: FORGOT PASSWORD - STEP 1 (EMAIL)
  // --------------------------------------------------------------------------
  console.log('\n--- 3. Testing Forgot Access Key (forgot.html) Step 1 ---');
  await cdp.eval('document.getElementById("link-forgot-key").click()');
  await sleep(1000);
  await cdp.screenshot('04_forgot_step1_email.png');

  const titleForgot = await cdp.eval('document.querySelector(".glitch-title")?.textContent.trim()');
  console.log('Title on forgot page:', titleForgot);

  // Submit email
  await cdp.eval(`
    document.getElementById('forgot-email').value = 'marcus@cybersim.local';
    document.getElementById('btn-send-otp').click();
  `);
  await sleep(800);
  await cdp.screenshot('05_forgot_step2_otp.png');

  const demoOtp = await cdp.eval('document.getElementById("demo-toast-code")?.textContent.trim()');
  console.log('Received Demo OTP Code from Toast:', demoOtp);

  // --------------------------------------------------------------------------
  // STEP 4: FORGOT PASSWORD - STEP 2 (OTP VERIFICATION)
  // --------------------------------------------------------------------------
  console.log('\n--- 4. Testing OTP Verification (Paste & Verify) ---');
  await cdp.eval(`
    const boxes = document.querySelectorAll('.otp-box');
    const code = '${demoOtp}';
    code.split('').forEach((d, i) => { if (boxes[i]) boxes[i].value = d; });
    document.getElementById('btn-verify-otp').click();
  `);
  await sleep(800);
  await cdp.screenshot('06_forgot_step3_reset.png');

  // --------------------------------------------------------------------------
  // STEP 5: FORGOT PASSWORD - STEP 3 (UPDATE ACCESS KEY)
  // --------------------------------------------------------------------------
  console.log('\n--- 5. Testing Password Reset to New Key ---');
  await cdp.eval(`
    document.getElementById('reset-new-password').value = 'UpdatedKey888!';
    document.getElementById('reset-new-password').dispatchEvent(new Event('input'));
    document.getElementById('reset-confirm-password').value = 'UpdatedKey888!';
    document.getElementById('btn-update-key').click();
  `);
  await sleep(600);
  const resetAlert = await cdp.eval('document.getElementById("alert-msg")?.textContent');
  console.log('Reset Alert Message:', resetAlert);

  console.log('Waiting for automatic 2s redirect to login page...');
  await sleep(2400);
  console.log('Current URL after password reset redirect:', await cdp.eval('window.location.href'));

  // --------------------------------------------------------------------------
  // STEP 6: LOGIN WITH NEW PASSWORD
  // --------------------------------------------------------------------------
  console.log('\n--- 6. Testing Login with New Access Key ---');
  await cdp.eval(`
    document.getElementById('login-username').value = 'marcus_cyber';
    document.getElementById('login-password').value = 'UpdatedKey888!';
    document.getElementById('login-form').dispatchEvent(new Event('submit'));
  `);
  await sleep(600);
  await cdp.screenshot('07_login_with_new_key.png');
  const loginSuccessMsg = await cdp.eval('document.getElementById("alert-msg")?.textContent');
  console.log('Login Alert Message:', loginSuccessMsg);

  console.log('Waiting for loader & redirect to dashboard.html...');
  await sleep(1800);
  console.log('Current URL after login:', await cdp.eval('window.location.href'));

  // --------------------------------------------------------------------------
  // STEP 7: VERIFY DASHBOARD
  // --------------------------------------------------------------------------
  console.log('\n--- 7. Verifying Dashboard ---');
  await cdp.screenshot('08_dashboard_page.png');
  const navAgent = await cdp.eval('document.getElementById("nav-agent-id")?.textContent');
  const heroName = await cdp.eval('document.getElementById("hero-operator-name")?.textContent');
  console.log('Dashboard Nav Agent ID:', navAgent);
  console.log('Dashboard Hero Operator Name:', heroName);

  // --------------------------------------------------------------------------
  // STEP 8: LOGOUT
  // --------------------------------------------------------------------------
  console.log('\n--- 8. Testing Logout ---');
  await cdp.eval('document.getElementById("btn-logout").click()');
  await sleep(1000);
  console.log('Current URL after logout:', await cdp.eval('window.location.href'));
  await cdp.screenshot('09_after_logout.png');

  // --------------------------------------------------------------------------
  // STEP 9: CONSOLE ERRORS CHECK
  // --------------------------------------------------------------------------
  console.log('\n--- 9. Console Errors Summary ---');
  console.log('Total Console Errors Recorded:', cdp.consoleErrors.length);
  if (cdp.consoleErrors.length > 0) {
    cdp.consoleErrors.forEach((err, idx) => console.log(`  ${idx + 1}: ${err}`));
  } else {
    console.log('✓ ZERO console errors recorded across the entire session!');
  }

  await cdp.close();
  chromeProc.kill();
  await sleep(500);
  try {
    if (fs.existsSync(USER_DATA_DIR)) {
      fs.rmSync(USER_DATA_DIR, { recursive: true, force: true });
    }
  } catch (e) {}

  console.log('\n✓ E2E flow test completed successfully!');
}

run().catch((err) => {
  console.error('Test run failed:', err);
  process.exit(1);
});
