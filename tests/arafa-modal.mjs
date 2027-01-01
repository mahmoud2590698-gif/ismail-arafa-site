import http from 'node:http';
import fs from 'node:fs';
import { chromium } from 'playwright';

const html = fs.readFileSync(new URL('../index.html', import.meta.url));
const server = http.createServer((req, res) => {
  if (req.url === '/' || req.url === '/index.html') {
    res.writeHead(200, {'content-type': 'text/html; charset=utf-8'});
    res.end(html);
    return;
  }
  res.writeHead(404);
  res.end();
});
await new Promise(resolve => server.listen(4177, '127.0.0.1', resolve));

const browser = await chromium.launch({headless: true});
try {
  for (const viewport of [{width: 390, height: 844}, {width: 1366, height: 820}]) {
    const page = await browser.newPage({viewport});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:4177/', {waitUntil: 'domcontentloaded'});
    const triggers = page.locator('[data-v],[data-l]');
    if (await triggers.count() < 1) throw new Error(`no media trigger at ${viewport.width}px`);
    if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) {
      throw new Error(`horizontal overflow at ${viewport.width}px`);
    }
    await triggers.first().click();
    const dialog = page.locator('[role="dialog"]');
    if (!await dialog.isVisible()) throw new Error(`dialog did not open at ${viewport.width}px`);
    if (await dialog.getAttribute('aria-describedby') !== 'ovlSrc') throw new Error('dialog source description missing');
    if (await page.locator('#ovlClose').evaluate(el => document.activeElement !== el)) {
      throw new Error('initial focus did not move to close button');
    }
    await page.locator('#ovlEnd').focus();
    await page.keyboard.press('Tab');
    if (await page.locator('#ovlClose').evaluate(el => document.activeElement !== el)) {
      throw new Error('end focus guard did not wrap to close button');
    }
    await page.locator('#ovlStart').focus();
    await page.keyboard.press('Shift+Tab');
    if (!await page.locator('#ovlFrame iframe').evaluate(el => document.activeElement === el)) {
      throw new Error('start focus guard did not wrap to iframe');
    }
    await page.keyboard.press('Escape');
    if (await dialog.isVisible()) throw new Error('Escape did not close dialog');
    if (!await triggers.first().evaluate(el => document.activeElement === el)) {
      throw new Error('focus did not return to media trigger');
    }
    if (errors.length) throw new Error(`page errors at ${viewport.width}px: ${errors.join('; ')}`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log('Ismail Arafa modal focus checks passed at 390px and 1366px');
