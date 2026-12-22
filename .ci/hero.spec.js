const { test, expect } = require('@playwright/test');
for (const v of ['hero-a', 'hero-b']) for (const [w, h] of [[320, 640], [390, 780], [768, 1024], [1366, 768], [1920, 1000]])
  test(`${v} ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.route(u => u.hostname !== '127.0.0.1', r => r.abort());
    await page.goto(`/${v}.html`);
    await page.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; await i.decode().catch(() => {}); } await document.fonts.ready; });
    await page.screenshot({ path: `shots/${v}-${w}.png` });
    if (w === 1366) await page.screenshot({ path: `shots/${v}-full.png`, fullPage: true });
    const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, broken: [...document.images].filter(i => !i.naturalWidth).length, cta: document.querySelector('.hero .btn').getBoundingClientRect().bottom - innerHeight }));
    expect.soft(r.over).toBeLessThanOrEqual(0); expect.soft(r.broken).toBe(0); expect.soft(r.cta).toBeLessThanOrEqual(0);
  });
