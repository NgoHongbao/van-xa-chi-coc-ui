// Run with node --test tests/login.test.cjs. All HTTP requests stay in Playwright.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

let browser;
before(async () => {
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
});
after(() => browser?.close());

async function openLogin(t, { health, login, local = false, signedIn = false } = {}) {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 375, height: 750 } });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  const calls = [];
  const session = { token: 'test-session', user: { displayName: 'Demo' } };
  const snapshot = { members: [], legions: [], globalNotes: [], factions: [], roles: [] };
  const origin = local ? 'http://127.0.0.1:3001' : 'http://127.0.0.1:3000';
  await page.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname.startsWith('/api/')) {
      calls.push(req);
      if (url.pathname === '/api/health') return health ? health(route) : route.fulfill({ json: { status: 'ok' } });
      if (url.pathname === '/api/auth/login') return login ? login(route) : route.fulfill({ json: session });
      if (url.pathname === '/api/snapshot') return route.fulfill({ json: snapshot });
      return route.abort();
    }
    if (url.origin !== origin) return route.abort();
    const file = url.pathname === '/' ? '/index.html' : url.pathname;
    return route.fulfill({ path: path.join(__dirname, '..', file) });
  });
  if (signedIn) {
    await page.addInitScript(token => sessionStorage.setItem('guild-manager-auth-token', token), session.token);
  }
  await page.goto(origin);
  if (!signedIn) {
    await page.fill('#login-username', ' demo ');
    await page.fill('#login-password', 'test password');
  }
  return { page, calls };
}

function paths(calls) {
  return calls.map(req => req.method() + ' ' + new URL(req.url()).pathname);
}

for (const [name, health] of [
  ['returns 503', route => route.fulfill({ status: 503 })],
  ['returns a loading page', route => route.fulfill({ contentType: 'text/html', body: 'Starting' })],
  ['fails', route => route.abort()],
  ['hangs', () => {}]
]) {
  test('login succeeds even if health ' + name, async t => {
    const { page, calls } = await openLogin(t, { health });
    await page.click('#login-submit');
    await page.waitForSelector('.overview-page');
    assert.deepEqual(paths(calls), ['GET /api/health', 'POST /api/auth/login', 'GET /api/snapshot']);
    assert.equal(calls[0].headers().authorization, undefined);
    assert.equal(calls[0].postData(), null);
    assert.deepEqual(calls[1].postDataJSON(), { username: 'demo', password: 'test password' });
    assert.equal(calls[2].headers().authorization, 'Bearer test-session');
    assert.equal(await page.inputValue('#login-password'), '');
  });
}

test('a slow login can be cancelled and retried without duplicate submissions', async t => {
  let first = true;
  const { page, calls } = await openLogin(t, { login: route => {
    if (first) { first = false; return; }
    return route.fulfill({ json: { token: 'second' } });
  } });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.click('#login-submit');
  await page.dispatchEvent('#login-form', 'submit');
  await page.waitForSelector('#login-cancel');
  assert.ok(await page.locator('#login-submit').evaluate(button =>
    button.scrollHeight <= button.clientHeight && button.scrollWidth <= button.clientWidth
  ));
  await page.click('#login-cancel');
  await page.waitForSelector('#login-submit:enabled');
  assert.equal(await page.inputValue('#login-password'), 'test password');
  assert.equal(await page.textContent('#login-error'), '');
  assert.deepEqual(paths(calls), ['GET /api/health', 'POST /api/auth/login']);
  await page.click('#login-submit');
  await page.waitForSelector('.overview-page');
  assert.deepEqual(paths(calls).slice(2), ['POST /api/auth/login', 'GET /api/snapshot']);
});

test('a network failure on login allows a manual retry without reloading the page', async t => {
  let attempts = 0;
  const { page, calls } = await openLogin(t, { login: route => {
    if (++attempts === 1) return route.abort();
    return route.fulfill({ json: { token: 'recovered' } });
  } });
  await page.clock.install();
  await page.click('#login-submit');
  await page.waitForSelector('#login-submit:enabled');
  assert.match(await page.textContent('#login-error'), /kết nối/);
  assert.equal(attempts, 1);
  await page.click('#login-submit');
  await page.waitForSelector('.overview-page');
  await page.clock.fastForward(31000);
  assert.equal(calls.at(-1).headers().authorization, 'Bearer recovered');
  assert.equal(await page.locator('#login-error a').count(), 0);
});

test('a blocked request offers a public check and rechecks once without replaying login', async t => {
  const { page, calls } = await openLogin(t, { login: route => route.abort() });
  await page.clock.install();
  await page.click('#login-submit');
  const link = page.locator('#login-error a');
  await link.waitFor();
  assert.equal(await link.getAttribute('href'), 'https://van-xa-chi-coc-api.onrender.com/api/health');
  assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
  assert.ok(await page.isEnabled('#login-submit'));
  await page.clock.fastForward(30001);
  await page.getByText(/Đã kết nối lại/).waitFor();
  assert.equal(await link.count(), 0);
  await page.clock.fastForward(90000);
  assert.deepEqual(paths(calls), ['GET /api/health', 'POST /api/auth/login', 'GET /api/health']);
  assert.equal(calls.at(-1).headers().authorization, undefined);
  assert.equal(calls.at(-1).postData(), null);
  assert.equal(await page.inputValue('#login-password'), 'test password');
});

test('rejected or rate-limited logins leave the form editable and never resend', async t => {
  let status = 401;
  const { page, calls } = await openLogin(t, { login: route => route.fulfill({ status, json: { message: 'Rejected' } }) });
  for (const [code, message] of [[401, /Rejected/], [429, /giới hạn/], [503, /thử lại/], [200, /phiên đăng nhập/]]) {
    status = code;
    await page.click('#login-submit');
    await page.waitForSelector('#login-submit:enabled');
    assert.match(await page.textContent('#login-error'), message);
    assert.equal(await page.locator('#login-error a').count(), code === 503 ? 1 : 0);
    assert.ok(await page.isEditable('#login-password'));
    assert.ok(await page.isEditable('#login-username'));
  }
  assert.deepEqual(paths(calls), ['GET /api/health', ...Array(4).fill('POST /api/auth/login')]);
});

test('a hung login times out and releases the form, even if health also hangs', async t => {
  const { page, calls } = await openLogin(t, { health: () => {}, login: () => {} });
  await page.clock.install();
  const sent = page.waitForRequest('**/api/auth/login');
  await page.click('#login-submit');
  await sent;
  await page.clock.fastForward(60001);
  await page.waitForSelector('#login-submit:enabled');
  assert.match(await page.textContent('#login-error'), /phản hồi quá lâu/);
  assert.ok(await page.isHidden('#login-cancel'));
  assert.ok(await page.isEditable('#login-password'));
  assert.deepEqual(paths(calls), ['GET /api/health', 'POST /api/auth/login']);
});

test('going offline cancels a pending request and blocks further sends while offline', async t => {
  const { page, calls } = await openLogin(t, { login: () => {} });
  const sent = page.waitForRequest('**/api/auth/login');
  await page.click('#login-submit');
  await sent;
  await page.context().setOffline(true);
  await page.waitForSelector('#login-submit:enabled');
  assert.match(await page.textContent('#login-error'), /ngoại tuyến/);
  await page.click('#login-submit');
  await page.waitForSelector('#login-submit:enabled');
  assert.match(await page.textContent('#login-error'), /ngoại tuyến/);
  assert.deepEqual(paths(calls), ['GET /api/health', 'POST /api/auth/login']);
});

test('local login skips warmup', async t => {
  const { page, calls } = await openLogin(t, { local: true });
  await page.click('#login-submit');
  await page.waitForSelector('.overview-page');
  assert.deepEqual(paths(calls), ['POST /api/auth/login', 'GET /api/snapshot']);
  assert.ok(calls.every(req => new URL(req.url()).origin === 'http://127.0.0.1:3001'));
});

test('restoring a session only requests the snapshot', async t => {
  const { page, calls } = await openLogin(t, { signedIn: true });
  await page.waitForSelector('.overview-page');
  assert.deepEqual(paths(calls), ['GET /api/snapshot']);
});
