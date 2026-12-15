// 러너웨이 규칙. 추격자는 설정 페이스로 쫓아오는 가상 주자다
// 화면과 소리에서 떼어 두었다. node로 시험한다: node web/test_game.mjs
//
// 추격자 한 사람의 움직임 (2026-12-14 개편)
// - 출발 간격은 페이스와 상관없이 40m. 처음부터 발소리가 들린다
// - 사이클: 처짐 A초 → 돌진 S초 → 처짐 B초. A, S, 돌진 폭은 사이클마다 무작위라 패턴이 읽히지 않는다
// - 사이클 평균 속도는 정확히 설정 페이스. 설정 페이스대로 뛰면 매 사이클 약 7~25m까지 쫓기고 다시 물러난다
// - 돌진 2초 전 예고(surgeSoon). 앱이 소리·진동을 낸다
// - 돌진 중 내가 설정 속도의 1.15배로 5초 버티면 돌진이 꺾인다(회피). 대신 다음 돌진이 빨리 온다
// - 돌진에서 10m 안까지 왔다가 안 잡히면 아슬아슬
// - 75m를 3초 넘게 벌리면 따돌림. 추격자가 15초 동안 나를 놓쳤다가 40m 뒤에서 다시 찾아내 8초 뒤 돌진한다
// - 잡히면 55m 뒤로 물러나 다시 온다
// - 60m 밖이면 고무줄처럼 조금 빨라진다. 조금 빠른 주자도 소리 밖으로 사라지지 않는다
// - 걷기·정지(설정 속도의 70% 밑, 최대 초속 1.7m)가 3초면 자동 일시정지. 추격자는 내 걸음만큼만 따라와 거리가 그대로다
//   느려지기 시작한 순간의 거리로 되돌리고, 다시 뛰기 시작한 3초는 추격자가 나보다 빨리 오지 않는다. 신호등에서 손해가 없다
// - 첫 돌진은 몸이 풀린 뒤(일반런·빌드업 45~75초). 인터벌 짧은 세트는 출발 간격과 돌진 폭을 세트 길이에 맞춰 줄인다
const GAME = (() => {
  const C = {
    READY_S: 4,        // 위치를 잡고 출발 전 숨 고르기
    COUNT_S: 3,        // 3, 2, 1
    HEAD_M: 40,        // 출발 간격(m)
    RESPAWN_M: 55,     // 잡힌 뒤 다시 오는 거리(m). 숨 돌릴 틈
    FOUND_M: 40,       // 따돌린 뒤 다시 찾아냈을 때 거리(m). 55m로 늘리면 잘 반응하는 중급 주자의 20m 진입이 30분 12회 → 3회로 줄어 긴장이 꺼졌다(12-15 시뮬레이션)
    FOUND_A_S: 8,      // 다시 찾아낸 뒤 돌진까지. 보상은 놓친 시간(LOST_S)으로 준다
    QUICK_A_S: 8,      // 회피 뒤 다음 돌진까지
    WARM_DR_MS: 0.25,  // 첫 사이클 처짐 상한(초속 m). 몸 푸는 1분 동안 40m에서 75m로 멀어져 공짜 따돌림이 나던 문제
    WARM_A_S: [45, 75],// 첫 돌진까지(일반런·빌드업). 몸 풀 시간
    PAUSE_K: 0.7, PAUSE_MAX_CMS: 170,   // 설정 속도의 70%(최대 초속 1.7m) 밑이면 걷기·정지
    WALK_CMS: 50,      // 걷기로 치는 도플러 속도. 이보다 느린 이동은 GPS 표류로 보고 버린다
    GRACE_S: 3,        // 다시 뛰기 시작한 뒤 추격자가 나보다 빨리 오지 않는 시간
    PAUSE_AFTER_S: 3,  // 3초 넘게 멈추면 자동 일시정지. 추격자도 멈춘다. 신호등에서 무리하지 않게
    GATE_ACC_M: 30,    // GPS 정확도가 이보다 나쁘면 판정 동결(추격자도 멈춘다)
    GATE_BACK_M: 25,   // 동결 뒤 이보다 좋아져야 풀린다. 30m 경계에서 끊김·복귀가 매초 오가지 않게
    PACE_WIN_S: 15,    // 화면의 내 페이스 = 최근 15초 평균
    SET_SOON_S: 6,     // 인터벌: 회복이 6초 남으면 다음 세트 예고
    REST_SOON_S: 15,   // 인터벌: 회복이 15초 남으면 알림(회복이 25초 이상일 때만)
    LULL1_S: [8, 24], SURGE_S: [10, 15], LULL2_S: 18, GAIN_M: [38, 48],
    SURGE_SOON_S: 2,   // 돌진 2초 전 예고(사건만. 앱이 소리를 고른다)
    SURGE_MAX_MS: 7.0, SURGE_MAX_K: 1.3, // 돌진 상한 max(초속 7m, 설정 속도 1.3배). 상한에 걸리면 돌진 폭을 줄이고 처짐도 덜 처져 평균을 지킨다
    SLOW_MIN_K: 0.45,  // 처질 때도 설정 속도의 45% 밑으로는 안 느려진다
    RB_M: 60, RB_K: 0.02, RB_MAX: 1.0,       // 고무줄: 60m 밖 1m당 초속 0.02m, 최대 1m/s
    ESCAPE_M: 75, ESCAPE_HOLD_S: 3, LOST_S: 20,   // 따돌리면 20초 쉰다(예전 15초)
    DODGE_K: 1.15, DODGE_TOL_MS: 0.03, DODGE_HOLD_S: 5,
    NEAR_M: 10,        // 아슬아슬 기준
    HOT_M: 20,         // 화면 전체가 빨강
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** 시드 난수. 같은 시드면 같은 추격(시험, 재현). 앱은 주행마다 새 시드 */
  const rng = (seed) => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /** 설정 → 세트 목록. 일반런·빌드업은 세트 하나짜리 */
  function plan(cfg) {
    const one = (distM, p0, p1) => ({ distM, p0, p1 });
    let sets;
    if (cfg.type === 'build') sets = [one(cfg.distM, cfg.p0, cfg.p1)];
    else if (cfg.type === 'interval') sets = Array.from({ length: cfg.sets }, () => one(cfg.setM, cfg.ipace, cfg.ipace));
    else sets = [one(cfg.distM, cfg.pace, cfg.pace)];
    return { type: cfg.type, sets, restS: cfg.type === 'interval' ? cfg.restS : 0, seed: cfg.seed || 1 };
  }
  /** x m 지점의 목표 페이스(초/km). 빌드업은 거리에 따라 시작→종료 페이스로 곧게 빨라진다 */
  const paceAt = (seg, x) => seg.p0 + (seg.p1 - seg.p0) * clamp(x / seg.distM, 0, 1);
  /** 설정 페이스로 완주하는 시간(초). 페이스가 거리에 대해 직선이라 평균 페이스 × 거리 */
  const planTimeS = (seg) => seg.distM / 1000 * (seg.p0 + seg.p1) / 2;
  /** 세트 길이 배율. 인터벌 짧은 세트(2분 미만)는 출발 간격과 돌진 폭을 줄인다(하한 0.7) */
  const setK = (p, seg) => p.type === 'interval' ? clamp(seg.distM / 1000 * paceAt(seg, 0) / 120, 0.7, 1) : 1;
  const headM = (p) => C.HEAD_M * (p ? setK(p, p.sets[0]) : 1);
  /** 걷기·정지 기준 속도(cm/s) */
  const pauseCms = (base) => Math.min(C.PAUSE_MAX_CMS, C.PAUSE_K * base * 100);

  class Game {
    constructor(p) {
      this.p = p; this.R = rng(p.seed); this.phase = 'wait'; this.si = 0; this.t = 0; this.cd = 0; this.rest = 0;
      this.dist = null; this.me0 = 0; this.me = 0; this.opp = 0; this.setS = 0; this.v = 0;
      this.caught = 0; this.setCaught = 0; this.results = []; this.spd = []; this.adv = []; this.slow = 0; this.auto = false; this.lost = false;
      this.moving = 0; this.paused = 0; this.done = false; this.quit = false; this.minGap = null; this.surge = false;
      this.cyc = null; this.snapAt = null; this.farS = 0; this.gone = 0; this.dodgeS = 0; this.k = 1; this.grace = 0;
      this.escapes = 0; this.dodges = 0; this.nearMiss = 0; this.surges = 0; this.survived = 0; this.closeCall = null;
    }
    get seg() { return this.p.sets[Math.min(this.si, this.p.sets.length - 1)]; }
    /** 새 사이클. 돌진 폭은 상한에 맞춰 줄이고, 처짐은 그 폭을 A+B초에 나눠 평균을 지킨다 */
    newCycle(base, quick, warm) {
      const R = this.R, pick = (a) => Math.round(a[0] + R() * (a[1] - a[0]));
      const A = quick === 'found' ? C.FOUND_A_S : quick ? C.QUICK_A_S : warm ? pick(C.WARM_A_S) : pick(C.LULL1_S);
      const S = pick(C.SURGE_S), B = C.LULL2_S;
      const want = (C.GAIN_M[0] + R() * (C.GAIN_M[1] - C.GAIN_M[0])) * this.k;
      const extra = Math.min(want / S, Math.max(0, Math.max(C.SURGE_MAX_MS, base * C.SURGE_MAX_K) - base));
      const dr = Math.min(extra * S / (A + B), base * (1 - C.SLOW_MIN_K), warm ? C.WARM_DR_MS : Infinity);
      this.cyc = { t: 0, A, S, B, extra: dr * (A + B) / S, dr, min: Infinity, end: false };
    }
    /** 사이클 안 위치 → 단계 */
    stage(c) { return c.t < c.A ? 'lull1' : c.t < c.A + c.S && !c.end ? 'surge' : 'lull2'; }
    /** 첫 위치를 잡았다 */
    ready() { if (this.phase !== 'wait') return []; this.phase = 'ready'; this.cd = C.READY_S; return [{ type: 'ready', set: 1, sets: this.p.sets.length, headM: headM(this.p) }]; }
    startSet(ev) {
      const s = this.seg;
      this.phase = 'run'; this.me0 = this.dist || 0; this.me = 0; this.setS = 0; this.setCaught = 0; this.adv = []; this.surge = false;
      this.k = setK(this.p, s); this.grace = 0;
      this.opp = -C.HEAD_M * this.k; this.gone = 0; this.farS = 0; this.dodgeS = 0; this.snapAt = null;
      this.slow = 0; this.auto = false;   // 준비·카운트 동안 서 있던 시간이 쌓여 출발하자마자 '재개'가 울리던 문제
      this.newCycle(1000 / paceAt(s, 0), false, this.si === 0 && this.p.type !== 'interval');
      ev.push({ type: 'go', set: this.si + 1, sets: this.p.sets.length, headM: C.HEAD_M * this.k });
    }
    /** 다시 뒤에서 온다(잡힌 뒤, 놓친 뒤) */
    respawn(ev, why) {
      const g = (why === 'back' ? C.FOUND_M : C.RESPAWN_M) * this.k;
      this.opp = this.me - g; this.surge = false; this.farS = 0; this.dodgeS = 0; this.snapAt = null;
      this.newCycle(1000 / paceAt(this.seg, Math.max(0, this.opp)), why === 'back' ? 'found' : false);
      if (why === 'back') ev.push({ type: 'respawn', gap: g });
    }
    /** 1초에 한 번. row = { distCm, speedCms, accM, ok(위치 수신 중) }, manual = 사용자가 일시정지 버튼을 눌렀다 */
    tick(row, manual) {
      const ev = []; this.t++;
      const d = row.distCm / 100, adv = this.dist === null ? 0 : Math.max(0, d - this.dist); this.dist = d;
      const sp = row.ok ? row.speedCms : 0;
      this.spd.push(sp); if (this.spd.length > 3) this.spd.shift();
      const avg = this.spd.reduce((a, b) => a + b, 0) / this.spd.length;
      const pc = pauseCms(1000 / paceAt(this.seg, Math.max(0, this.opp)));
      this.slow = avg < pc ? this.slow + 1 : 0;
      const auto = this.slow >= C.PAUSE_AFTER_S, lost = !row.ok || row.accM > (this.lost ? C.GATE_BACK_M : C.GATE_ACC_M), run = this.phase === 'run';
      // 느려지기 시작한 순간(순간 속도 기준)의 거리. 자동 일시정지가 되면 이 거리로 되돌린다
      if (run && !this.auto && this.gone === 0) {
        if (sp < pc) { if (!this.snapAt) this.snapAt = { gap: this.me - this.opp }; }
        else this.snapAt = null;
      }
      if (auto !== this.auto) {
        this.auto = auto;
        if (run && auto && this.snapAt && this.gone === 0) this.opp = Math.min(this.opp, this.me - this.snapAt.gap);   // 판정 전에 다가온 만큼 되돌린다
        if (run && !auto) this.grace = C.GRACE_S;
        if (run && !lost) ev.push({ type: auto ? 'pause' : 'resume' });
      }
      if (!auto && this.slow === 0 && sp >= pc) this.snapAt = null;
      if (lost !== this.lost) { this.lost = lost; if (run) ev.push({ type: lost ? 'gpsLost' : 'gpsBack' }); }
      const frozen = !!manual || auto || lost;
      const s = this.seg;
      if (this.phase === 'ready') {
        if (!manual && --this.cd <= 0) { this.phase = 'count'; this.cd = C.COUNT_S; ev.push({ type: 'count', n: this.cd, set: this.si + 1 }); }
      } else if (this.phase === 'count') {
        if (!manual) { if (--this.cd > 0) ev.push({ type: 'count', n: this.cd, set: this.si + 1 }); else this.startSet(ev); }
      } else if (this.phase === 'rest') {
        if (!manual) {
          this.rest--;
          if (this.rest === C.REST_SOON_S && this.p.restS >= 25) ev.push({ type: 'restSoon', left: this.rest });
          if (this.rest === C.SET_SOON_S) ev.push({ type: 'setSoon', set: this.si + 1, sets: this.p.sets.length, last: this.si === this.p.sets.length - 1 });
          if (this.rest <= C.COUNT_S) { this.phase = 'count'; this.cd = C.COUNT_S; ev.push({ type: 'count', n: this.cd, set: this.si + 1 }); }
        }
      } else if (run) {
        if (frozen) {
          this.paused++;
          // 걷기(자동 일시정지 중 도플러가 걷는 속도)는 거리에 넣고 추격자도 그만큼만 따라온다. 거리 차는 그대로
          // 일시정지 버튼, GPS 약함, 표류는 거리에 넣지 않는다
          if (auto && !manual && !lost && sp >= C.WALK_CMS) this.opp += adv; else this.me0 += adv;
        }
        this.me = d - this.me0;
        if (!frozen) {
          this.moving++; this.setS++;
          this.adv.push(adv); if (this.adv.length > C.PACE_WIN_S) this.adv.shift();
          const base = 1000 / paceAt(s, Math.max(0, this.opp));
          if (this.gone > 0) {
            // 나를 놓쳤다. 15초 뒤 다시 뒤에서 온다
            this.v = base; this.opp += base;
            if (--this.gone === 0) this.respawn(ev, 'back');
          } else {
            const c = this.cyc, st0 = this.stage(c);
            if (st0 === 'lull1' && c.t === c.A - C.SURGE_SOON_S) ev.push({ type: 'surgeSoon' });
            const sg = st0 === 'surge';
            this.v = sg ? base + c.extra : base - c.dr;
            const g0 = this.me - this.opp;
            if (g0 > C.RB_M) this.v += Math.min(C.RB_MAX, C.RB_K * (g0 - C.RB_M));
            // 다시 뛰기 시작한 3초는 내가 간 만큼까지만 다가온다(가속하는 동안 손해 없게)
            if (this.grace > 0) { this.grace--; this.v = Math.min(this.v, adv); }
            this.opp += this.v;
            if (sg !== this.surge) {
              this.surge = sg;
              if (sg) { this.surges++; c.min = Infinity; this.dodgeS = 0; ev.push({ type: 'surge' }); }
            }
            // 돌진 회피: 최근 3초 평균이 설정 속도의 1.15배 이상인 채로 5초. 반올림 경계에 걸리지 않게 여유를 둔다
            if (sg) {
              const a3 = this.adv.slice(-3), my = a3.reduce((x, y) => x + y, 0) / Math.max(1, a3.length);
              this.dodgeS = my >= base * C.DODGE_K - C.DODGE_TOL_MS ? this.dodgeS + 1 : 0;
              if (this.dodgeS >= C.DODGE_HOLD_S) { c.end = true; c.dodged = true; this.dodges++; this.surge = false; this.endSurge(ev, true); }
            }
            c.t++;
            if (sg && this.stage(c) !== 'surge' && !c.end) { this.surge = false; this.endSurge(ev, false); }
            if (c.t >= c.A + c.S + c.B) this.newCycle(base, !!c.dodged);
          }
        }
        const gap0 = this.me - this.opp;
        // 느려지는 중(자동 일시정지 판정 전 3초)에는 잡지 않는다. 멈추면 되돌리고, 다시 뛰면 그때 판정한다
        if (!frozen && this.gone === 0 && !this.snapAt && gap0 <= 0) {
          this.caught++; this.setCaught++;
          ev.push({ type: 'caught', n: this.caught });
          this.respawn(ev, 'caught');
        }
        const gap = this.me - this.opp;
        if (this.surge && this.cyc) this.cyc.min = Math.min(this.cyc.min, gap);
        if (this.gone === 0 && (this.minGap === null || gap < this.minGap)) this.minGap = gap;
        // 따돌림: 75m 밖을 3초
        if (!frozen && this.gone === 0) {
          this.farS = gap >= C.ESCAPE_M ? this.farS + 1 : 0;
          if (this.farS >= C.ESCAPE_HOLD_S) {
            if (this.surge) { this.surge = false; this.endSurge(ev, false); }   // 돌진 중 따돌렸으면 버틴 돌진으로 친다
            this.escapes++; this.gone = C.LOST_S; this.farS = 0; ev.push({ type: 'escape', n: this.escapes, gap });
          }
        }
        if (this.me >= s.distM) this.endSet(ev, adv);
      }
      return { ev, snap: this.snap(frozen, manual) };
    }
    /** 돌진이 끝났다. 잡히지 않았으면 버틴 것. 10m 안까지 왔으면 아슬아슬 */
    endSurge(ev, dodged) {
      const m = this.cyc.min, held = isFinite(m) && m > 0;
      if (!held) return;
      this.survived++;
      if (this.closeCall === null || m < this.closeCall) this.closeCall = m;
      const near = m < C.NEAR_M; if (near) this.nearMiss++;
      ev.push({ type: dodged ? 'dodge' : 'surgeEnd', minGap: m, near });
    }
    endSet(ev, adv) {
      if (this.surge) { this.surge = false; this.endSurge(ev, false); }   // 돌진 중 세트 끝·완주
      const s = this.seg, over = this.me - s.distM;
      const myT = Math.max(1, this.setS - (adv > 0 ? Math.min(1, over / adv) : 0));
      const r = { set: this.si + 1, distM: s.distM, myT, caught: this.setCaught };
      this.results.push(r); ev.push({ type: 'setEnd', last: this.si === this.p.sets.length - 1, ...r });
      if (this.si + 1 >= this.p.sets.length) this.finish(ev);
      else { this.si++; this.phase = 'rest'; this.rest = this.p.restS; this.me = 0; this.opp = 0; this.surge = false; this.gone = 0; ev.push({ type: 'rest', s: this.p.restS, set: this.si + 1 }); }
    }
    summary() {
      return { kind: this.p.type, results: this.results, caught: this.caught,
        quit: this.quit, sets: this.p.sets.length, moving: this.moving, paused: this.paused, dist: this.dist || 0, minGap: this.minGap,
        escapes: this.escapes, dodges: this.dodges, nearMiss: this.nearMiss, surges: this.surges, survived: this.survived, closeCall: this.closeCall };
    }
    finish(ev) { this.phase = 'done'; this.done = true; ev.push({ type: 'finish', ...this.summary() }); }
    /** 사용자가 종료를 눌렀다 */
    stop() { if (this.done) return []; this.quit = true; const ev = []; this.finish(ev); return ev; }
    snap(frozen, manual) {
      const s = this.seg, a = this.adv, v = a.length >= 5 ? a.reduce((x, y) => x + y, 0) / a.length : 0;
      const base = 1000 / paceAt(s, Math.max(0, this.opp));
      return { phase: this.phase, set: this.si + 1, sets: this.p.sets.length, cd: this.cd, rest: this.rest, me: this.me, opp: this.opp, gap: this.me - this.opp,
        distM: s.distM, target: paceAt(s, Math.max(0, this.me)), oppPace: paceAt(s, Math.max(0, this.opp)), myPace: v > 0.5 ? 1000 / v : null,
        oppV: this.v || base, baseV: base, gone: this.gone,
        frozen: !!frozen, manual: !!manual, surge: this.phase === 'run' && this.surge && !frozen, auto: this.auto, lost: this.lost, caught: this.caught, moving: this.moving, setS: this.setS, dist: this.dist || 0,
        escapes: this.escapes, dodges: this.dodges, nearMiss: this.nearMiss };
    }
  }

  return { C, plan, paceAt, planTimeS, headM, setK, pauseCms, Game, rng };
})();
if (typeof module !== 'undefined') module.exports = GAME;
