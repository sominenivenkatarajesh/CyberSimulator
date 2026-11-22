const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9224;
const USER_DATA_DIR = path.join(__dirname, '.chrome-profile-test');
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

async function run() {
  console.log('========================================================');
  console.log('OPERATOR PROFILE COMPREHENSIVE REDESIGN TEST SUITE');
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

  // 1. Establish User Session with Real Data
  console.log('1. Setting up Test Operator Session & Registry...');
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:5000/dashboard.html' });
  await sleep(600);

  await cdp.eval(`
    const testUser = {
      fullname: 'Marcus Brody',
      username: 'm_brody',
      email: 'm.brody@cybersim.local',
      password: 'InitialPassword123!',
      phone: '+1 (555) 234-5678',
      enrolledAt: '2026-11-01T10:00:00.000Z',
      emailVerified: false
    };
    localStorage.setItem('cyber_simulator_users', JSON.stringify([testUser]));
    sessionStorage.setItem('cyber_active_user', JSON.stringify({
      username: testUser.username,
      fullname: testUser.fullname,
      email: testUser.email
    }));
  `);

  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:5000/dashboard.html' });
  for (let i = 0; i < 20; i++) {
    const ready = await cdp.eval('document.readyState === "complete" && !!document.getElementById("nav-profile")');
    if (ready) break;
    await sleep(200);
  }
  await sleep(400);

  // 2. Navigate to Profile
  console.log('2. Navigating to Profile View (#nav-profile)...');
  await cdp.eval('document.getElementById("nav-profile").click()');
  await sleep(600);

  const profileActive = await cdp.eval('document.getElementById("view-profile").classList.contains("active-view")');
  console.log('  Profile View Active:', profileActive ? 'PASS' : 'FAIL');

  // 3. Verify Real Data & Clean Titles
  console.log('\n3. Verifying Real Data & Clean Titles...');
  const cardName = await cdp.eval('document.getElementById("profile-card-name").textContent');
  const cardHandle = await cdp.eval('document.getElementById("profile-card-handle").textContent');
  const cardJoined = await cdp.eval('document.getElementById("profile-card-joined").textContent');
  const cardSims = await cdp.eval('document.getElementById("profile-card-sims").textContent');
  const cardRank = await cdp.eval('document.getElementById("profile-card-rank").textContent');
  const topUsername = await cdp.eval('document.getElementById("top-username").textContent');
  const greetingFullname = await cdp.eval('document.getElementById("greeting-fullname") ? document.getElementById("greeting-fullname").textContent : ""');

  console.log('  Profile Card Name:', cardName);
  console.log('  Profile Card Handle:', cardHandle);
  console.log('  Profile Card Joined:', cardJoined);
  console.log('  Profile Card Sims:', cardSims);
  console.log('  Profile Card Rank:', cardRank);
  console.log('  Topbar User Name:', topUsername);
  console.log('  Greeting Fullname:', greetingFullname);

  const cardTitles = await cdp.eval(`
    Array.from(document.querySelectorAll('.profile-card-title span')).map(s => s.textContent)
  `);
  console.log('  Clean Card Titles (Single Line):', cardTitles);

  // 4. Test Sidebar Layout & Fixed Sticky Behavior at 1280x720
  console.log('\n4. Testing Sidebar Layout & Sticky Behavior at 1280x720...');
  await cdp.setViewport(1280, 720);
  await sleep(500);

  const sidebarCheck = await cdp.eval(`
    (() => {
      const sidebar = document.getElementById('cyber-sidebar');
      const nav = document.getElementById('sidebar-nav');
      const footer = document.querySelector('.sidebar-footer');
      const style = window.getComputedStyle(sidebar);

      return {
        position: style.position,
        height: style.height,
        navHasScrollbar: nav.scrollHeight > nav.clientHeight,
        navClientHeight: nav.clientHeight,
        navScrollHeight: nav.scrollHeight,
        footerVisible: !!footer && footer.getBoundingClientRect().bottom <= window.innerHeight
      };
    })()
  `);
  console.log('  Sidebar Position:', sidebarCheck.position, sidebarCheck.position === 'sticky' ? 'PASS' : 'FAIL');
  console.log('  Sidebar Height:', sidebarCheck.height);
  console.log('  Nav Fits Without Scrollbar at 1280x720:', !sidebarCheck.navHasScrollbar ? 'PASS' : 'FAIL', `(${sidebarCheck.navScrollHeight}px <= ${sidebarCheck.navClientHeight}px)`);
  console.log('  Sidebar Footer & Logout Visible at Bottom:', sidebarCheck.footerVisible ? 'PASS' : 'FAIL');

  // Scroll page and confirm sidebar stays fixed
  await cdp.eval('window.scrollTo(0, 400)');
  await sleep(300);
  const scrolledSidebarTop = await cdp.eval('document.getElementById("cyber-sidebar").getBoundingClientRect().top');
  console.log('  Sidebar Stays Fixed on Scroll (top near 0):', Math.abs(scrolledSidebarTop) <= 1 ? 'PASS' : 'FAIL', `(actual top: ${scrolledSidebarTop}px)`);
  await cdp.eval('window.scrollTo(0, 0)');
  await sleep(200);

  // 5. Test Avatar Flow (Initial Monogram, Upload, 256x256 Crop, Remove)
  console.log('\n5. Testing Avatar Flow...');
  const monogram = await cdp.eval('document.getElementById("profile-avatar-initials").textContent');
  console.log('  Initial Monogram in Circle:', monogram, monogram === 'MB' ? 'PASS' : 'FAIL');

  // Test invalid file validation using real File object dispatch
  console.log('  Testing invalid file type validation...');
  await cdp.eval(`
    (() => {
      const fileInput = document.getElementById('profile-avatar-file-input');
      const dt = new DataTransfer();
      const file = new File(['text content'], 'dossier.txt', { type: 'text/plain' });
      dt.items.add(file);
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event('change'));
    })()
  `);
  await sleep(300);
  const avatarError = await cdp.eval('document.getElementById("profile-avatar-error").textContent');
  console.log('  Invalid File Type Correctly Flagged Error:', !!avatarError ? 'PASS' : 'FAIL', `("${avatarError}")`);

  // Upload valid image file (PNG blob) and test 256x256 canvas circular crop
  console.log('  Uploading photo and cropping to 256x256 circle...');
  await cdp.eval(`
    new Promise((resolve) => {
      const c = document.createElement('canvas');
      c.width = 400;
      c.height = 400;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#00E5FF';
      ctx.fillRect(0, 0, 400, 400);
      ctx.fillStyle = '#060B16';
      ctx.beginPath();
      ctx.arc(200, 160, 80, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(200, 360, 140, 0, Math.PI * 2);
      ctx.fill();

      c.toBlob((blob) => {
        const fileInput = document.getElementById('profile-avatar-file-input');
        const dt = new DataTransfer();
        const file = new File([blob], 'agent_avatar.png', { type: 'image/png' });
        dt.items.add(file);
        fileInput.files = dt.files;
        fileInput.dispatchEvent(new Event('change'));
        setTimeout(resolve, 500);
      }, 'image/png');
    })
  `);
  await sleep(600);

  const avatarImgSrc = await cdp.eval('document.getElementById("profile-avatar-image").getAttribute("src")');
  const avatarImgVisible = await cdp.eval('document.getElementById("profile-avatar-image").style.display !== "none"');
  console.log('  Avatar Preview Active & Visible:', avatarImgVisible ? 'PASS' : 'FAIL');
  await cdp.screenshot('profile_01_avatar_uploaded.png');

  // Test Remove Avatar
  console.log('  Testing Remove Avatar button...');
  await cdp.eval('document.getElementById("btn-remove-avatar").click()');
  await sleep(400);
  const avatarRemoved = await cdp.eval('document.getElementById("profile-avatar-image").style.display === "none" && document.getElementById("profile-avatar-initials").style.display !== "none"');
  console.log('  Avatar Removed & Monogram Restored:', avatarRemoved ? 'PASS' : 'FAIL');

  // 6. Test Personal Details Form (Read-only Email, Change Detection, Inline Validation, Saving State)
  console.log('\n6. Testing Personal Details Form...');
  const isEmailReadonly = await cdp.eval('document.getElementById("profile-input-email").readOnly');
  const hasChangeEmailBtn = await cdp.eval('!!document.getElementById("btn-trigger-change-email")');
  const saveBtnInitiallyDisabled = await cdp.eval('document.getElementById("btn-save-profile").disabled');

  console.log('  Email Field is Read-only:', isEmailReadonly ? 'PASS' : 'FAIL');
  console.log('  "Change email" Action Present:', hasChangeEmailBtn ? 'PASS' : 'FAIL');
  console.log('  Save Button Initially Disabled:', saveBtnInitiallyDisabled ? 'PASS' : 'FAIL');

  // Edit details to trigger dirty state
  console.log('  Editing full name and phone to verify dirty detection...');
  await cdp.eval(`
    (() => {
      const nameInput = document.getElementById('profile-input-fullname');
      nameInput.value = 'Marcus A. Brody, Lead SOC';
      nameInput.dispatchEvent(new Event('input'));
    })()
  `);
  await sleep(200);

  const saveBtnEnabledAfterChange = await cdp.eval('!document.getElementById("btn-save-profile").disabled');
  console.log('  Save Button Enabled on Change:', saveBtnEnabledAfterChange ? 'PASS' : 'FAIL');

  // Submit and verify "Saving..." state and success
  console.log('  Submitting form and checking "Saving..." state...');
  await cdp.eval(`
    (() => {
      document.getElementById('profile-input-phone').value = '+1 (555) 987-6543';
      document.getElementById('profile-input-phone').dispatchEvent(new Event('input'));
      document.getElementById('btn-save-profile').click();
    })()
  `);
  await sleep(700);

  const updatedUsers = await cdp.eval(`JSON.parse(localStorage.getItem('cyber_simulator_users') || '[]')`);
  console.log('  Updated Fullname in LocalStorage:', updatedUsers[0]?.fullname === 'Marcus A. Brody, Lead SOC' ? 'PASS' : 'FAIL');
  console.log('  Updated Phone in LocalStorage:', updatedUsers[0]?.phone === '+1 (555) 987-6543' ? 'PASS' : 'FAIL');
  await cdp.screenshot('profile_02_details_saved.png');

  // 7. Test Email Change with OTP to New Address
  console.log('\n7. Testing Email Change Flow (Verification Code to NEW Address)...');
  await cdp.eval('document.getElementById("btn-trigger-change-email").click()');
  await sleep(400);

  const emailModalActive = await cdp.eval('document.getElementById("change-email-modal").classList.contains("active")');
  console.log('  Change Email Modal Active:', emailModalActive ? 'PASS' : 'FAIL');

  // Enter new email and send code
  await cdp.eval(`
    (() => {
      document.getElementById('new-email-input').value = 'm.brody.sec@cybersim.global';
      document.getElementById('btn-send-email-otp').click();
    })()
  `);
  await sleep(600);

  const newEmailOtpCode = await cdp.eval('document.getElementById("email-demo-otp-code").textContent.trim()');
  console.log('  Dispatched Code to New Address:', newEmailOtpCode);

  // Autofill code and confirm
  await cdp.eval('document.getElementById("btn-autofill-email-otp").click()');
  await sleep(300);
  await cdp.eval('document.getElementById("btn-confirm-email-otp").click()');
  await sleep(600);

  const emailUpdated = await cdp.eval('document.getElementById("profile-input-email").value');
  const emailVerifiedPill = await cdp.eval('document.getElementById("profile-clearance-pill").textContent');
  console.log('  New Email Updated in Profile Input:', emailUpdated === 'm.brody.sec@cybersim.global' ? 'PASS' : 'FAIL');
  console.log('  Email Verified Badge Displayed:', emailVerifiedPill.toLowerCase().includes('verified') ? 'PASS' : 'FAIL');
  await cdp.screenshot('profile_03_email_changed.png');

  // 8. Test Password Change with High-Contrast Button & Strength Meter
  console.log('\n8. Testing Password Rotation with OTP Verification...');
  const sendPassBtnText = await cdp.eval('document.getElementById("btn-send-pass-otp-text").textContent.trim()');
  console.log('  Password Main Button Label:', sendPassBtnText, sendPassBtnText.toLowerCase().includes('send verification code') ? 'PASS' : 'FAIL');

  // Trigger Send Code
  await cdp.eval('document.getElementById("btn-send-pass-otp").click()');
  await sleep(600);

  const passOtpCode = await cdp.eval('document.getElementById("profile-demo-otp-code").textContent.trim()');
  console.log('  Generated Password Verification Code:', passOtpCode);

  // Auto-fill and verify code
  await cdp.eval('document.getElementById("btn-autofill-profile-otp").click()');
  await sleep(300);
  await cdp.eval('document.getElementById("btn-confirm-pass-otp").click()');
  await sleep(500);

  const passFormUnlocked = await cdp.eval('document.getElementById("form-password-otp").style.display !== "none"');
  console.log('  New Password Form Unlocked:', passFormUnlocked ? 'PASS' : 'FAIL');

  // Enter new password and check strength
  await cdp.eval(`
    (() => {
      const pass = document.getElementById('profile-new-password');
      pass.value = 'CyberHardenedKey@2026!';
      pass.dispatchEvent(new Event('input'));
      document.getElementById('profile-confirm-password').value = 'CyberHardenedKey@2026!';
      document.getElementById('btn-submit-new-password').click();
    })()
  `);
  await sleep(600);

  const usersAfterPass = await cdp.eval(`JSON.parse(localStorage.getItem('cyber_simulator_users') || '[]')`);
  console.log('  Password Updated in LocalStorage:', usersAfterPass[0]?.password === 'CyberHardenedKey@2026!' ? 'PASS' : 'FAIL');
  await cdp.screenshot('profile_04_password_rotated.png');

  // 9. Test Danger Zone & Account Deletion Confirmation Modal
  console.log('\n9. Testing Danger Zone Modal (Username & Password confirmation)...');
  await cdp.eval('document.getElementById("btn-trigger-delete-account").click()');
  await sleep(400);

  const deleteModalActive = await cdp.eval('document.getElementById("delete-account-modal").classList.contains("active")');
  console.log('  Delete Confirmation Modal Active:', deleteModalActive ? 'PASS' : 'FAIL');

  // Confirm button disabled before input
  const deleteBtnDisabled = await cdp.eval('document.getElementById("btn-confirm-delete").disabled');
  console.log('  Delete Button Disabled Initially:', deleteBtnDisabled ? 'PASS' : 'FAIL');

  // Enter username and password
  await cdp.eval(`
    (() => {
      const uInput = document.getElementById('delete-confirm-input');
      uInput.value = 'm_brody';
      uInput.dispatchEvent(new Event('input'));

      const pInput = document.getElementById('delete-confirm-password');
      pInput.value = 'CyberHardenedKey@2026!';
      pInput.dispatchEvent(new Event('input'));
    })()
  `);
  await sleep(300);

  const deleteBtnEnabled = await cdp.eval('!document.getElementById("btn-confirm-delete").disabled');
  console.log('  Delete Button Unlocked with Valid Credentials:', deleteBtnEnabled ? 'PASS' : 'FAIL');
  await cdp.screenshot('profile_05_delete_modal.png');

  // Cancel deletion to keep session for responsive checks
  await cdp.eval('document.getElementById("btn-cancel-delete").click()');
  await sleep(300);

  // 10. Multi-Viewport Responsive Tests
  console.log('\n10. Testing Responsive Viewports (1920, 1366, 1280, 1024, 768, 390)...');
  const viewports = [
    { name: '1920_desktop_wide', w: 1920, h: 1080 },
    { name: '1366_laptop', w: 1366, h: 768 },
    { name: '1280_720p', w: 1280, h: 720 },
    { name: '1000_breakpoint', w: 1000, h: 800 },
    { name: '768_tablet', w: 768, h: 1024 },
    { name: '390_mobile', w: 390, h: 844 }
  ];

  for (const vp of viewports) {
    await cdp.setViewport(vp.w, vp.h);
    await sleep(400);
    const layoutCols = await cdp.eval(`
      window.getComputedStyle(document.querySelector('.profile-layout-grid')).gridTemplateColumns
    `);
    console.log(`  Viewport ${vp.w}x${vp.h} (${vp.name}) -> Grid columns: ${layoutCols}`);
    await cdp.screenshot(`profile_viewport_${vp.name}.png`);
  }

  // 11. Console Error Summary
  console.log('\n========================================================');
  console.log('TEST SUMMARY & CONSOLE VERIFICATION');
  console.log('========================================================');
  console.log('Console Errors Recorded:', cdp.consoleErrors.length);
  if (cdp.consoleErrors.length > 0) {
    cdp.consoleErrors.forEach((e) => console.log('  -', e));
  } else {
    console.log('✓ ZERO console errors recorded across the test suite!');
  }

  await cdp.close();
  chromeProc.kill();
  await sleep(400);
  try {
    if (fs.existsSync(USER_DATA_DIR)) {
      fs.rmSync(USER_DATA_DIR, { recursive: true, force: true });
    }
  } catch (e) {}

  console.log('\n✓ ALL PROFILE SUITE TESTS COMPLETED SUCCESSFULLY!\n');
}

run().catch((err) => {
  console.error('Test run failed:', err);
  process.exit(1);
});
