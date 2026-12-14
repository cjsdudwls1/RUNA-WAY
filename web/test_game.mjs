// 규칙 시험. 실행: node web/test_game.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const G = require('./game.js');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'OK   ' : 'FAIL ') + msg); if (!ok) fails++; };

/** speed(t) km/h로 달리는 가상 러너. 끝날 때까지 돌리고 사건을 모은다 */
function sim(cfg, speed, opt = {}) {
  const p = G.plan(cfg), g = new G.Game(p), ev = [...g.ready()];
  let d = 0, t = 0; const snaps = [];
  while (!g.done && t < (opt.maxT || 20000)) {
    const kmh = speed(t, g); t++;
    const ok = !(opt.lost && opt.lost(t));
    if (ok) d += kmh / 3.6;
    const r = g.tick({ distCm: Math.round(d * 100), speedCms: ok ? Math.round(kmh / 0.036) : 0, accM: 8, ok }, false);
    ev.push(...r.ev); snaps.push(r.snap);
  }
  return { g, ev, snaps, types: ev.map(e => e.type), fin: ev.find(e => e.type === 'finish') };
}

// 1) 일반런. 느리면 잡힌다. 출발 간격 40m, 잡히면 55m 뒤로
{
  const r = sim({ type: 'normal', distM: 1000, pace: 360 }, () => 9);
  const go = r.ev.find(e => e.type === 'go');
  check(r.types.slice(0, 5).join(',') === 'ready,count,count,count,go', '출발 순서 ready → 3,2,1 → go ' + r.types.slice(0, 5).join(','));
  check(go.headM === G.C.HEAD_M, `출발 간격 ${go.headM}m`);
  check(r.g.caught >= 1 && r.types.includes('caught'), `느리면 잡힘 ${r.g.caught}회`);
  const after = r.snaps[r.snaps.findIndex((s, i) => i > 0 && s.caught > r.snaps[i - 1].caught)];
  check(after && Math.abs(after.gap - G.C.RESPAWN_M) < 0.1, `잡히면 ${G.C.RESPAWN_M}m 뒤로 (${after && after.gap.toFixed(1)}m)`);
  const fast = sim({ type: 'normal', distM: 1000, pace: 360 }, () => 11);
  check(fast.g.caught === 0 && fast.fin && !fast.fin.quit, '빠르면 안 잡힌다');
  const minGap = Math.min(...fast.snaps.filter(s => s.phase === 'run').map(s => s.gap));
  check(minGap > 5, `빠를 때도 첫 돌진에 겁은 준다. 최소 거리 ${minGap.toFixed(1)}m`);
}
// 2) 빌드업 5km 6:30 → 5:00. 설정 시간 28분 45초, 추격자는 점점 빨라진다
{
  const cfg = { type: 'build', distM: 5000, p0: 390, p1: 300 };
  check(G.planTimeS(G.plan(cfg).sets[0]) === 1725, '빌드업 설정 시간 1725초');
  const r = sim(cfg, () => 3600 / 330);
  const run = r.snaps.filter(s => s.phase === 'run');
  check(run[10].oppPace > run[run.length - 10].oppPace + 60, `추격자 페이스 ${run[10].oppPace.toFixed(0)} → ${run[run.length - 10].oppPace.toFixed(0)}`);
  check(r.fin && !r.fin.quit, '빌드업 완주');
}
// 3) 인터벌 200m × 3, 4:00, 회복 30초. 회복 중엔 추격자 없음, 세트마다 다시 출발 간격
{
  const r = sim({ type: 'interval', setM: 200, sets: 3, ipace: 240, restS: 30 }, (t, g) => (g.phase === 'rest' ? 5 : 16));
  check(r.ev.filter(e => e.type === 'setEnd').length === 3 && r.ev.filter(e => e.type === 'go').length === 3, '인터벌 3세트, 출발 3번');
  check(r.types.filter(x => x === 'rest').length === 2, '회복 2번');
  check(r.types.includes('setSoon') && r.types.includes('restSoon'), '다음 세트 예고, 회복 끝 알림');
  const rest = r.snaps.filter(s => s.phase === 'rest');
  check(rest.length > 0 && rest.every(s => s.gap === 0), '회복 중 추격자 없음');
  const restLen = r.snaps.filter(s => s.phase === 'rest' || s.phase === 'count').length;
  check(restLen >= 60 && restLen <= 66, `회복+카운트 총 ${restLen}초`);
  const slow = sim({ type: 'interval', setM: 400, sets: 2, ipace: 270, restS: 20 }, (t, g) => (g.phase === 'rest' ? 4 : 10));
  check(slow.g.caught > 0 && slow.fin && slow.fin.results.every(x => x.caught >= 0), `느린 인터벌 잡힘 ${slow.g.caught}`);
}
// 4) 자동 일시정지: 멈추면 3초 뒤 추격자도 멈추고, 멈추기 시작한 자리로 되돌아간다
{
  const r = sim({ type: 'normal', distM: 1000, pace: 420 }, (t) => (t > 60 && t < 90 ? 0 : 8.6));
  check(r.types.includes('pause') && r.types.includes('resume'), '자동 일시정지/재개');
  const ps = r.snaps.filter(s => s.phase === 'run' && s.frozen);
  check(ps.length >= 24 && ps.length <= 30, `동결 ${ps.length}초`);
  const i0 = r.snaps.findIndex(s => s.frozen), before = r.snaps[i0 - 3];
  check(before && Math.abs(r.snaps[i0].gap - before.gap) <= 0.01 + 1000 / 420 * 0.3, `멈춘 비용 되돌림 (거리 ${before.gap.toFixed(1)} → ${r.snaps[i0].gap.toFixed(1)}m)`);
  check(ps.every(s => Math.abs(s.gap - ps[0].gap) < 0.01), '동결 중 거리 그대로');
  // 다시 뛰기 시작한 3초는 손해 없음
  const j = r.snaps.findIndex((s, k) => k > i0 && !s.frozen && s.phase === 'run');
  check(j > 0 && r.snaps[j + 2].gap >= ps[ps.length - 1].gap - 0.01, `재출발 유예 (${ps[ps.length - 1].gap.toFixed(1)} → ${r.snaps[j + 2].gap.toFixed(1)}m)`);
}
// 5) GPS 끊김: 추격자 정지
{
  const r = sim({ type: 'normal', distM: 1000, pace: 360 }, () => 10, { lost: (t) => t > 50 && t < 70 });
  check(r.types.includes('gpsLost') && r.types.includes('gpsBack'), 'GPS 끊김/복귀');
}
// 6) 중도 종료
{
  const p = G.plan({ type: 'normal', distM: 5000, pace: 360 }), g = new G.Game(p); g.ready();
  for (let i = 0; i < 30; i++) g.tick({ distCm: i * 280, speedCms: 280, accM: 5, ok: true });
  const e = g.stop();
  check(e[0].type === 'finish' && e[0].quit, '중도 종료 → quit');
}
// 7) 돌진: 설정 페이스 그대로 뛰면 거리가 출렁인다. 평균은 설정 페이스, 잡히지는 않는다. 매번 가까이 온다
{
  for (const seed of [1, 2, 3]) {
    const r = sim({ type: 'normal', distM: 5000, pace: 360, seed }, () => 10);
    const run = r.snaps.filter(s => s.phase === 'run'), gaps = run.map(s => s.gap);
    const lo = Math.min(...gaps), hi = Math.max(...gaps);
    check(r.g.caught === 0 && r.g.escapes === 0, `시드 ${seed}: 설정 페이스면 안 잡히고 못 따돌린다`);
    check(lo > 5 && lo < 22 && hi > 50 && hi < 75, `시드 ${seed}: 거리 출렁임 ${lo.toFixed(1)} ~ ${hi.toFixed(1)}m`);
    const avgV = (run[run.length - 1].opp - run[0].opp) / (run.length - 1);
    check(Math.abs(avgV - 1000 / 360) < 0.03, `시드 ${seed}: 평균 속도 ${avgV.toFixed(3)} = 설정 ${(1000 / 360).toFixed(3)}m/s`);
  }
  const a = sim({ type: 'normal', distM: 2000, pace: 360, seed: 1 }, () => 10), b = sim({ type: 'normal', distM: 2000, pace: 360, seed: 2 }, () => 10);
  const sa = a.snaps.map(s => s.surge).join(), sb = b.snaps.map(s => s.surge).join();
  check(sa !== sb, '시드가 다르면 돌진 시점이 다르다');
  const slow = sim({ type: 'normal', distM: 2000, pace: 360 }, () => 9.2);
  check(slow.g.caught > 0, `조금 느리면 잡힌다 ${slow.g.caught}회`);
}
// 8) 빠른 페이스(3:00/km)도 평균은 설정 페이스. 돌진 상한에 걸리면 처짐을 줄인다
{
  const r = sim({ type: 'normal', distM: 5000, pace: 180 }, () => 20);
  const run = r.snaps.filter(s => s.phase === 'run'), avgV = (run[run.length - 1].opp - run[0].opp) / (run.length - 1);
  check(Math.abs(avgV - 1000 / 180) < 0.05, `3:00 평균 ${avgV.toFixed(3)} = 설정 ${(1000 / 180).toFixed(3)}m/s`);
}
// 9) 따돌림: 75m를 3초 넘게 벌리면 escape, 15초 뒤 30m 뒤에서 다시 찾아낸다
{
  const r = sim({ type: 'normal', distM: 3000, pace: 360 }, () => 14);
  const e = r.ev.find(x => x.type === 'escape'), back = r.ev.find(x => x.type === 'respawn');
  check(e && back, `따돌림 ${r.g.escapes}회, 다시 찾아냄`);
  const k = r.snaps.findIndex(s => s.gone > 0), k2 = r.snaps.findIndex((s, i) => i > k && s.gone === 0);
  check(k2 - k === G.C.LOST_S && Math.abs(r.snaps[k2].gap - G.C.FOUND_M) < 15, `놓친 ${k2 - k}초 뒤 ${r.snaps[k2].gap.toFixed(1)}m`);
}
// 10) 회피: 돌진 중 1.15배로 4초 버티면 돌진이 꺾인다
{
  const base = 1000 / 360 * 3.6;
  const r = sim({ type: 'normal', distM: 3000, pace: 360 }, (t, g) => g.surge ? base * 1.3 : base);
  check(r.g.dodges > 0 && r.types.includes('dodge'), `회피 ${r.g.dodges}회`);
}
// 11) 일시정지 중 이동은 거리에 안 들어간다
{
  const p = G.plan({ type: 'normal', distM: 1000, pace: 360 }), g = new G.Game(p); g.ready();
  let d = 0; for (let t = 0; t < 400; t++) { d += 2.5; g.tick({ distCm: Math.round(d * 100), speedCms: 250, accM: 5, ok: true }, t > 20); }
  check(g.me < 60 && !g.done, `일시정지 중 300초 이동해도 기록 거리 ${g.me.toFixed(0)}m`);
}
// 12) 아슬아슬: 3% 느리면 10m 안까지 왔다가 벗어나는 돌진이 생긴다
{
  const r = sim({ type: 'normal', distM: 5000, pace: 360 }, () => 10 * 0.97);
  check(r.g.nearMiss > 0 && r.fin.nearMiss === r.g.nearMiss, `아슬아슬 ${r.g.nearMiss}회`);
}
// 13) 리뷰 회귀(2026-12-14 2차)
{
  // 아주 느린 목표(15:00/km)에서 초속 0.95m로 걸어도 완주한다
  const w = sim({ type: 'normal', distM: 1000, pace: 900 }, () => 3.42, { maxT: 3000 });
  check(w.g.done && !w.g.quit, `15:00 목표 걷기 완주 (${w.g.done}, ${w.g.t}초)`);
  // 7:30 목표, 4분 달리기 1분 걷기(시속 5km): 걷는 동안 거리가 쌓이고 걷기 때문에 잡히지 않는다
  for (const seed of [1, 2, 3]) {
    const r = sim({ type: 'normal', distM: 4000, pace: 450, seed }, (t) => (t % 300 >= 240 ? 5 : 8.2), { maxT: 4000 });
    check(r.g.done && r.g.caught <= 2, `시드 ${seed}: 달리기·걷기 잡힘 ${r.g.caught}`);
  }
  // 추격자가 가까울 때 멈추면 판정 전에 잡히지 않는다
  let bad = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const p = G.plan({ type: 'normal', distM: 5000, pace: 360, seed }), g = new G.Game(p); g.ready();
    let d = 0, stopAt = -1, c0 = 0;
    for (let t = 0; t < 1500 && !g.done; t++) {
      const snap = g.snap(false, false), close = g.phase === 'run' && snap.gap < 8 && snap.gap > 2;
      if (stopAt < 0 && close && t > 100) { stopAt = t; c0 = g.caught; }
      const v = stopAt >= 0 && t < stopAt + 20 ? 0 : 2.6;
      d += v; g.tick({ distCm: Math.round(d * 100), speedCms: Math.round(v * 100), accM: 8, ok: true }, false);
      if (stopAt >= 0 && t === stopAt + 19) { if (g.caught > c0) bad++; break; }
    }
  }
  check(bad === 0, `가까울 때 멈춤 → 잡힘 ${bad}/30`);
  // 버틴 돌진은 돌진 수를 넘지 않고, 안 잡혔으면 전부 버팀
  let over = 0, miss = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const r = sim({ type: 'normal', distM: 3000, pace: 360, seed }, (t) => (t % 97 < 12 ? 0 : t % 200 < 40 ? 13 : 10));
    const s = r.fin; if (s.survived > s.surges) over++; if (s.caught === 0 && s.survived !== s.surges) miss++;
  }
  check(over === 0 && miss === 0, `버틴 돌진 ≤ 돌진 (넘침 ${over}, 안 잡혔는데 모자람 ${miss})`);
  // 따돌린 뒤 설정 페이스로 돌아와도 잡히지 않는다
  let caughtBack = 0;
  for (let seed = 1; seed <= 30; seed++) {
    for (const pace of [240, 285, 360]) {
      const v = 3600 / pace;
      const r = sim({ type: 'normal', distM: 6000, pace, seed }, (t, g) => (g.escapes === 0 ? v * 1.35 : v), { maxT: 3000 });
      const k = r.ev.findIndex(e => e.type === 'respawn');
      if (k >= 0 && r.ev.slice(k, k + 40).some(e => e.type === 'caught')) caughtBack++;
    }
  }
  check(caughtBack === 0, `따돌린 뒤 설정 페이스 → 잡힘 ${caughtBack}/90`);
  // 정확히 1.15배로 5초 뛰면 회피된다(반올림 경계)
  let dodged = 0, tried = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const p = G.plan({ type: 'normal', distM: 5000, pace: 360, seed }), g = new G.Game(p); g.ready();
    let d = 0, on = 0;
    for (let t = 0; t < 600 && !g.done; t++) {
      const v = on > 0 ? 1000 / 360 * 1.15 : 1000 / 360; if (on > 0) on--;
      d += v; const r = g.tick({ distCm: Math.round(d * 100), speedCms: Math.round(v * 100), accM: 8, ok: true }, false);
      if (r.ev.some(e => e.type === 'surgeSoon')) { on = 10; tried++; }
      dodged += r.ev.filter(e => e.type === 'dodge').length;
    }
  }
  check(tried > 0 && dodged / tried > 0.8, `1.15배 회피 ${dodged}/${tried}`);
  // 인터벌 400m: 5% 느리면 잡힌다. 설정 페이스면 안 잡힌다
  const iv = (k) => sim({ type: 'interval', setM: 400, sets: 6, ipace: 230, restS: 90 }, (t, g) => (g.phase === 'rest' ? 5 : 3600 / 230 / k));
  const ivSlow = iv(1.05), ivOk = iv(1.0);
  check(ivSlow.g.caught >= 2 && ivOk.g.caught === 0, `인터벌 400m 5% 느림 ${ivSlow.g.caught}회, 설정 페이스 ${ivOk.g.caught}회`);
  // 첫 돌진은 45초 뒤(일반런)
  const first = sim({ type: 'normal', distM: 2000, pace: 360 }, () => 10);
  const goI = first.ev.findIndex(e => e.type === 'go'), sI = first.ev.findIndex(e => e.type === 'surge');
  const tGo = first.snaps.findIndex(s => s.phase === 'run'), tS = first.snaps.findIndex(s => s.surge);
  check(goI >= 0 && sI > goI && tS - tGo >= 44, `첫 돌진까지 ${tS - tGo}초`);
}
process.exit(fails ? 1 : 0);
