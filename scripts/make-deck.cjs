// This file is part of ReplayPatch.
// SPDX-License-Identifier: Apache-2.0
//
// Render the Wave 3 slide deck to PDF with the bundled Playwright Chromium.

const path = require('path');
const { chromium } = require('playwright');

async function main() {
  const html = path.resolve(__dirname, '..', 'deck', 'index.html');
  const pdf = path.resolve(__dirname, '..', 'deck', 'replaypatch-wave3.pdf');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(`file://${html}`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({
      path: pdf,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    console.log(pdf);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
