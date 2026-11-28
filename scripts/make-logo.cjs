const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "logo");

const MARK =
  '<svg width="100%" height="100%" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffb547"/><stop offset="1" stop-color="#ff7a18"/></linearGradient></defs><rect x="2" y="2" width="116" height="116" rx="26" fill="url(#g)"/><path d="M30 62l20 20 40-44" stroke="#161006" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const ICON_HTML = `<!doctype html><html><body style="margin:0;background:transparent">${MARK}</body></html>`;

const LOCKUP_HTML = `<!doctype html><html><head><style>
  body{margin:0;background:transparent;display:flex;align-items:center;gap:26px;font-family:'Segoe UI',system-ui,sans-serif;}
  .mark{width:180px;height:180px;flex:none}
  .name{font-size:128px;font-weight:700;color:#ffffff;letter-spacing:-2px;display:flex}
  .name b{background:linear-gradient(135deg,#ffb547,#ff7a18);-webkit-background-clip:text;background-clip:text;color:transparent}
</style></head>
<body><div class="mark">${MARK.replace(/#161006/g, "#161006")}</div><div class="name">Replay<b>Patch</b></div></body></html>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // standalone SVG icon (idiomatic)
  fs.writeFileSync(
    path.join(OUT, "replaypatch-icon.svg"),
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffb547"/><stop offset="1" stop-color="#ff7a18"/></linearGradient></defs><rect x="2" y="2" width="116" height="116" rx="26" fill="url(#g)"/><path d="M30 62l20 20 40-44" stroke="#161006" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  );
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  await page.setContent(ICON_HTML);
  await page.screenshot({ path: path.join(OUT, "replaypatch-icon.png") });
  const lp = await browser.newPage({ viewport: { width: 1600, height: 360 }, deviceScaleFactor: 2 });
  await lp.setContent(LOCKUP_HTML);
  const box = await lp.locator("body").boundingBox();
  await lp.screenshot({ path: path.join(OUT, "replaypatch-lockup.png"), clip: box });
  await browser.close();
  console.log("logo assets written to " + OUT);
})();