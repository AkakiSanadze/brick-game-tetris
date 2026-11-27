const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function findChromePath() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = [
    '/home/akaki/.local/bin/google-chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  try {
    return execSync('which google-chrome || which chromium || which chromium-browser', { encoding: 'utf8' }).trim();
  } catch (e) {
    throw new Error('Chrome/Chromium binary not found. Set CHROME_PATH env variable.');
  }
}

const CHROME_PATH = findChromePath();
const ICONS_DIR = __dirname;

const htmlTemplate = (size, isMaskable = false) => `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: ${size}px;
    height: ${size}px;
    background: ${isMaskable ? '#dcb83a' : 'transparent'};
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    overflow: hidden;
  }
  .case {
    width: ${isMaskable ? size : Math.round(size * 0.94)}px;
    height: ${isMaskable ? size : Math.round(size * 0.94)}px;
    background: linear-gradient(145deg, #ebd05b 0%, #dcb83a 45%, #be9522 100%);
    border-radius: ${isMaskable ? 0 : Math.round(size * 0.16)}px;
    box-shadow: ${isMaskable ? 'none' : 'inset 0 2px 4px rgba(255,255,255,0.4), inset 0 -4px 8px rgba(0,0,0,0.3)'};
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: ${Math.round(size * (isMaskable ? 0.14 : 0.06))}px;
  }
  .bezel {
    width: 100%;
    height: 100%;
    background: #1a1a18;
    border-radius: ${Math.round(size * 0.08)}px;
    padding: ${Math.round(size * 0.05)}px;
    display: flex;
    flex-direction: column;
    align-items: center;
    box-shadow: inset 0 4px 10px rgba(0,0,0,0.8), 0 2px 4px rgba(255,255,255,0.2);
  }
  .lcd {
    width: 100%;
    height: 100%;
    background: #98a483;
    border-radius: ${Math.round(size * 0.04)}px;
    box-shadow: inset 0 0 16px rgba(0,0,0,0.4);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-around;
    padding: ${Math.round(size * 0.04)}px;
    position: relative;
  }
  .title {
    font-size: ${Math.round(size * (isMaskable ? 0.05 : 0.06))}px;
    font-weight: 900;
    letter-spacing: 2px;
    color: #181b13;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    grid-template-rows: repeat(4, 1fr);
    gap: ${Math.max(2, Math.round(size * 0.015))}px;
    width: ${Math.round(size * (isMaskable ? 0.34 : 0.42))}px;
    height: ${Math.round(size * (isMaskable ? 0.34 : 0.42))}px;
  }
  .cell {
    background: transparent;
    border: ${Math.max(1, Math.round(size * 0.006))}px solid rgba(24,27,19,0.18);
  }
  .brick {
    background: #181b13;
    border: ${Math.max(2, Math.round(size * 0.012))}px solid #181b13;
    box-shadow: inset 0 0 0 ${Math.max(1, Math.round(size * 0.008))}px #98a483;
  }
  .sub {
    font-size: ${Math.round(size * (isMaskable ? 0.035 : 0.04))}px;
    font-weight: 700;
    color: #181b13;
    letter-spacing: 1px;
  }
</style>
</head>
<body>
  <div class="case">
    <div class="bezel">
      <div class="lcd">
        <div class="title">BRICK GAME</div>
        <div class="grid">
          <div class="cell"></div>
          <div class="cell brick"></div>
          <div class="cell"></div>
          <div class="cell"></div>

          <div class="cell brick"></div>
          <div class="cell brick"></div>
          <div class="cell brick"></div>
          <div class="cell"></div>

          <div class="cell"></div>
          <div class="cell"></div>
          <div class="cell"></div>
          <div class="cell"></div>

          <div class="cell brick"></div>
          <div class="cell brick"></div>
          <div class="cell brick"></div>
          <div class="cell brick"></div>
        </div>
        <div class="sub">9999 IN 1</div>
      </div>
    </div>
  </div>
</body>
</html>`;

const targets = [
  { name: 'icon-512.png', size: 512, maskable: false },
  { name: 'icon-maskable-512.png', size: 512, maskable: true },
  { name: 'icon-192.png', size: 192, maskable: false },
  { name: 'apple-touch-icon.png', size: 180, maskable: false },
];

targets.forEach(({ name, size, maskable }) => {
  const tmpHtml = path.join(ICONS_DIR, `tmp-${name}.html`);
  const outPng = path.join(ICONS_DIR, name);
  fs.writeFileSync(tmpHtml, htmlTemplate(size, maskable));
  try {
    execSync(`"${CHROME_PATH}" --headless --disable-gpu --default-background-color=00000000 --screenshot="${outPng}" --window-size=${size},${size} "${tmpHtml}"`, { stdio: 'pipe' });
    console.log(`Generated ${name} (${size}x${size}, maskable=${maskable})`);
  } finally {
    if (fs.existsSync(tmpHtml)) fs.unlinkSync(tmpHtml);
  }
});
