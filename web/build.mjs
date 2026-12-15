// app.html + core.js + game.js + sound.js + replays.js → dist/runaway.html, docs/app/ (Pages)
// build.py를 node로 옮긴 것. 파이썬 없이 돈다: node web/build.mjs
// 녹음 후보: web/sounds/<소리id>/<후보>[-번호].(mp3|m4a|ogg|wav). 주행에서 쓰는 소리(app.html SOUNDS_USED)만 배포한다
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

// 배포 주소. Pages 주소가 바뀌면 여기 한 줄만 고치면 된다 (공유 카드·OG·매니페스트가 모두 이걸 쓴다)
const SITE = 'https://cjsdudwls1.github.io/RUNA-WAY/';   // Pages 경로는 대소문자를 구분한다. 소문자는 404
// 방문자 수 확인용. goatcounter.com 무료 계정을 만들고 코드만 넣으면 켜진다. 비우면 아무것도 안 붙는다
const COUNTER = process.env.RW_COUNTER || '';

const here = path.dirname(fileURLToPath(import.meta.url));
const r = (n) => fs.readFileSync(path.join(here, n), 'utf8');
const sha1 = (b) => crypto.createHash('sha1').update(b).digest('hex').slice(0, 10);

const ids = [...r('sound.js').matchAll(/\{ id: '([a-z_]+)'/g)].map(m => m[1]);
const pools = Object.fromEntries([...(r('sound.js').match(/POOL = \{([^}]*)\}/) || ['', ''])[1].matchAll(/(\w+): '(\w+)'/g)].map(m => [m[1], m[2]]));
const usedM = r('app.html').match(/SOUNDS_USED = SND\.LIST\.filter\(x => \[([^\]]*)\]/);
if (!usedM) throw new Error('app.html에서 SOUNDS_USED 목록을 못 찾음');
const used = new Set([...usedM[1].matchAll(/'(\w+)'/g)].map(m => pools[m[1]] || m[1]));

const sd = path.join(here, 'sounds');
const sidx = {}, sfiles = [], sinfo = {};
const cpath = path.join(sd, 'credits.json');
const credits = fs.existsSync(cpath) ? Object.fromEntries(JSON.parse(fs.readFileSync(cpath, 'utf8')).map(c => [c.file, c])) : {};
const skipped = [];
for (const sid of fs.existsSync(sd) ? fs.readdirSync(sd).sort() : []) {
  if (!fs.statSync(path.join(sd, sid)).isDirectory()) continue;
  if (!ids.includes(sid)) { console.log('소리 폴더가 목록에 없음, 건너뜀:', sid); continue; }
  if (!used.has(sid)) { skipped.push(sid); continue; }
  for (const f of fs.readdirSync(path.join(sd, sid)).sort()) {
    const ext = path.extname(f).toLowerCase(), k = f.slice(0, -ext.length);
    if (!['.mp3', '.ogg', '.m4a', '.wav'].includes(ext)) continue;
    const cand = k.replace(/-\d+$/, ''), rel = sid + '/' + f;
    ((sidx[sid] ||= {})[cand] ||= []).push(rel); sfiles.push(rel);
    const c = credits[rel];
    if (c && !(sid + '/' + cand in sinfo)) sinfo[sid + '/' + cand] = (c.title || '').slice(0, 60) + (c.author && c.author !== '러너웨이' ? ' · ' + c.author.slice(0, 24) : '');
  }
}
const sver = sfiles.length ? sha1(Buffer.concat(sfiles.map(f => fs.readFileSync(path.join(sd, f))))) : '';
const soundsJs = 'const SOUND_INDEX = ' + JSON.stringify(sidx) + ', SOUND_INFO = ' + JSON.stringify(sinfo) + ', SOUND_VER = ' + JSON.stringify(sver) + ';\n';

// replace에 함수를 넘긴다. 문자열이면 소스 안의 $& 같은 패턴이 치환 규칙으로 읽힌다
const sub = (s, k, v) => s.split(k).join(v);
let html = r('app.html');
html = sub(html, '<!--SITE-->', SITE.replace('https://', '').replace(/\/$/, ''));
html = sub(html, '<!--CORE-->', r('core.js'));
html = sub(html, '<!--GAME-->', r('game.js'));
html = sub(html, '<!--SOUND-->', r('sound.js'));
html = sub(html, '<!--REPLAYS-->', r('replays.js'));
html = sub(html, '<!--SOUNDS-->', soundsJs);
fs.mkdirSync(path.join(here, 'dist'), { recursive: true });
const out = path.join(here, 'dist', 'runaway.html');
fs.writeFileSync(out, html);

const HEAD = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>러너웨이 · 뒤에서 쫓아오는 추격자</title>
<meta name="description" content="휘파람 부는 남자가 내가 정한 페이스로 뒤에서 쫓아온다. 발소리가 가까워지면 더 빨리. 잡히지 마라. 설치 없이 브라우저에서 바로.">
<meta name="theme-color" content="#0c0c0c">
<meta property="og:type" content="website">
<meta property="og:title" content="러너웨이 · 뒤에서 쫓아오는 추격자">
<meta property="og:description" content="이어폰을 끼고 뛰면 내 페이스로 쫓아오는 발소리가 들린다. 일반런, 빌드업, 인터벌. 잡히지 마라.">
<meta property="og:url" content="{SITE}">
<meta property="og:image" content="{SITE}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="러너웨이">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
{COUNTER}</head><body>`;

const pages = path.join(here, '..', 'docs', 'app'); fs.mkdirSync(pages, { recursive: true });
const cjs = COUNTER ? `<script data-goatcounter="https://${COUNTER}.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>\n` : '';
const head = sub(sub(HEAD, '{SITE}', SITE), '{COUNTER}', cjs);
fs.writeFileSync(path.join(pages, 'index.html'), head + html + '</body></html>');
// 예전 빌드 산출물(음성 팩, 동물 녹음 출처, 예전 음악)이 남지 않게
for (const old of ['voice', 'credits.html', 'music', 'icon-512.png.bak']) fs.rmSync(path.join(pages, old), { recursive: true, force: true });

const stat = path.join(here, 'static'), copied = [];
const buildId = sha1(html + sver);
for (const f of fs.existsSync(stat) ? fs.readdirSync(stat).sort() : []) {
  if (f.startsWith('_')) continue;
  const src = path.join(stat, f), dst = path.join(pages, f);
  if (fs.statSync(src).isDirectory()) { fs.rmSync(dst, { recursive: true, force: true }); fs.cpSync(src, dst, { recursive: true }); }
  else if (f === 'sw.js') fs.writeFileSync(dst, sub(sub(fs.readFileSync(src, 'utf8'), '<!--BUILD-->', buildId), '<!--SOUNDVER-->', sver));   // 빌드마다 캐시 이름이 바뀌어야 옛 버전이 남지 않는다
  else fs.copyFileSync(src, dst);
  copied.push(f);
}
const sp = path.join(pages, 'sounds'); fs.rmSync(sp, { recursive: true, force: true });
for (const f of sfiles) { fs.mkdirSync(path.dirname(path.join(sp, f)), { recursive: true }); fs.copyFileSync(path.join(sd, f), path.join(sp, f)); }
const bytes = sfiles.reduce((a, f) => a + fs.statSync(path.join(sd, f)).size, 0);
console.log('wrote', path.relative(process.cwd(), out), Math.round(Buffer.byteLength(html) / 1024), 'KB; 녹음', sfiles.length, '개', Math.round(bytes / 1024), 'KB, 후보',
  Object.values(sidx).reduce((a, v) => a + Object.keys(v).length, 0), '개', JSON.stringify(Object.fromEntries(Object.entries(sidx).map(([k, v]) => [k, Object.keys(v).length]))),
  '; 안 쓰는 소리 폴더 제외:', skipped.join(',') || '없음', '; pages: docs/app/index.html +', copied.join(','));
