# Wave 3 demos

## Narrated walkthrough (main submission video)

- `wave3-narrated-walkthrough.mp4` — **3:40**, 1280×900, H.264 + AAC voiceover.
  Eleven scenes explain every action: genesis, attest, historical verify, scoped
  disclosure, replay, uncredentialed reviewer, proof history and disclosure
  access. The voice names the exact contract assertions shown on screen.
- `narration/script.json` — the narration source (voice, speed, scene text).
- `narration/segments/`, `narration/voiceover.wav`, `narration/raw/` — generated
  intermediates, ignored by git.

Regenerate (needs Python 3 with `kokoro-onnx` + `soundfile`, installed locally):

```bash
npm run dev
# in another shell:
npm run demo:narrated
# or: node scripts/make-narrated-demo.cjs http://localhost:3001
```

The narration is generated on-device by Kokoro through the locally installed
`hyperframes` CLI — no account and no network TTS service. Each scene is held
for the measured length of its narration, and the audio is placed on the
timeline at the start of that scene, so the voice stays in sync with the picture.

## Test clip for visitors

`public/sample-bug-recording.mp4` is an 8.9-second bug recording served by the
app at `/sample-bug-recording.mp4`. The console's **Use sample bug clip** button
fetches and SHA-256 hashes it in the browser, so evaluators can attest real
evidence without supplying their own file. It is a copy of the Wave 2 bug demo,
promoted out of `legacy/wave2/` for the Wave 3 console.

## Short proof reel

- `wave3-proof-reel.mp4` — 42-second silent browser-session proof reel.
- `reel-card.html` — intro/outro cards used by both recorders.

```bash
node scripts/make-wave3-demo.cjs http://localhost:3001
```

That script drives the five live console scenarios and writes the matching
stills to `../wave3-gallery/`. It uses Playwright Chromium and `ffmpeg-static`;
no external recording service is involved.
