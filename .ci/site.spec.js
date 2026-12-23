const { test, expect } = require('@playwright/test');

// Every request that leaves the local server is answered here. Nothing real is sent.
async function open(page, path = '/', reply) {
  const posts = [];
  await page.route(url => url.hostname !== '127.0.0.1', async route => {
    const req = route.request();
    if (req.method() === 'POST' && /\/api\/forms\/[0-9a-f]{32}(\?|$)/.test(req.url())) {
      posts.push(req.postData() || '');
      if (reply) return reply(route);
      return route.fulfill({ json: { ok: true }, headers: { 'access-control-allow-origin': '*' } });
    }
    return route.abort();
  });
  await page.goto(path);
  return posts;
}
async function fill(page, v = {}) {
  await page.fill('#f-name', v.name ?? 'Test Person');
  await page.fill('#f-phone', v.phone ?? '');
  await page.fill('#f-email', v.email ?? '');
  await page.fill('#f-message', v.message ?? 'Kitchen, about 200 square feet');
}
const send = page => page.click('#form-submit');

for (const phone of ['call me', '12345', 'abc417555']) {
  test(`rejects "${phone}" as a phone number`, async ({ page }) => {
    const posts = await open(page);
    await fill(page, { phone });
    await send(page);
    await page.waitForTimeout(400);
    expect(posts).toHaveLength(0);
    await expect(page.locator('#estimate-form')).toBeVisible();
  });
}

for (const phone of ['4175550123', '(417) 555-0123', '+1 417.555.0123', '417-555-0123 ext 5']) {
  test(`accepts ${phone}`, async ({ page }) => {
    const posts = await open(page);
    await fill(page, { phone });
    await send(page);
    await expect(page.locator('#form-status')).toBeVisible();
    expect(posts).toHaveLength(1);
    expect(posts[0]).toContain(phone);
  });
}

test('email alone is enough', async ({ page }) => {
  const posts = await open(page);
  await fill(page, { email: 'person@example.com' });
  await send(page);
  await expect(page.locator('#form-status')).toBeVisible();
  expect(posts).toHaveLength(1);
});

test('asks for a contact method when both are empty', async ({ page }) => {
  const posts = await open(page);
  await fill(page);
  await send(page);
  await expect(page.locator('#contact-error')).toBeVisible();
  expect(posts).toHaveLength(0);
});

test('fields are locked while sending, then unlocked with entries kept after a failure', async ({ page }) => {
  let release;
  const gate = new Promise(r => { release = r; });
  const posts = await open(page, '/', async route => { await gate; await route.fulfill({ status: 503, json: { ok: false }, headers: { 'access-control-allow-origin': '*' } }); });
  await fill(page, { email: 'person@example.com' });
  await send(page);
  await expect.poll(() => posts.length).toBe(1);
  await expect(page.locator('#f-email')).toBeDisabled({ timeout: 2000 });
  await expect(page.locator('#f-message')).toBeDisabled();
  expect(posts[0]).toContain('person@example.com');
  release();
  await expect(page.locator('#form-status')).toHaveClass(/is-error/);
  await expect(page.locator('#f-email')).toBeEnabled();
  await expect(page.locator('#f-email')).toHaveValue('person@example.com');
  await expect(page.locator('#form-submit')).toBeEnabled();
  await send(page);
  await expect.poll(() => posts.length).toBe(2);
});

test('a request that never answers does not lock the form forever', async ({ page }) => {
  await page.clock.install();
  const posts = await open(page, '/', () => new Promise(() => {}));
  await fill(page, { email: 'person@example.com' });
  await send(page);
  await expect.poll(() => posts.length).toBe(1);
  await page.clock.fastForward(60000);
  await expect(page.locator('#form-status')).toHaveClass(/is-error/, { timeout: 5000 });
  await expect(page.locator('#f-email')).toBeEnabled();
});

test('success only claims the request was received', async ({ page }) => {
  await open(page);
  await fill(page, { email: 'person@example.com' });
  await send(page);
  await expect(page.locator('#form-status')).toContainText(/received/i);
  await expect(page.locator('#form-status')).not.toContainText(/with Amayesing/i);
  await expect(page.locator('#estimate-form')).toBeHidden();
});

test('opening ?submitted=1 does not hide the form or claim a message was sent', async ({ page }) => {
  await open(page, '/?submitted=1');
  await expect(page.locator('#estimate-form')).toBeVisible();
  await expect(page.locator('#form-status')).not.toContainText(/your message was sent/i);
});

test.describe('scripts off', () => {
  test.use({ javaScriptEnabled: false });
  test('still requires a usable phone number', async ({ page }) => {
    const posts = await open(page);
    await fill(page);
    await send(page);
    await page.waitForTimeout(400);
    expect(posts).toHaveLength(0);
    await expect(page.locator('noscript')).toHaveCount(1);
  });
});

for (const width of [320, 390, 768, 1366]) {
  test(`layout and photos at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 800 ? 780 : 768 });
    await open(page);
    await page.evaluate(async () => {
      for (const i of document.images) { i.loading = 'eager'; await i.decode().catch(() => {}); }
      await document.fonts.ready;
    });
    await page.screenshot({ path: `shots/${width}-fold.png` });
    await page.screenshot({ path: `shots/${width}-full.png`, fullPage: true });
    const r = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      cta: document.querySelector('.header__cta').getBoundingClientRect().right - innerWidth,
      broken: [...document.images].filter(i => !i.naturalWidth).map(i => i.src),
      srcs: [...document.images].map(i => i.getAttribute('src')).join(' '),
    }));
    expect.soft(r.broken).toEqual([]);
    expect.soft(r.over).toBeLessThanOrEqual(0);
    expect.soft(r.cta).toBeLessThanOrEqual(0);
    expect.soft(r.srcs).not.toMatch(/tile-2-2532128636|4030075|11806489/);
  });
}
