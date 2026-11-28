# Wave 3 proof reel

- `wave3-proof-reel.mp4` — 42-second browser-session proof reel (1280×900, H.264).
- `reel-card.html` — intro/outro cards used by the recorder.
- `raw/` — temporary Playwright WebM capture, ignored by git.

Regenerate from a running dev/production server:

```bash
npm run dev
# in another shell:
node scripts/make-wave3-demo.cjs http://localhost:3001
```

The script drives the five live console scenarios and writes the matching
stills to `../wave3-gallery/`. It uses the bundled Playwright Chromium and
`ffmpeg-static`; no external recording service is involved.
