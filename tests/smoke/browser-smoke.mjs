import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { resolve } from 'node:path';

const host = process.env.SMOKE_HOST || 'localhost';
if (!['localhost', '127.0.0.2', '127.0.0.3'].includes(host)) throw new Error('Loopback only');
const demoHost = process.env.SMOKE_PUBLIC_HOST;
if (demoHost && !/^fixture-[ab]\.trycloudflare\.com$/.test(demoHost)) throw new Error('Invalid mock host');
const site = demoHost ? 'https://' + demoHost : 'https://' + host + ':' + process.env.SMOKE_PORT;
const mail = 'http://127.0.0.1:' + process.env.MAIL_PORT + '/api/v1/';
const password = process.env.SMOKE_PASSWORD;
const browsers = [];
class SmokeFailure extends Error {}
let step = 'launch Chrome';
const check = (ok) => {
  if (!ok) throw new SmokeFailure('assertion');
};

async function until(test, label, timeout = 12000) {
  const end = Date.now() + timeout;
  do {
    const result = await test();
    if (result) return result;
    await sleep(150);
  } while (Date.now() < end);
  throw new SmokeFailure(label);
}

// Chrome speaks null-delimited DevTools messages on two private pipes.
// Neither profile needs a listening debugging port or a shared cookie jar.
async function launch(name) {
  const chrome = spawn(
    'google-chrome',
    [
      '--headless=new',
      '--remote-debugging-pipe',
      '--no-first-run',
      '--disable-background-networking',
      '--disable-sync',
      '--no-proxy-server',
      (demoHost ? '--host-resolver-rules=MAP ' + demoHost + ' 127.0.0.1:' + process.env.SMOKE_PORT + ', ' : '--host-resolver-rules=') + 'MAP localhost 127.0.0.1, EXCLUDE 127.0.0.2, EXCLUDE 127.0.0.3, MAP * ~NOTFOUND',
      '--window-size=1440,1000',
      '--disable-dev-shm-usage',
      '--user-data-dir=' + resolve(name),
      '--ignore-certificate-errors-spki-list=' + process.env.CERT_PIN,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] },
  );
  browsers.push(chrome);
  let buffer = '',
    id = 0,
    sessionId;
  const pending = new Map();
  const responses = new Map();
  let upgrades = 0;
  chrome.stdio[3].on('error', () => {});
  chrome.stdio[4].setEncoding('utf8').on('data', (chunk) => {
    const packets = (buffer + chunk).split('\0');
    buffer = packets.pop();
    for (const packet of packets) {
      const event = JSON.parse(packet);
      // Engine.IO sends packet 5 after it has drained the old polling transport.
      // Navigating at the HTTP 101 alone can cancel an outstanding poll (499).
      if (event.method === 'Network.webSocketFrameSent' && event.params.response.payloadData === '5') {
        upgrades++;
      }
      if (event.method === 'Network.responseReceived') {
        const { url, status } = event.params.response;
        if (url.startsWith(site + '/api/')) {
          responses.set(new URL(url).pathname, status);
          if (demoHost && status >= 400 && status !== 401) console.error('Demo API status', status, step);
        }
      }
      pending.get(event.id)?.(event);
    }
  });
  function send(method, params = {}) {
    return new Promise((accept, reject) => {
      const key = ++id;
      const timer = setTimeout(() => reject(Error(method)), 10000);
      pending.set(key, (event) => {
        clearTimeout(timer);
        pending.delete(key);
        if (event.error) reject(Error(method));
        else accept(event.result);
      });
      chrome.stdio[3].write(JSON.stringify({ id: key, sessionId, method, params }) + '\0');
    });
  }
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });

  // Only evaluate fixed test functions. Never print page text, tokens or URLs.
  async function evaluate(fn, ...args) {
    const expression = '(' + fn + ')(...' + JSON.stringify(args) + ')';
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (exceptionDetails) throw new SmokeFailure('page evaluation');
    return result.value;
  }
  const wait = (fn, ...args) => until(() => evaluate(fn, ...args), name + ' ' + fn.name);
  const find = (selector) =>
    until(() => evaluate((s) => !!document.querySelector(s), selector), selector);
  async function go(path) {
    responses.clear();
    upgrades = 0;
    await send('Page.navigate', { url: site + path });
    await wait(function loaded() {
      return document.readyState === 'complete' && !!document.querySelector('#root');
    });
    check((await evaluate(() => location.origin)) === site);
  }
  async function click(selector) {
    await until(
      () =>
        evaluate((s) => {
          const el = document.querySelector(s);
          if (!el || el.matches(':disabled')) return false;
          el.click();
          return true;
        }, selector),
      selector,
    );
  }
  async function button(text) {
    await until(
      () =>
        evaluate((t) => {
          const el = [...document.querySelectorAll('button')].find(
            (b) =>
              b.getClientRects().length && !b.matches(':disabled') && b.innerText.trim().startsWith(t),
          );
          if (!el) return false;
          el.click();
          return true;
        }, text),
      text,
    );
  }
  async function fill(selector, value) {
    await find(selector);
    await evaluate((s) => {
      const element = document.querySelector(s);
      element.focus();
      element.select();
    }, selector);
    await send('Input.insertText', { text: value });
    check(await evaluate((s, v) => document.querySelector(s).value === v, selector, value));
  }
  async function type(selector, text) {
    await evaluate((s) => document.querySelector(s).focus(), selector);
    for (const key of text) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, text: key });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key });
      await sleep(95);
    }
  }
  const visible = (text) =>
    until(() => evaluate((t) => document.body.innerText.includes(t), text), 'visible text');
  return {
    go,
    wait,
    find,
    click,
    button,
    fill,
    type,
    visible,
    evaluate,
    responses,
    async secureRefresh() {
      const { cookies } = await send('Network.getCookies', { urls: [site + '/api/auth/refresh'] });
      return cookies.some(
        (c) => c.name === 'refresh_token' && c.secure && c.httpOnly && c.sameSite === 'Lax',
      );
    },
    upgrades: () => upgrades,
  };
}

async function verification(email) {
  async function read(path) {
    const res = await fetch(mail + path, { redirect: 'error', signal: AbortSignal.timeout(3000) });
    check(res.ok);
    return res.json();
  }
  const message = await until(
    async () => (await read('messages')).messages.find((m) => m.To.some((t) => t.Address === email)),
    'Mailpit',
  );
  const body = (await read('message/' + message.ID)).Text;
  const link = new URL(body.match(/https:\/\/\S+\/verify-email\?token=[a-f0-9]{64}\b/)?.[0]);
  check(link.origin === site);
  return link.pathname + link.search;
}

async function account(b, name, register) {
  const email = name.toLowerCase() + '@example.com';
  async function submit() {
    await b.fill('[name=email]', email);
    await b.fill('[name=password]', password);
    await b.click('form button[type=submit]');
  }
  if (register) {
    step = 'registration';
    await b.go('/register');
    await b.fill('[name=username]', name);
    await submit();
    await b.visible('Verify your email address');
    await b.go(await verification(email));
    step = 'verify email';
    await b.button('Verify Email');
    await b.visible('Email verified!');
  }
  step = 'sign in';
  await b.go('/login');
  if (demoHost) check(!(await b.evaluate(() => document.body.innerText.includes('Continue with Google'))));
  await submit();
  await b.wait(function home() {
    return location.pathname === '/';
  });
  await until(() => b.upgrades() > 0, 'sign-in socket upgrade');
  step = 'authenticated profile deep link';
  await b.go('/profile');
  await b.button('Edit profile');
  await b.wait(
    function identity(user) {
      return document.querySelector('#profile-name')?.value === user;
    },
    register ? name : name + 'Edited',
  );
  check(b.responses.get('/api/auth/refresh') === 200);
  check(await b.secureRefresh());
  if (register) {
    step = 'profile update and PNG upload';
    await b.fill('#profile-name', name + 'Edited');
    await b.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      canvas.getContext('2d').fillRect(0, 0, 48, 48);
      const blob = await new Promise((done) => canvas.toBlob(done));
      const data = new DataTransfer();
      data.items.add(new File([blob], 'avatar.png', { type: 'image/png' }));
      const input = document.querySelector('input[type=file]');
      input.files = data.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await b.find('img[src^="blob:"]');
    await b.button('Save changes');
  } else await b.click('[aria-label="Close edit profile"]');
  await b.wait(function avatar(user) {
    return [...document.images].some(
      (i) =>
        i.alt.startsWith(user) &&
        i.getAttribute('src')?.startsWith('/uploads/') &&
        i.naturalWidth === 48 &&
        i.naturalHeight === 48,
    );
  }, name + 'Edited');
  await until(() => b.upgrades() > 0, 'profile socket upgrade');
  console.log('PASS', name, 'profile, avatar and session refresh');
}

async function race(a, b) {
  step = 'practice typing';
  await a.go('/');
  const word = await a.wait(function passage() {
    return document.querySelector('[data-word-index="0"]')?.textContent;
  });
  await a.type('[aria-label="Type the displayed words"]', word + ' ');
  await a.wait(function nextWord() {
    return document.querySelector('[data-word-index="1"] span')?.className.includes('after:');
  });
  check(a.responses.get('/api/practice/passages') === 200);
  await until(() => a.upgrades() > 0, 'practice socket upgrade');
  step = 'leaderboard deep link';
  await b.go('/leaderboard');
  await b.wait(function leaderboard() {
    const rows = [...document.querySelectorAll('tbody th[scope=row]')];
    return (
      rows
        .map((r) => r.textContent.trim())
        .sort()
        .join() === 'AliceEdited,BorisEdited'
    );
  });
  check(b.responses.get('/api/leaderboard') === 200);
  console.log('PASS practice and leaderboard');

  step = 'room creation';
  await a.go('/race/private/create');
  await a.button('Choose paragraph');
  const passage = 'quick brown fox jumps over the lazy dog';
  await a.fill('#room-paragraph', passage);
  await a.button('30');
  await a.button('Create Room');
  const code = await a.wait(function code() {
    return document
      .querySelector('[aria-label="Copy room code"]')
      ?.previousElementSibling.textContent.trim();
  });
  const room = await a.evaluate(() => location.pathname);
  check(/^\/room\/\d+$/.test(room));
  step = 'room join';
  await b.click('[aria-controls="race-dropdown"]');
  await b.button('Private Race');
  await b.button('Join Room');
  await b.fill('[placeholder="Enter room code"]', code);
  await b.button('Join Room');
  const both = (fn) => Promise.all([a, b].map(fn));
  async function chat(prefix) {
    await both(async (player) => {
      await player.wait(function joined(path) {
        return location.pathname === path;
      }, room);
      await player.find('[aria-label="Room Chat"]');
      if (
        await player.evaluate(
          () => !!document.querySelector('[aria-label="Room Chat"] button[aria-expanded=false]'),
        )
      )
        await player.click('[aria-label="Room Chat"] button[aria-expanded=false]');
      await player.find('[aria-label=Message]');
    });
    for (const [sender, receiver, text] of [
      [a, b, 'hello'],
      [b, a, 'reply'],
    ]) {
      await sender.fill('[aria-label=Message]', prefix + text);
      await sender.click('[aria-label="Send message"]');
      await receiver.wait(function received(message) {
        return document.querySelector('[aria-label="Chat messages"]')?.innerText.includes(message);
      }, prefix + text);
    }
  }
  await chat('before-');
  check(a.upgrades() > 0 && b.upgrades() > 0);
  console.log('PASS room creation, join and two-way chat');
  step = 'readiness and synchronized start';
  for (const player of [a, b]) await player.button('Not Ready');
  await a.button('Start Race');
  const input = '[aria-label="Type the race text"]';
  const paths = await both(async (player) => {
    await player.find(input + ':enabled');
    check(
      (await player.evaluate(
        (s) => document.querySelector(s).previousElementSibling.textContent,
        input,
      )) === passage,
    );
    return player.evaluate(() => location.pathname);
  });
  check(paths[0] === paths[1] && /^\/match\/\d+$/.test(paths[0]));
  step = 'compare live progress';
  // Distinct positions catch swapped lanes and clients mirroring their own car.
  await Promise.all([a.type(input, passage.slice(0, 10)), b.type(input, passage.slice(0, 15))]);
  const progress = () =>
    [...document.querySelectorAll('[role=progressbar]')]
      .map((el) => [el.getAttribute('aria-label'), Number(el.getAttribute('aria-valuenow'))])
      .sort();
  await until(async () => {
    const [left, right] = await both((player) => player.evaluate(progress));
    return (
      left.length === 2 &&
      left[0][1] < left[1][1] &&
      left.every(([, n]) => n > 0 && n < 100) &&
      JSON.stringify(left) === JSON.stringify(right)
    );
  }, 'both lanes');
  console.log('PASS synchronized start and progress');
  step = 'matching final rankings';
  await Promise.all([a.type(input, passage.slice(10)), b.type(input, passage.slice(15))]);
  const results = await both(async (player) => {
    await player.find('dialog[open] tbody tr:nth-child(2)');
    return player.evaluate(() =>
      [...document.querySelectorAll('dialog[open] tbody tr')].map((row) =>
        [...row.cells].map((cell) => cell.textContent.replace(' (You)', '').trim()),
      ),
    );
  });
  check(JSON.stringify(results[0]) === JSON.stringify(results[1]));
  check(
    results[0].length === 2 &&
      results[0]
        .map((r) => r[1])
        .sort()
        .join() === 'AliceEdited,BorisEdited',
  );
  check(results[0].every((row) => Number(row[2]) > 0 && row[3] === '100.0%' && row[4] === '0'));
  console.log('PASS matching final results');
  step = 'reconnect after race';
  await both((player) => player.button('Exit Race'));
  await both((player) => player.find('[aria-label="Copy room code"]'));
  await b.go(room);
  await until(() => b.upgrades() > 0, 'new websocket');
  await chat('after-');
  console.log('PASS reconnected room and chat');
}

try {
  check(password && process.env.CERT_PIN && /^\d+$/.test(process.env.SMOKE_PORT));
  check(['race', 'restart'].includes(process.argv[2]));
  const register = process.argv[2] === 'race';
  const a = await launch('Alice-' + process.argv[2]);
  const b = await launch('Boris-' + process.argv[2]);
  await account(a, 'Alice', register);
  await account(b, 'Boris', register);
  if (register) await race(a, b);
} catch (error) {
  // Do not serialize exceptions from Chrome or email links.
  console.error(
    'FAIL',
    step,
    error instanceof SmokeFailure ? error.message : 'browser or fixture unavailable',
  );
  process.exitCode = 1;
} finally {
  await Promise.all(
    browsers.map(async (chrome) => {
      if (chrome.exitCode !== null || chrome.signalCode) return;
      const closed = once(chrome, 'exit');
      chrome.kill();
      const timer = setTimeout(() => chrome.kill('SIGKILL'), 3000);
      await closed;
      clearTimeout(timer);
    }),
  );
}
