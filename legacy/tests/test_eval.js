const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9225;
const USER_DATA_DIR = path.join(__dirname, '.chrome-test-eval');

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function run() {
  const chromeProc = spawn(CHROME_PATH, [
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${USER_DATA_DIR}`,
    '--headless=new',
    'about:blank'
  ]);
  await sleep(2500);

  const listRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const tabs = await listRes.json();
  const target = tabs.find((t) => t.type === 'page') || (await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/new`, { method: 'PUT' })).json());

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res) => ws.onopen = res);

  let id = 1;
  const send = (method, params = {}) => new Promise((res, rej) => {
    const curId = id++;
    const handler = (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id === curId) {
        ws.removeEventListener('message', handler);
        if (msg.error) rej(msg.error);
        else res(msg.result);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: curId, method, params }));
  });

  await send('Page.enable');
  await send('Runtime.enable');

  await send('Page.navigate', { url: 'http://127.0.0.1:5000/dashboard.html' });
  await sleep(1000);

  // Set session and load
  await send('Runtime.evaluate', {
    expression: `
      sessionStorage.setItem('cyber_active_user', JSON.stringify({
        username: 'rajesh', fullname: 'rajesh', email: 'srajeshnaidu67@gmail.com'
      }));
      sessionStorage.setItem('cyber_token', 'test');
      location.reload();
    `
  });
  await sleep(2000);

  // Click Learning Path
  await send('Runtime.evaluate', {
    expression: `document.querySelector('[data-view="learning-path"]').click();`
  });
  await sleep(1500);

  const html = await send('Runtime.evaluate', {
    expression: `document.getElementById('courses-grid-cards')?.innerHTML`,
    returnByValue: true
  });
  console.log('[EVAL RESULT HTML]:', html.result ? html.result.value : null);

  chromeProc.kill();
}
run();
