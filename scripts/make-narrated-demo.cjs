// This file is part of ReplayPatch.
// SPDX-License-Identifier: Apache-2.0
//
// Record a narrated walkthrough of every Wave 3 console action.
//
// The narration is generated locally with Kokoro TTS through `hyperframes tts`
// (no account, no network service). Each console scene is held for exactly the
// duration of its narration segment, and the audio is placed on the timeline at
// the measured start of that scene, so voice and picture stay in sync.
//
// Usage:
//   npm run dev
//   node scripts/make-narrated-demo.cjs [base-url]

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const BASE = process.argv[2] || process.env.REPLAYPATCH_URL || 'http://localhost:3001';
const SCRIPT_FILE = path.join(ROOT, 'demo', 'narration', 'script.json');
const SEG_DIR = path.join(ROOT, 'demo', 'narration', 'segments');
const RAW_DIR = path.join(ROOT, 'demo', 'narration', 'raw');
const VOICE_WAV = path.join(ROOT, 'demo', 'narration', 'voiceover.wav');
const OUT_MP4 = path.join(ROOT, 'demo', 'wave3-narrated-walkthrough.mp4');
const CARD = pathToFileURL(path.join(ROOT, 'demo', 'reel-card.html')).href;
const HF_BIN = path.join(ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');

function resetDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function run(cmd, args, options = {}) {
  return execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8', ...options });
}

// Call the locally installed hyperframes CLI directly with Node. This avoids
// the Windows npx.cmd shim, which mangles arguments containing spaces.
function runTts(args) {
  return execFileSync(process.execPath, [HF_BIN, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
}

function seconds(file) {
  const out = run('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=nw=1:nk=1', file,
  ]).trim();
  const value = Number.parseFloat(out);
  if (!Number.isFinite(value)) throw new Error(`Could not read duration of ${file}`);
  return value;
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function generateVoice(script) {
  fs.mkdirSync(SEG_DIR, { recursive: true });
  return script.segments.map((segment) => {
    const wav = path.join(SEG_DIR, `${segment.id}.wav`);
    const cached = fs.existsSync(wav) && fs.statSync(wav).size > 4096;
    if (!cached) {
      let lastError;
      for (let attempt = 1; attempt <= 4; attempt += 1) {
        try {
          runTts([
            'tts', segment.text,
            '-o', wav,
            '-v', script.voice,
            '-s', String(script.speed),
            '--json',
          ]);
          lastError = undefined;
          break;
        } catch (error) {
          lastError = error;
          sleep(1200 * attempt);
        }
      }
      if (lastError) throw lastError;
    }
    const duration = seconds(wav);
    console.log(`  voice ${segment.id}: ${duration.toFixed(2)}s -> ${path.basename(wav)}`);
    return { ...segment, wav, duration };
  });
}

async function setLabel(page, text) {
  await page.evaluate((label) => {
    let el = document.getElementById('narration-label');
    if (!el) {
      el = document.createElement('div');
      el.id = 'narration-label';
      el.style.cssText = [
        'position:fixed', 'left:24px', 'bottom:24px', 'z-index:99999',
        'max-width:74vw', 'padding:12px 18px', 'border-radius:10px',
        'border:1px solid rgba(255,157,77,.45)', 'background:rgba(6,7,11,.9)',
        'color:#ffc178', 'font:700 15px ui-monospace,"SF Mono",Menlo,Consolas,monospace',
        'letter-spacing:.07em', 'box-shadow:0 18px 42px -20px #000',
      ].join(';');
      document.body.appendChild(el);
    }
    el.textContent = label;
  }, text);
}

async function clearLabel(page) {
  await page.evaluate(() => document.getElementById('narration-label')?.remove());
}

async function waitText(page, text, timeout = 30000) {
  await page.waitForFunction(
    (needle) => document.body.innerText.includes(needle),
    text,
    { timeout },
  );
}

async function click(page, testId) {
  await page.click(`[data-testid="${testId}"]`);
}

async function main() {
  const script = JSON.parse(fs.readFileSync(SCRIPT_FILE, 'utf8'));
  console.log(`Generating ${script.segments.length} narration segments (${script.voice})...`);
  const voices = generateVoice(script);

  resetDir(RAW_DIR);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
    recordVideo: { dir: RAW_DIR, size: { width: 1280, height: 900 } },
  });
  const page = await context.newPage();
  const video = page.video();
  const t0 = Date.now();
  const marks = [];

  // Each scene starts when its action starts, then holds for the full
  // narration duration. Marks are measured against the video recording start.
  async function scene(index, label, action) {
    const startMs = Date.now() - t0;
    await setLabel(page, label);
    if (action) await action();
    const target = startMs + voices[index].duration * 1000;
    const remaining = target - (Date.now() - t0);
    if (remaining > 0) await page.waitForTimeout(remaining);
    marks.push({ id: voices[index].id, startMs, endMs: Date.now() - t0 });
  }

  const scrollScenarios = () => page.evaluate(() =>
    document.querySelector('.scenarios')?.scrollIntoView({ block: 'start' }));
  const scrollLedger = () => page.evaluate(() =>
    document.querySelector('.ledger')?.scrollIntoView({ block: 'center' }));
  const scrollLog = () => page.evaluate(() =>
    document.querySelector('.lower-grid')?.scrollIntoView({ block: 'center' }));
  const reset = async () => {
    await click(page, 'scenario-reset');
    await waitText(page, 'Genesis state created');
  };
  const resetAnd = async (button, expected) => {
    await reset();
    await scrollScenarios();
    await click(page, button);
    await waitText(page, expected);
  };

  try {
    await scene(0, '00 · REPLAYPATCH CONFIDENTIAL', async () => {
      await page.goto(`${CARD}?scene=intro`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await clearLabel(page);
    });

    await scene(1, '01 · THE CONSOLE', async () => {
      await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
      await waitText(page, 'Prove a QA run passed.');
      await waitText(page, 'Genesis state created');
      await scrollScenarios();
    });

    await scene(2, '02 · GENESIS · SEALED DOMAIN TAG + REVIEWER', async () => {
      await reset();
      await scrollLedger();
    });

    await scene(3, '03 · ATTEST · CREDENTIAL + NULLIFIER + COMMITMENT', async () => {
      await scrollScenarios();
      await click(page, 'scenario-proof');
      await waitText(page, 'PASS');
      await waitText(page, 'Scoped disclosure recorded');
      await scrollLedger();
    });

    await scene(4, '04 · VERIFY · HISTORICAL PROOF SURVIVES');
    await scrollLog();

    await scene(5, '05 · DISCLOSE · REPORTER-SCOPED ACCESS');

    await scene(6, '06 · REPLAY ATTACK · RP: recording already attested', async () => {
      await scrollScenarios();
      await click(page, 'scenario-replay');
      await waitText(page, 'Replay rejected by contract');
    });

    await scene(7, '07 · STRANGER · RP: reporter is not credentialed', async () => {
      await resetAnd('scenario-stranger', 'RP: reporter is not credentialed');
    });

    await scene(8, '08 · HISTORY · FIRST PROOF STILL VERIFIES', async () => {
      await resetAnd('scenario-history', 'Tampered proof rejected');
    });

    await scene(9, '09 · DISCLOSURE · RP: only the reporter may disclose', async () => {
      await resetAnd('scenario-disclosure', 'Unauthorised disclosure rejected');
    });

    await scene(10, '', async () => {
      await clearLabel(page);
      await page.goto(`${CARD}?scene=outro`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
    });

    await page.waitForTimeout(script.tailMs || 1200);
  } finally {
    await page.close();
    await video.saveAs(path.join(RAW_DIR, 'walkthrough.webm'));
    await context.close();
    await browser.close();
  }

  const total = Math.max(...marks.map((m) => m.endMs)) / 1000 + (script.tailMs || 1200) / 1000;
  console.log(`Recording ${total.toFixed(2)}s with ${marks.length} narrated scenes.`);

  // Place every narration file at the measured start of its scene.
  const inputs = voices.flatMap((v) => ['-i', v.wav]);
  const delays = voices.map((v, i) => {
    const ms = Math.round(marks[i].startMs);
    return `[${i}:a]adelay=${ms}|${ms}[a${i}]`;
  });
  const mixInputs = voices.map((_, i) => `[a${i}]`).join('');
  const filter = [
    ...delays,
    `${mixInputs}amix=inputs=${voices.length}:duration=longest:normalize=0,` +
      `loudnorm=I=-16:TP=-1.5:LRA=11,apad,atrim=duration=${total.toFixed(3)}[voice]`,
  ].join(';');
  run('ffmpeg', [
    '-y', ...inputs, '-filter_complex', filter, '-map', '[voice]',
    '-ar', '48000', '-ac', '2', VOICE_WAV,
  ], { stdio: 'pipe' });

  run('ffmpeg', [
    '-y', '-i', path.join(RAW_DIR, 'walkthrough.webm'), '-i', VOICE_WAV,
    '-t', total.toFixed(3),
    '-vf', 'fps=30,format=yuv420p',
    '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast',
    '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart',
    OUT_MP4,
  ], { stdio: 'pipe' });

  console.log(OUT_MP4);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
