const { test, expect } = require('@playwright/test');
// Only what the owner has confirmed: wood-look ceramic tile, no hardwood, Springfield, free estimates, ask about same-day.
test('says nothing unconfirmed about how the work is done', async ({ page }) => {
  await page.route(u => u.hostname !== '127.0.0.1', r => r.abort());
  await page.goto('/');
  const text = await page.evaluate(() => document.body.textContent + [...document.images].map(i => i.alt).join(' '));
  expect.soft(text).not.toMatch(/thinset|spacers?\b|levelled|bedded|combed|set, spaced|cut at walls|joints are grouted|set into mortar|plank by plank/i);
  expect.soft(text).toMatch(/does not install hardwood/i);
  expect.soft(text).toMatch(/Estimates are free/);
});
test('How it works shows wood-look tile, not the stone-look photo', async ({ page }) => {
  await page.route(u => u.hostname !== '127.0.0.1', r => r.abort());
  await page.goto('/');
  const img = page.locator('.process__figure img');
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate(i => i.naturalWidth)).toBeGreaterThan(300);
  expect.soft(await img.getAttribute('src')).not.toMatch(/11806490/);
  expect.soft(await img.getAttribute('alt')).toMatch(/wood-look/i);
});
test('a mid-size phone downloads a light hero photo', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true });
  const page = await c.newPage(); const got = [];
  page.on('response', r => { if (/wood-look-(planks|room)/.test(r.url())) got.push(r.url().split('/').pop()); });
  await page.route(u => u.hostname !== '127.0.0.1', r => r.abort());
  await page.goto('/'); await page.waitForTimeout(500);
  expect([...new Set(got)]).toEqual([expect.stringMatching(/planks-\w+-1200\.webp$/)]);
  await c.close();
});
