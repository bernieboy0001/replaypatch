// This file is part of ReplayPatch.
// SPDX-License-Identifier: Apache-2.0
//
// Record the Wave 3 proof reel from the live console, export gallery stills,
// and convert the browser capture to a 42-second MP4.
//
// Usage: npm run dev   (or start a production server)
//        node scripts/make-wave3-demo.cjs [base-url]

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const ffmpeg = require('ffmpeg-static');

const ROOT = path.resolve(__dirname, '..');
const BASE = process.argv[2] || process.env.REPLAYPATCH_URL || 'http://localhost:3001';
const RAW_DIR = path.join(ROOT, 'demo', 'raw');
const RAW_WEBM = path.join(RAW_DIR, 'wave3-proof-reel.webm');
const OUT_MP4 = path.join(ROOT, 'demo', 'wave3-proof-reel.mp4');
const GALLERY = path.join(ROOT, 'wave3-gallery');
const CARD = pathToFileURL(path.join(ROOT, 'demo', 'reel-card.html')).href;

function resetDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

async function setLabel(page, text) {
  await page.evaluate((label) => {
    let el = document.getElementById('proof-reel-label');
    if (!el) {
      el = document.createElement('div');
      el.id = 'proof-reel-label';
      el.style.cssText = [
        'position:fixed',
        'left:24px',
        'bottom:24px',
        'z-index:99999',
        'max-width:70vw',
        'padding:11px 16px',
        'border-radius:10px',
        'border:1px solid rgba(255,157,77,.4)',
        'background:rgba(6,7,11,.88)',
        'color:#ffc178',
        'font:700 14px ui-monospace,"SF Mono",Menlo,Consolas,monospace',
        'letter-spacing:.08em',
        'box-shadow:0 18px 40px -20px #000',
      ].join(';');
      document.body.appendChild(el);
    }
    el.textContent = label;
  }, text);
}

async function clearLabel(page) {
  await page.evaluate(() => document.getElementById('proof-reel-label')?.remove());
}

async function waitText(page, text, timeout = 30000) {
  await page.waitForFunction(
    (needle) => document.body.innerText.includes(needle),
    text,
    { timeout },
  );
}

async function shot(page, name, fullPage = true) {
  await clearLabel(page);
  await page.screenshot({ path: path.join(GALLERY, name), fullPage });
}

async function click(page, testId) {
  await page.click(`[data-testid="${testId}"]`);
}

async function main() {
  resetDir(RAW_DIR);
  fs.mkdirSync(GALLERY, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
    recordVideo: { dir: RAW_DIR, size: { width: 1280, height: 900 } },
  });
  const page = await context.newPage();
  const video = page.video();

  try {
    // Intro card.
    await page.goto(`${CARD}?scene=intro`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(3400);

    // Live console.
    await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
    await waitText(page, 'Prove a QA run passed.');
    await waitText(page, 'Genesis state created');
    await shot(page, '1_hero.png', false);
    await setLabel(page, 'PRIVATE WITNESS · RECORDING HASHED IN BROWSER');
    await page.waitForTimeout(2600);

    await page.evaluate(() => document.querySelector('.scenarios')?.scrollIntoView({ block: 'start' }));
    await setLabel(page, 'SCENARIO 01 · FULL PROOF RUN');
    await click(page, 'scenario-proof');
    await waitText(page, 'Scoped disclosure recorded');
    await shot(page, '2_full-proof.png');
    await setLabel(page, 'SCENARIO 01 · COMMITMENT WRITTEN · VERDICT HIDDEN');
    await page.waitForTimeout(3400);

    await page.evaluate(() => document.querySelector('.scenarios')?.scrollIntoView({ block: 'start' }));
    await setLabel(page, 'SCENARIO 02 · REPLAY ATTACK');
    await click(page, 'scenario-replay');
    await waitText(page, 'Replay rejected by contract');
    await shot(page, '3_replay-rejected.png');
    await setLabel(page, 'SCENARIO 02 · NULLIFIER REJECTS DUPLICATE');
    await page.waitForTimeout(3000);

    await page.evaluate(() => document.querySelector('.scenarios')?.scrollIntoView({ block: 'start' }));
    await click(page, 'scenario-reset');
    await waitText(page, 'Genesis state created');
    await setLabel(page, 'SCENARIO 03 · UNCREDENTIALLED REVIEWER');
    await click(page, 'scenario-stranger');
    await waitText(page, 'RP: reporter is not credentialed');
    await shot(page, '4_uncredentialed.png');
    await setLabel(page, 'SCENARIO 03 · SET MEMBERSHIP REJECTS STRANGER');
    await page.waitForTimeout(3000);

    await page.evaluate(() => document.querySelector('.scenarios')?.scrollIntoView({ block: 'start' }));
    await click(page, 'scenario-reset');
    await waitText(page, 'Genesis state created');
    await setLabel(page, 'SCENARIO 04 · HISTORICAL VERIFY');
    await click(page, 'scenario-history');
    await waitText(page, 'Tampered proof rejected');
    await shot(page, '5_historical-verify.png');
    await setLabel(page, 'SCENARIO 04 · FIRST PROOF SURVIVES LATER RUNS');
    await page.waitForTimeout(3400);

    await page.evaluate(() => document.querySelector('.scenarios')?.scrollIntoView({ block: 'start' }));
    await click(page, 'scenario-reset');
    await waitText(page, 'Genesis state created');
    await setLabel(page, 'SCENARIO 05 · DISCLOSURE ACCESS');
    await click(page, 'scenario-disclosure');
    await waitText(page, 'Unauthorised disclosure rejected');
    await shot(page, '6_disclosure-access.png');
    await setLabel(page, 'SCENARIO 05 · ONLY REPORTER MAY DISCLOSE');
    await page.waitForTimeout(3000);

    // Outro card.
    await page.goto(`${CARD}?scene=outro`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(3800);
  } finally {
    await page.close();
    await video.saveAs(RAW_WEBM);
    await context.close();
    await browser.close();
  }

  execFileSync(
    ffmpeg,
    [
      '-y',
      '-i', RAW_WEBM,
      '-vf', 'fps=30,format=yuv420p,tpad=stop_mode=clone:stop_duration=60',
      '-t', '42',
      '-an',
      '-c:v', 'libx264',
      '-crf', '22',
      '-preset', 'veryfast',
      '-movflags', '+faststart',
      OUT_MP4,
    ],
    { stdio: 'inherit' },
  );

  console.log(OUT_MP4);
  console.log(path.join(GALLERY, '*.png'));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
