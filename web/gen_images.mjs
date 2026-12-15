// 아이콘·OG·피처 그래픽을 헤드리스 크롬으로 찍는다: node web/gen_images.mjs
// 산출: web/static/icon-512.png, icon-maskable-512.png, icon-192.png, og.png, store/feature-1024x500.png
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
if (!CHROME) throw new Error('크롬을 못 찾음. CHROME 환경변수로 경로를 준다');
const page = pathToFileURL(path.join(here, 'static', '_gen.html')).href;
const jobs = [
  ['icon', 512, 512, 'static/icon-512.png'],
  ['maskable', 512, 512, 'static/icon-maskable-512.png'],
  ['icon192', 192, 192, 'static/icon-192.png'],
  ['og', 1200, 630, 'static/og.png'],
  ['feature', 1024, 500, '../store/feature-1024x500.png'],
];
for (const [k, w, h, out] of jobs) {
  const dst = path.resolve(here, out); fs.mkdirSync(path.dirname(dst), { recursive: true });
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${w},${h}`,
    '--virtual-time-budget=8000', `--screenshot=${dst}`, `${page}?k=${k}`], { stdio: 'ignore' });
  console.log(out, fs.statSync(dst).size, 'B');
}
