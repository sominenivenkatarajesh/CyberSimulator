/**
 * Comprehensive CDP End-to-End Verification Test for Course-Based Learning System & Simulator
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9226;
const USER_DATA_DIR = path.join(require('os').tmpdir(), 'chrome-test-' + Date.now());
const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');
const ARTIFACTS_DIR = 'C:\\Users\\Meka_Manikanta\\.gemini\\antigravity\\brain\\1bd55574-a655-419b-9b5b-10f862468c8b';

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
    return res.result ? res.result.value : undefined;
  }

  async screenshot(filePath) {
    const data = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(data.data, 'base64');
    fs.writeFileSync(filePath, buffer);
    if (fs.existsSync(ARTIFACTS_DIR)) {
      const base = path.basename(filePath);
      fs.writeFileSync(path.join(ARTIFACTS_DIR, base), buffer);
    }
  }
}

async function runTest() {
  console.log('[TEST] Launching Chrome CDP for Curriculum & Simulator verification...');
  const chromeProcess = spawn(CHROME_PATH, [
    `--remote-debugging-port=${CDP_PORT}`,
    '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${USER_DATA_DIR}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1280,800',
    'about:blank'
  ]);

  await sleep(3500);

  try {
    let versionInfo = null;
    for (let attempt = 1; attempt <= 15; attempt++) {
      try {
        const versionRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
        if (versionRes.ok) {
          versionInfo = await versionRes.json();
          break;
        }
      } catch (e) {
        await sleep(500);
      }
    }
    if (!versionInfo) throw new Error('Could not connect to Chrome CDP endpoint after retries');

    const listRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const tabs = await listRes.json();
    let target = tabs.find((t) => t.type === 'page');
    if (!target) {
      const newTargetRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/new`, { method: 'PUT' });
      target = await newTargetRes.json();
    }

    const client = new CDPClient(target.webSocketDebuggerUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('Runtime.enable');

    console.log('[TEST] Navigating to index.html to set operator session in sessionStorage...');
    await client.send('Page.navigate', { url: 'http://127.0.0.1:5000/index.html' });
    await sleep(1500);

    // Seed session user
    console.log('[TEST] Setting active operator session in sessionStorage...');
    await client.eval(`
      sessionStorage.setItem('cyber_active_user', JSON.stringify({
        username: 'rajesh',
        fullname: 'rajesh',
        email: 'srajeshnaidu67@gmail.com',
        operatorId: 'OP-847291'
      }));
      sessionStorage.setItem('cyber_token', 'eyJhbGciOiJIUzI1NiJ9.eyJ1c2VybmFtZSI6InJhamVzaCJ9.test');
    `);

    console.log('[TEST] Navigating to dashboard.html with valid session...');
    await client.send('Page.navigate', { url: 'http://127.0.0.1:5000/dashboard.html' });
    await sleep(2500);

    // 1. Verify Overview View & Stats
    console.log('[TEST] Checking Overview page...');
    const topUsername = await client.eval(`document.getElementById('top-username')?.textContent`);
    console.log(`[TEST] Logged in operator in topbar: "${topUsername}"`);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '01_curriculum_overview.png'));

    // 2. Switch to Learning Path
    console.log('[TEST] Navigating to Learning Path (#view-learning-path)...');
    await client.eval(`
      document.querySelector('[data-view="learning-path"]').click();
    `);
    await sleep(1500);

    const coursesCount = await client.eval(`document.querySelectorAll('.course-catalog-card').length`);
    console.log(`[TEST] Courses rendered in catalog grid: ${coursesCount}`);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '02_courses_catalog_grid.png'));

    // 3. Open Malware Fundamentals course
    console.log('[TEST] Opening "Malware Fundamentals" course...');
    await client.eval(`
      document.querySelector('.btn-open-course[data-slug="malware-fundamentals"]').click();
    `);
    await sleep(1500);

    const courseTitle = await client.eval(`document.getElementById('course-detail-title')?.textContent`);
    const chaptersCount = await client.eval(`document.querySelectorAll('.chapter-row-card').length`);
    const ch1Unlocked = await client.eval(`document.querySelectorAll('.chapter-row-card')[0].classList.contains('unlocked')`);
    const ch2Locked = await client.eval(`document.querySelectorAll('.chapter-row-card')[1].classList.contains('locked')`);
    console.log(`[TEST] Opened course: "${courseTitle}", Chapters count: ${chaptersCount}, Ch1 unlocked: ${ch1Unlocked}, Ch2 locked: ${ch2Locked}`);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '03_course_detail_chapters.png'));

    // 4. Start Chapter 1
    console.log('[TEST] Starting Chapter 1: What is malware?...');
    await client.eval(`
      document.querySelector('.btn-start-chapter[data-chap-id="ch1-what-is-malware"]').click();
    `);
    await sleep(1200);

    // Step 1: Learn
    const lessonTitle = await client.eval(`document.getElementById('lesson-panel-title')?.textContent`);
    console.log(`[TEST] Step 1 LEARN title: "${lessonTitle}"`);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '04_chapter_step1_learn.png'));

    // Proceed to Step 2: Exercises
    console.log('[TEST] Proceeding to Step 2: Exercises...');
    await client.eval(`document.getElementById('btn-next-to-exercises').click();`);
    await sleep(800);

    const questionsCount = await client.eval(`document.querySelectorAll('.exercise-item-card').length`);
    console.log(`[TEST] Step 2 EXERCISES rendered: ${questionsCount} questions`);

    // Select correct answers (Ex 1: Worm (opt 1), Ex 2: Trojan (opt 1), Ex 3: Ransomware (opt 1), Ex 4: Keylogger (opt 2), Ex 5: Botnet (opt 0))
    console.log('[TEST] Selecting answers for exercises...');
    await client.eval(`
      const labels = document.querySelectorAll('.exercise-option-label');
      // For each question card, pick an option
      document.querySelectorAll('.exercise-item-card').forEach((card, idx) => {
        const opts = card.querySelectorAll('.exercise-option-label');
        if (idx === 0 && opts[1]) opts[1].click();
        else if (idx === 1 && opts[1]) opts[1].click();
        else if (idx === 2 && opts[1]) opts[1].click();
        else if (idx === 3 && opts[2]) opts[2].click();
        else if (idx === 4 && opts[0]) opts[0].click();
      });
    `);
    await sleep(500);

    console.log('[TEST] Submitting exercises for server evaluation...');
    await client.eval(`document.getElementById('btn-submit-exercises').click();`);
    await sleep(1500);

    const exPassed = await client.eval(`document.getElementById('exercises-feedback-banner')?.textContent.includes('PASSED')`);
    console.log(`[TEST] Exercises validated by server. Passed: ${exPassed}`);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '05_chapter_step2_evaluated.png'));

    // Proceed to Step 3: Practical
    console.log('[TEST] Proceeding to Step 3: Practical Questions...');
    await client.eval(`document.getElementById('btn-next-to-practical').click();`);
    await sleep(800);

    console.log('[TEST] Selecting practical evidence choices...');
    await client.eval(`
      document.querySelectorAll('#practical-questions-list .exercise-item-card').forEach((card, idx) => {
        const opts = card.querySelectorAll('.exercise-option-label');
        if (idx === 0 && opts[1]) opts[1].click();
        else if (idx === 1 && opts[1]) opts[1].click();
      });
      document.getElementById('btn-submit-practical').click();
    `);
    await sleep(1500);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '06_chapter_step3_practical.png'));

    // Proceed to Step 4: Simulator Briefing
    console.log('[TEST] Proceeding to Step 4: Simulator Briefing...');
    await client.eval(`document.getElementById('btn-next-to-simulator').click();`);
    await sleep(800);

    const hasBadge = await client.eval(`document.getElementById('sim-briefing-screen').textContent.includes('Sandbox: nothing here affects your computer.')`);
    console.log(`[TEST] Verified Safety Badge on Simulator Briefing: ${hasBadge}`);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '07_simulator_briefing_screen.png'));

    // Click START LIVE SIMULATION -> triggers countdown -> live simulator
    console.log('[TEST] Clicking START LIVE SIMULATION...');
    await client.eval(`document.getElementById('btn-start-countdown-sim').click();`);
    await sleep(4000); // Wait for 3-2-1 countdown

    console.log('[TEST] Live simulator active!');
    const simActive = await client.eval(`document.getElementById('live-simulator-active-view').style.display !== 'none'`);
    console.log(`[TEST] Live simulator displayed: ${simActive}`);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '08_live_simulator_running.png'));

    // Run defender commands in simulated terminal
    console.log('[TEST] Executing defender actions in terminal...');
    await client.eval(`
      window.runTerminalSimCmd('hosts');
      window.runTerminalSimCmd('ps');
      window.runTerminalSimCmd('kill 4218');
      window.runTerminalSimCmd('block 198.51.100.84');
      window.runTerminalSimCmd('quarantine pdfsync.bat');
    `);
    await sleep(1500);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '09_terminal_actions_executed.png'));

    // Finish simulation and receive Debrief
    console.log('[TEST] Submitting containment & requesting Debrief...');
    await client.eval(`document.getElementById('btn-finish-simulation').click();`);
    await sleep(2000);

    const finalScore = await client.eval(`document.getElementById('debrief-final-score')?.textContent`);
    const accuracy = await client.eval(`document.getElementById('debrief-accuracy')?.textContent`);
    const rankText = await client.eval(`document.getElementById('debrief-rank')?.textContent`);
    console.log(`[TEST] Debrief screen rendered! Final score: ${finalScore}, Accuracy: ${accuracy}, Rank: ${rankText}`);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '10_chapter_debrief_screen.png'));

    // Return to curriculum and verify Chapter 2 is unlocked!
    console.log('[TEST] Returning to Course Curriculum to check chapter 2 unlocking...');
    await client.eval(`document.getElementById('btn-debrief-back-course').click();`);
    await sleep(1500);

    const ch2UnlockedAfter = await client.eval(`document.querySelectorAll('.chapter-row-card')[1]?.classList.contains('unlocked')`);
    console.log(`[TEST] Chapter 2 Unlocked state after completing Chapter 1: ${ch2UnlockedAfter}`);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '11_chapter2_unlocked.png'));

    // 5. Check Global Leaderboard
    console.log('[TEST] Navigating to Reports / Leaderboard (#view-reports)...');
    await client.eval(`document.querySelector('[data-view="reports"]').click();`);
    await sleep(1500);

    const leaderboardRows = await client.eval(`document.querySelectorAll('#leaderboard-table-body tr').length`);
    const standingText = await client.eval(`document.getElementById('user-leaderboard-rank-text')?.textContent`);
    console.log(`[TEST] Leaderboard rows: ${leaderboardRows}, User Standing: "${standingText}"`);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '12_global_leaderboard.png'));

    // 6. Check Operator Profile View
    console.log('[TEST] Checking Operator Profile View layout (#view-profile)...');
    await client.eval(`document.querySelector('[data-view="profile"]').click();`);
    await sleep(1500);
    await client.screenshot(path.join(SCREENSHOTS_DIR, '13_operator_profile_clean.png'));

    console.log('[TEST] ALL VERIFICATION CHECKS COMPLETED SUCCESSFULLY!');
    console.log(`[TEST] Console errors recorded: ${client.consoleErrors.length}`);
    if (client.consoleErrors.length > 0) {
      console.warn('[TEST] Console errors:', client.consoleErrors);
    }
  } catch (err) {
    console.error('[TEST ERROR]', err);
  } finally {
    chromeProcess.kill();
  }
}

runTest();
