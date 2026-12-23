const { test, expect } = require('@playwright/test');
// The owner's list, by text on 2026-12-22 19:55 UTC.
const open = async page => { await page.route(u => u.hostname !== '127.0.0.1', r => r.abort()); await page.goto('/'); };
const visible = page => page.evaluate(() => document.body.innerText);
const meta = page => page.evaluate(() => [document.title, ...[...document.querySelectorAll('meta[content]')].map(m => m.content)].join(' | '));

test('lists every service', async ({ page }) => {
  await open(page);
  const t = await page.locator('#service').innerText();
  for (const s of [/\bLVP\b/, /laminate/i, /carpet/i, /ceramic tile/i, /custom tile showers/i, /backsplashes/i]) expect.soft(t).toMatch(s);
  expect.soft(t).toMatch(/does not install hardwood/i);
});
test('lists every town on the page and in the description', async ({ page }) => {
  await open(page);
  const t = await visible(page), m = await meta(page);
  for (const s of ['Springfield', 'Rogersville', 'Ozark', 'Nixa', 'Republic', 'Willard']) { expect.soft(t).toContain(s); expect.soft(m).toContain(s); }
});
test('never mentions same-day work or an LLC, anywhere in the source', async ({ page }) => {
  await open(page);
  const h = await page.content();
  expect.soft(h).not.toMatch(/same[- ]day/i);
  expect.soft(h).not.toMatch(/\bLLC\b/i);
});
test('keeps free estimates', async ({ page }) => { await open(page); expect(await visible(page)).toMatch(/free estimates?/i); });
for (const [w, h] of [[320, 640], [390, 780], [1366, 768]])
  test(`phone number can be tapped on the first screen at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    const boxes = await page.evaluate(() => [...document.querySelectorAll('a[href="tel:+14172892405"]')].filter(a => a.offsetParent).map(a => { const r = a.getBoundingClientRect(); return { t: a.innerText, b: r.bottom, h: r.height, r: r.right }; }));
    expect(boxes.some(b => b.b <= h && b.r <= w && b.h >= 40 && b.t.includes('417-289-2405'))).toBe(true);
    await expect(page.locator('footer a[href="tel:+14172892405"]')).toBeVisible();
    await expect(page.locator('footer a[href="mailto:amayesingfloors@gmail.com"]')).toBeVisible();
  });
test('every link inside the page goes somewhere', async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].filter(a => !document.querySelector(a.getAttribute('href'))).map(a => a.outerHTML))).toEqual([]);
});
