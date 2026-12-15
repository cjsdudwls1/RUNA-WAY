// 러너웨이 공포 모드 소리. 합성음(Web Audio)이 기본이라 파일 없이도 돈다.
// 같은 id의 녹음(web/sounds/<id>_<번호>.mp3)이 있으면 그 소리는 녹음으로 바뀐다. 목록은 LIST, 규격은 web/sounds/README.md
// growl, pounce, howl, ring, drag는 녹음만 있다(합성음 없음). 어떤 녹음 후보를 쓸지는 앱이 정해 넣는다(E.samples, E.synth)
// 실시간(AudioContext)과 오프라인(OfflineAudioContext)에서 같은 코드가 돈다. 검수용 WAV(web/render_sounds.mjs)도 이걸로 굽는다
const SND = (() => {
  // kind: loop = 계속 깔리는 소리, beat = 박자마다 반복, one = 한 번. dur = 미리듣기 길이(초)
  const LIST = [
    { id: 'scene', kind: 'demo', dur: 28, name: '전체 장면', when: '검수용. 추격자가 100m 뒤에서 붙을 때까지', desc: '주행 때 나는 소리만, 주행처럼 소리마다 후보 하나로. 휘파람, 발소리, 숨, 내 심장, 웃음, 잡힐 때 소리. 거리는 실제 거리 공식 그대로' },
    { id: 'drone', kind: 'loop', dur: 9, name: '저음 드론', when: '공포모드 내내 깔린다. 가까워질수록 커진다', desc: '41Hz 톱니파 둘을 살짝 어긋나게 겹친 맥놀이 + 서브 + 저역 럼블. 필터가 느리게 숨 쉰다' },
    { id: 'wind', kind: 'loop', dur: 7, name: '바람', when: '공포모드 내내. 정적을 메운다', desc: '브라운 노이즈 + 저역 통과. 돌풍처럼 천천히 일렁인다' },
    { id: 'tension', kind: 'loop', dur: 8, name: '불협 현', when: '추격자가 약 45m 안으로 들어오면 서서히 커진다', desc: '반음씩 붙은 고음 현 네 줄의 떨림 + 저음 단2도. 공포 영화 바이올린' },
    { id: 'step', kind: 'beat', dur: 11, name: '추격자 발소리', when: '달리는 내내 끊기지 않는다. 박자는 추격자 케이던스(돌진 때 빨라진다), 크기와 밝기는 거리', desc: '운동화가 아스팔트를 딛는 마른 소리. 좌우 발이 번갈아 뒤에서, 가까울수록 좌우로 벌어진다. 미리듣기는 100m에서 0m까지' },
    { id: 'heart', kind: 'beat', dur: 8, name: '내 심장', when: '추격자가 30m 안일 때만. 가까워질수록 크고 빨라진다(약 115~160bpm)', desc: '쿵쿵 두 박. 미리듣기는 30m에서 붙을 때까지' },
    { id: 'breath', kind: 'beat', dur: 6, name: '추격자 숨소리', when: '40m 안. 발을 딛는 순간에 시작해 발 박자에 묶인다. 멀면 작게. 돌진 때 거칠어진다', desc: '달리는 남자의 거친 숨. 주행 한 번은 한 사람의 숨만. 가까울수록 귀 바로 뒤에서' },
    { id: 'whistle', kind: 'one', dur: 6, name: '추격자 휘파람', when: '추격이 시작될 때 한 번(출발, 잡힌 뒤 다시 뒤로 갈 때). 추격자 자리에서', desc: '느린 단조 휘파람 한 소절. 그가 거기 있다는 신호' },
    { id: 'laugh', kind: 'one', dur: 3.4, name: '추격자 웃음', when: '돌진으로 25m 안까지 따라붙었을 때. 90초에 한 번까지. 추격자 자리에서', desc: '낮은 남자 웃음. 주행 한 번은 한 사람의 웃음만' },
    { id: 'growl', kind: 'one', dur: 2.2, name: '추격자 울음', when: '달리는 내내 10~30초마다, 추격자 자리에서. 멀면 멀리서 작고 먹먹하게, 가까우면 귀 뒤에서', desc: '큰 짐승의 콧김과 낮은 그르렁' },
    { id: 'tick', kind: 'one', dur: 1.2, name: '카운트다운', when: '출발 3, 2, 1초 전. 인터벌은 회복 끝 3초 전', desc: '낮은 시계 초침' },
    { id: 'bell', kind: 'one', dur: 6, name: '출발 종', when: '출발 순간. 추격자가 움직이기 시작한다', desc: '낮은 G 교회 종. 비배음 배음이 길게 운다' },
    { id: 'close', kind: 'one', dur: 4, name: '접근 경고', when: '20m 안으로 들어오는 순간(35m 밖으로 나가야 다시 울림)', desc: '거꾸로 빨려드는 스웰 뒤 쾅. 진동 함께' },
    { id: 'pounce', kind: 'one', dur: 1.6, name: '붙잡힘', when: '거리 0m. 잡힘과 같이, 반드시', desc: '손이 옷을 확 낚아채는 소리 + 몸이 부딪히는 둔탁한 소리. 바로 뒤에서' },
    { id: 'caught', kind: 'one', dur: 2.6, name: '잡힘 비명', when: '거리 0m. 잡힌 횟수 +1, 추격자는 다시 뒤로', desc: '찢어지는 비명 + 쾅. 화면 번쩍, 긴 진동' },
    { id: 'gotcha', kind: 'one', dur: 4, name: '잡았다 목소리', when: '잡힐 때 반드시. 붙잡힘 0.6초 뒤, 귀 바로 뒤에서', desc: '남자 목소리 "잡았다~". 주행 한 번은 한 목소리만' },
    { id: 'scream', kind: 'one', dur: 2.4, name: '먼 비명', when: '주행 중 가끔(50~110초마다 비명이나 포효 중 하나). 멀리 한쪽에서', desc: '누군가 멀리서 지르는 비명. 쾅 없이 비명만' },
    { id: 'roar', kind: 'one', dur: 1.8, name: '먼 포효', when: '주행 중 가끔(50~110초마다 비명이나 포효 중 하나). 추격자 자리(뒤)에서, 거리만큼 작게', desc: '덮침 포효 녹음과 같은 소리. 녹음이 없으면 조용' },
    { id: 'creak', kind: 'one', dur: 3.5, name: '먼 삐걱임', when: '25m 밖일 때. 35~80초마다 한 번, 왼쪽이나 오른쪽 멀리서', desc: '녹슨 철문이 멀리서 끼익. 좌우 한쪽에서 울린다' },
    { id: 'howl', kind: 'one', dur: 2.4, name: '먼 울부짖음', when: '25m 밖일 때. 삐걱임 대신 가끔, 멀리 한쪽에서', desc: '늑대 하울링이 멀리서 길게' },
    { id: 'ring', kind: 'one', dur: 2.4, name: '방울', when: '25m 밖일 때. 삐걱임 대신 가끔, 한쪽에서', desc: '저승사자 요령이 한 번 울린다' },
    { id: 'drag', kind: 'one', dur: 1.4, name: '발 끄는 소리', when: '25m 밖일 때. 삐걱임 대신 가끔, 한쪽에서', desc: '자갈 위로 발을 질질 끈다' },
    { id: 'whisper', kind: 'one', dur: 2.6, name: '속삭임', when: '25m 안일 때. 삐걱임 대신 35~80초마다 한 번, 귀 옆에서', desc: '숨 섞인 하아아. 말은 없다' },
    { id: 'cue', kind: 'one', dur: 1.4, name: '상태 알림음', when: 'GPS 끊김·복귀, 멈춤·재개, 화면 꺼짐 경고. 공포 소리와 섞이지 않게 맑은 두 음', desc: '내려가는 두 음 = 멈춤·끊김, 올라가는 두 음 = 재개·복귀, 세 번 = 화면이 꺼지려 한다' },
    { id: 'safe', kind: 'one', dur: 5, name: '잠시 안전', when: '인터벌 세트 끝, 회복 시작. 발소리가 멎는다', desc: '낮은 단조 화음이 천천히 떴다 가라앉는다' },
    { id: 'door', kind: 'one', dur: 4, name: '탈출', when: '목표 거리 완주', desc: '문이 끼익 열리고 쾅 닫힌 뒤 걸쇠가 걸린다' },
  ];
  const BY = Object.fromEntries(LIST.map(x => [x.id, x]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function engine(ctx, out) {
    const E = { ctx, samples: {}, groups: {}, candOf: new WeakMap(), only: {}, rate: {}, oneVoice: false, synth: {}, last: {}, near: 0, breathAt: 0, spm: 165, stepsOn: false, heartOn: false, nextStep: 0, nextBeat: 0, stepN: 0, holdUntil: 0, loops: {} };
    const sr = ctx.sampleRate, R = Math.random;
    const noise = (sec, brown) => {
      const n = Math.floor(sr * sec), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
      let last = 0; for (let i = 0; i < n; i++) { const w = R() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
      return b;
    };
    const WHITE = noise(2), BROWN = noise(4, true);
    const G = (v, dest) => { const g = ctx.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; };
    const F = (type, f, q, dest) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q !== undefined) b.Q.value = q; if (dest) b.connect(dest); return b; };
    const O = (type, f, dest) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; if (dest) o.connect(dest); return o; };
    const N = (buf, dest, rate) => { const s = ctx.createBufferSource(); s.buffer = buf || WHITE; if (rate) s.playbackRate.value = rate; if (dest) s.connect(dest); return s; };
    /** 0.0001에서 peak까지 a초에 올라가고 dur초에 사라지는 지수 엔벌로프 */
    const env = (p, t, a, peak, dur) => { p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); p.exponentialRampToValueAtTime(0.0001, t + dur); };
    const play = (src, t, dur) => { src.start(t); src.stop(t + dur); };

    // ---------- 버스 ----------
    const lim = ctx.createDynamicsCompressor();          // 합성음이 겹치면 클리핑한다
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.2;   // 피크만 자른다(잡힐 때 클리핑 방지). 평소 거리 소리는 -3dB 밑이라 거리감은 그대로
    lim.connect(out);
    E.master = G(0.8, lim);
    // 공간. 밤 골목: 길게 울리지 않고 건물 벽에서 짧게 되돌아온다(0.4초 안에 사라짐). 긴 잔향은 발소리를 뭉갠다
    {
      const n = Math.floor(sr * 0.45), ir = ctx.createBuffer(2, n, sr);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (const [ms, a] of [[11 + 3 * c, 0.5], [23 - 4 * c, 0.35], [41 + 6 * c, 0.22], [67 - 5 * c, 0.12]]) d[Math.floor(sr * ms / 1000)] += a * (c ? -1 : 1);   // 벽 반사
        for (let i = Math.floor(sr * 0.02); i < n; i++) { const t = i / sr; d[i] += (R() * 2 - 1) * 0.25 * Math.exp(-t / 0.08); }
      }
      E.verb = ctx.createConvolver(); E.verb.buffer = ir; E.verb.connect(F('lowpass', 3800, 0.5, E.master));
    }
    E.bgm = G(1, E.master);
    E.ui = G(1, E.master);
    // 추격자 자리(입체 음향 좌표). 듣는 사람은 -z를 보고 +x가 오른쪽. 정확히 뒤(0,0,1)는 두 귀 차이가 0이라
    // 머리 가운데에서 나고 앞뒤를 헷갈린다. 주행마다 왼쪽 뒤나 오른쪽 뒤 하나를 골라 비스듬히(약 150도) 둔다.
    // 실주행은 앱이 내 궤적으로 실제 방향을 넘긴다(E.setDir). 모퉁이를 돌면 그쪽 옆에서 온다
    E.side = R() < 0.5 ? -1 : 1;
    E.dirX = 0.5 * E.side; E.dirZ = Math.sqrt(1 - 0.25);
    // 추격자 체인: 뒤쪽. 거리 = 크기 + 고음 + 반사음 비율 + 가까울 때 저음(근접 효과), 멀 때 저음 빠짐
    // 셋을 같은 값으로 움직인다. 목소리(숨·휘파람·웃음), 왼발, 오른발. 입체 음향(HRTF)은 입력을 모노로 합치고
    // 위치가 바뀌면 약 50ms에 걸쳐 넘어가므로(발소리보다 길다) 발마다 체인을 따로 두고 그 발이 딛기 전에 옮겨 둔다
    function chain() {
      const c = { in: G(1), lp: F('lowpass', 800, 0.7), low: F('lowshelf', 220), gain: G(0.05) };
      c.low.gain.value = 0; c.in.connect(c.lp); c.lp.connect(c.low); c.low.connect(c.gain);
      let tail = c.gain;
      if (typeof ctx.createPanner === 'function') {
        try {
          const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0;
          if (p.positionX) { p.positionX.value = E.dirX; p.positionY.value = 0; p.positionZ.value = E.dirZ; c.pan = p; } else p.setPosition(E.dirX, 0, E.dirZ);
          tail.connect(p); tail = p;
        } catch (e) { }
      }
      tail.connect(G(1.5, E.master));   // 리미터를 약하게 한 만큼 추격자 전체를 조금 올린다
      c.verb = G(1.5, E.verb); c.gain.connect(c.verb);   // 직접음 뒤에서 나눈다. 반사음도 거리만큼 작아진다. 비율은 GAP.verb
      return c;
    }
    E.voice = chain(); E.feet = [chain(), chain()]; E.chaseIn = E.voice.in;
    /** 두 체인의 거리 값 넷(크기, 고음, 반사음, 근접 저음)에 곡선 넷을 짝지어 fn(param, 곡선) */
    const eachChase = (fs, fn) => { for (const c of [E.voice, ...E.feet]) [c.gain.gain, c.lp.frequency, c.verb.gain, c.low.gain].forEach((p, i) => fn(p, fs[i])); };

    /** 좌우 한쪽에서 나는 소리. side -1 왼쪽 ~ +1 오른쪽, far 0 가까움 ~ 1 멀다 */
    function sideOut(side, far) {
      const g = G(1 - 0.75 * far), lp = F('lowpass', 7000 - 5500 * far, 0.7);
      let t = lp; lp.connect(g);
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(side, -0.95, 0.95); g.connect(p); t = p; } else t = g;
      t.connect(E.master); const v = G(0.3 + 0.7 * far, E.verb); lp.connect(v);
      return lp;
    }

    // ---------- 녹음 ----------
    // E.samples[id] = 고른 녹음들, E.groups[id][후보] = 후보별 녹음, E.synth[id] = 합성음도 고름
    // 아무것도 안 넣은 엔진(E.synth 비어 있음)은 합성음만 낸다. 앱이 고른 것만 넣는다
    // E.oneVoice(주행, 전체 장면): 소리마다 후보 하나를 처음 쓸 때 정해 끝까지 쓴다. 발소리는 한 사람의 한 신발,
    // 숨은 한 사람의 숨. 매번 다른 후보를 고르면 발마다 다른 사람이 되어 소리가 따로 논다
    // 그 밖(후보 미리듣기)은 고른 것 중 매번 무작위(합성음은 녹음 하나와 같은 몫)
    function lock(id) {
      if (E.only[id] !== undefined) return E.only[id];
      const c = Object.keys(E.groups[id] || {});
      if (!c.length && !E.synth[id]) return null;              // 아직 디코드 전. 정하지 않는다
      if (E.synth[id]) c.push('synth');
      E.rate[id] = 0.96 + R() * 0.08;                           // 이 주행의 목소리 높이. 발마다 흔들지 않는다
      return (E.only[id] = c[Math.floor(R() * c.length)]);
    }
    E.pickRec = (id) => {
      if (E.oneVoice) { const c = lock(id); return !!c && c !== 'synth' && !!(E.groups[id][c] || []).length; }
      const n = (E.samples[id] || []).length; if (!n) return false; return E.synth[id] ? R() < n / (n + 1) : true;
    };
    // 검수 화면에서 사용자가 명시적으로 끈 소리만 무음. 녹음을 못 받았거나 아직 디코드 전이면 합성음으로 대신한다
    E.off = {};
    E.silent = (id) => !!E.off[id];
    /** 같은 묶음에 녹음이 여러 개면 직전 것과 다른 걸 고른다(발소리 한 벌의 여섯 조각). 같은 소리 반복이 제일 먼저 질린다 */
    function sample(id) {
      const l = E.oneVoice && E.only[id] && E.only[id] !== 'synth' ? E.groups[id][E.only[id]] : E.samples[id]; if (!l || !l.length) return null;
      let i = Math.floor(R() * l.length); if (l.length > 1 && i === E.last[id]) i = (i + 1) % l.length;
      E.last[id] = i; return l[i];
    }
    /** 녹음 재생. 틀었으면 길이(초), 녹음이 없으면 0 */
    function playSample(id, t, dest, vol) {
      const b = sample(id); if (!b) return 0;
      if (E.trace) E.trace.push(id + ':' + E.candOf.get(b));   // QA: 어떤 후보가 울렸나
      const s = N(b), g = G(vol === undefined ? 1 : vol, dest); s.connect(g);
      s.playbackRate.value = E.oneVoice ? (E.rate[id] || 1) * (0.99 + R() * 0.02) : 0.95 + R() * 0.1; s.start(t);
      return (b.duration || 1) / s.playbackRate.value;
    }
    /** 받은 바이트를 디코드해 둔다. cand = 후보 이름. 실패한 파일은 버리고, 그 소리에 녹음이 하나도 없으면 합성음이 난다 */
    E.addSample = (id, bytes, cand) => ctx.decodeAudioData(bytes).then(b => {
      (E.samples[id] = E.samples[id] || []).push(b);
      const g = (E.groups[id] = E.groups[id] || {}); (g[cand || 'rec'] = g[cand || 'rec'] || []).push(b); E.candOf.set(b, cand || 'rec'); return true;
    }).catch(() => false);

    // ---------- 합성음 ----------
    const S = {};
    /** 운동화가 아스팔트를 딛는 소리. 뒤꿈치 탁 + 짧은 몸무게 + 앞꿈치 사각. 울림 없이 마르게 */
    E.stepK = 0.9 + 0.2 * R();   // 이 주행의 신발. 발마다 바꾸지 않는다
    S.step = (t, dest, v) => {
      const k = E.stepK * (0.98 + 0.04 * R());
      const n = N(WHITE, null, 0.9 + 0.2 * R()), bp = F('bandpass', 2300 * k, 1.1), ng = G(0);   // 뒤꿈치
      env(ng.gain, t, 0.0015, 0.7 * v, 0.035); n.connect(bp); bp.connect(ng); ng.connect(dest); play(n, t, 0.05);
      const o = O('sine', 95 * k), g = G(0); o.frequency.setValueAtTime(95 * k, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.05);   // 몸무게
      env(g.gain, t, 0.003, 0.45 * v, 0.06); o.connect(g); g.connect(dest); play(o, t, 0.07);
      const s = N(WHITE, null, 1.3), hp = F('highpass', 4200), sg = G(0), dt = 0.045 + 0.02 * R();   // 앞꿈치가 밀고 나간다
      env(sg.gain, t + dt, 0.004, 0.22 * v, 0.03); s.connect(hp); hp.connect(sg); sg.connect(dest); play(s, t + dt, 0.04);
    };
    S.heart = (t, dest, v) => {
      for (const [dt, k] of [[0, 1], [0.14, 0.65]]) {
        const o = O('sine', 62), g = G(0); o.frequency.setValueAtTime(62, t + dt); o.frequency.exponentialRampToValueAtTime(34, t + dt + 0.12);
        env(g.gain, t + dt, 0.006, v * k, 0.16); o.connect(g); g.connect(dest); play(o, t + dt, 0.18);
      }
    };
    /** 달리는 숨. 발 박자에 맞춘다(per = 한 걸음 초). 한 걸음 들숨, 두 걸음 날숨 = 세 걸음에 한 번(2:1 호흡)
     *  들숨(짧고 높게) + 날숨(길고 낮게). 포먼트 두 개를 통과한 노이즈에 목 긁힘(낮은 톱니)을 섞는다. 길이(초)를 돌려준다 */
    S.breath = (t, dest, v, per) => {
      per = per || 0.36;
      for (const [dt, len, f1, f2, k] of [[0, per * 0.9, 1500, 2700, 0.55], [per, per * 1.8, 750, 1250, 1]]) {
        const n = N(WHITE), a = F('bandpass', f1, 2.2), b = F('bandpass', f2, 3), g = G(0);
        n.connect(a); n.connect(b); a.connect(g); b.connect(g); g.connect(dest);
        g.gain.setValueAtTime(0.0001, t + dt); g.gain.exponentialRampToValueAtTime(0.9 * v * k, t + dt + len * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + len);
        play(n, t + dt, len + 0.02);
        const r = O('sawtooth', 85 + 20 * R()), rl = F('bandpass', f1, 4), rg = G(0); r.connect(rl); rl.connect(rg); rg.connect(dest);
        rg.gain.setValueAtTime(0.0001, t + dt); rg.gain.exponentialRampToValueAtTime(0.12 * v * k, t + dt + len * 0.4); rg.gain.exponentialRampToValueAtTime(0.0001, t + dt + len);
        play(r, t + dt, len + 0.02);
      }
      return per * 3;
    };
    S.tick = (t, dest) => {
      const o = O('square', 1150), bp = F('bandpass', 1150, 6), g = G(0); env(g.gain, t, 0.001, 0.5, 0.05); o.connect(bp); bp.connect(g); g.connect(dest); play(o, t, 0.06);
      const n = N(WHITE), hp = F('highpass', 2500), ng = G(0); env(ng.gain, t, 0.001, 0.35, 0.03); n.connect(hp); hp.connect(ng); ng.connect(dest); play(n, t, 0.04);
      const tail = G(0.35, E.verb); g.connect(tail);
    };
    /** 상태 알림음. v 1 올라가는 두 음(재개·GPS 복귀), -1 내려가는 두 음(멈춤·GPS 끊김), 2 같은 음 세 번(화면 꺼짐 경고) */
    S.cue = (t, dest, v) => {
      const seq = v === 2 ? [[988, 0], [988, 0.18], [988, 0.36]] : v === -1 ? [[784, 0], [523, 0.16]] : [[523, 0], [784, 0.16]];
      for (const [f, dt] of seq) { const o = O('sine', f), g = G(0); env(g.gain, t + dt, 0.005, 0.32, 0.14); o.connect(g); g.connect(dest); play(o, t + dt, 0.16); }
    };
    S.bell = (t, dest) => {
      const base = 98;   // G2
      const P = [[0.5, 1, 5.5], [1, 0.8, 4.5], [1.183, 0.5, 3.5], [1.506, 0.45, 3], [2, 0.35, 2.6], [2.514, 0.25, 2], [2.662, 0.2, 1.8], [3.011, 0.15, 1.5], [4.166, 0.1, 1.1]];
      const bus = G(0.32, dest); const v = G(0.5, E.verb); bus.connect(v);
      for (const [r, a, d] of P) for (const det of [-0.7, 0.7]) {
        const o = O('sine', base * r + det), g = G(0); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a * 0.5, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(bus); play(o, t, d + 0.05);
      }
      const n = N(WHITE), bp = F('bandpass', 2400, 1.5), ng = G(0); env(ng.gain, t, 0.001, 0.25, 0.08); n.connect(bp); bp.connect(ng); ng.connect(bus); play(n, t, 0.1);   // 타격음
    };
    S.close = (t, dest) => {
      const T = 1.5;
      // 1) 빨려드는 스웰
      const n = N(WHITE), bp = F('bandpass', 300, 1.2), g = G(0);
      bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(3200, t + T);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + T - 0.02); g.gain.setValueAtTime(0.0001, t + T);
      n.connect(bp); bp.connect(g); g.connect(dest); play(n, t, T);
      for (const f of [220, 233, 247]) {
        const o = O('sawtooth', f), lp = F('lowpass', 900), og = G(0); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.6, t + T);
        og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.09, t + T - 0.02); og.gain.setValueAtTime(0.0001, t + T);
        o.connect(lp); lp.connect(og); og.connect(dest); play(o, t, T);
      }
      // 2) 쾅
      const h = t + T;
      const b = O('sine', 58), bg = G(0); b.frequency.setValueAtTime(58, h); b.frequency.exponentialRampToValueAtTime(28, h + 0.9); env(bg.gain, h, 0.004, 1, 1.1); b.connect(bg); bg.connect(dest); play(b, h, 1.2);
      const c = N(WHITE), cl = F('lowpass', 2200), cg = G(0); env(cg.gain, h, 0.002, 0.7, 0.35); c.connect(cl); cl.connect(cg); cg.connect(dest); play(c, h, 0.4);
      const v = G(0.6, E.verb); cg.connect(v);
      for (const f of [1480, 1568, 1661, 1760]) { const o = O('sawtooth', f), lp = F('lowpass', 4000), og = G(0); env(og.gain, h, 0.005, 0.05, 1.6); o.connect(lp); lp.connect(og); og.connect(dest); og.connect(v); play(o, h, 1.7); }
    };
    /** 비명만. 잡힘(caught)은 여기에 쾅을 더한다. 주행 중 먼 비명(scream)은 이것만 */
    S.scream = (t, dest) => {
      const ws = ctx.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; cv[i] = Math.tanh(4 * x); } ws.curve = cv;
      const f1 = F('bandpass', 1300, 1.4), f2 = F('bandpass', 2700, 2.5), g = G(0); ws.connect(f1); ws.connect(f2); f1.connect(g); f2.connect(g); g.connect(dest);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75, t + 0.06); g.gain.setValueAtTime(0.75, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
      const v = G(0.5, E.verb); g.connect(v);
      for (const [f0, f1x] of [[520, 1350], [537, 1420], [790, 1610]]) {
        const o = O('sawtooth', f0), vib = O('sine', 9), vg = G(f1x * 0.04); vib.connect(vg); vg.connect(o.frequency);
        o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1x, t + 0.3); o.frequency.setValueAtTime(f1x, t + 0.95); o.frequency.exponentialRampToValueAtTime(f1x * 0.55, t + 1.7);
        const og = G(0.3); o.connect(og); og.connect(ws); play(o, t, 1.75); play(vib, t, 1.75);
      }
      const n = N(WHITE), hp = F('highpass', 1800), ng = G(0); env(ng.gain, t, 0.01, 0.4, 0.5); n.connect(hp); hp.connect(ng); ng.connect(dest); play(n, t, 0.55);
    };
    S.caught = (t, dest) => { S.scream(t, dest); S.boom(t, dest); };
    /** 휘파람. 느린 단조 한 소절(A5 기준 반음, 길이초). 사인파 + 비브라토 + 입김. 음 사이를 미끄러지듯 잇는다 */
    const TUNES = [
      [[0, 0.55], [3, 0.55], [7, 0.9], [5, 0.45], [3, 0.45], [2, 0.45], [0, 1.3]],
      [[7, 0.7], [8, 0.35], [7, 0.45], [3, 0.7], [0, 1.5]],
      [[0, 0.45], [0, 0.45], [3, 0.45], [2, 0.9], [-2, 0.45], [0, 1.5]],
    ];
    S.whistle = (t, dest, v) => {
      const tune = TUNES[Math.floor(R() * TUNES.length)], key = 0.94 + 0.08 * R(), f = (st) => 880 * Math.pow(2, st / 12) * key;
      const o = O('sine', f(tune[0][0])), g = G(0), vib = O('sine', 5.2 + R()), vg = G(14);
      const air = N(WHITE), bp = F('bandpass', f(tune[0][0]), 8), ag = G(0.06);
      vib.connect(vg); vg.connect(o.frequency); o.connect(g); air.connect(bp); bp.connect(ag); ag.connect(g); air.loop = true; g.connect(dest);
      let x = t; g.gain.setValueAtTime(0.0001, t);
      for (const [st, d] of tune) {
        const hz = f(st);
        o.frequency.setTargetAtTime(hz, x, 0.025); bp.frequency.setTargetAtTime(hz, x, 0.025);
        g.gain.setTargetAtTime(0.32 * (v || 1), x, 0.03); g.gain.setTargetAtTime(0.12 * (v || 1), x + d - 0.08, 0.03);
        x += d;
      }
      g.gain.setTargetAtTime(0.0001, x - 0.1, 0.08);
      for (const s2 of [o, vib, air]) play(s2, t, x - t + 0.4);
      return x - t + 0.4;
    };
    /** 붙잡힘. 옷을 확 낚아채는 바람 소리 + 몸이 부딪히는 둔탁한 소리 */
    S.pounce = (t, dest) => {
      const n = N(WHITE), bp = F('bandpass', 500, 1.5), g = G(0);
      bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(2600, t + 0.16);
      env(g.gain, t, 0.05, 0.8, 0.2); n.connect(bp); bp.connect(g); g.connect(dest); play(n, t, 0.22);
      const h = t + 0.17, b = O('sine', 85), bg = G(0); b.frequency.setValueAtTime(85, h); b.frequency.exponentialRampToValueAtTime(40, h + 0.18);
      env(bg.gain, h, 0.003, 1, 0.25); b.connect(bg); bg.connect(dest); play(b, h, 0.3);
      const c = N(WHITE), cl = F('lowpass', 1400), cg = G(0); env(cg.gain, h, 0.002, 0.6, 0.12); c.connect(cl); cl.connect(cg); cg.connect(dest); play(c, h, 0.15);
    };
    S.boom = (t, dest) => {
      const b = O('sine', 45), bg = G(0); b.frequency.setValueAtTime(60, t); b.frequency.exponentialRampToValueAtTime(30, t + 1); env(bg.gain, t, 0.005, 1, 1.2); b.connect(bg); bg.connect(dest); play(b, t, 1.3);
    };
    S.creak = (t, dest) => {
      // 스틱슬립: 불규칙한 저주파 펄스열이 좁은 공명 여러 개를 때린다 = 녹슨 경첩
      const len = 2.2, src = O('sawtooth', 24), g = G(0), bus = G(2.5);
      for (let x = 0; x < len; x += 0.04) src.frequency.setValueAtTime(clamp(14 + 30 * Math.sin(x * 2.3) ** 2 + 8 * R(), 10, 60), t + x);
      src.connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.25); g.gain.setValueAtTime(1, t + len - 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      for (const [f, q, a] of [[540, 30, 1], [1320, 28, 0.7], [2230, 25, 0.5], [3420, 22, 0.3]]) { const b = F('bandpass', f, q), bg = G(a * 1.6); g.connect(b); b.connect(bg); bg.connect(bus); b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(f * 1.08, t + len); }
      bus.connect(dest); play(src, t, len + 0.05);
    };
    S.whisper = (t, dest) => {
      const len = 2.2, n = N(WHITE), hp = F('highpass', 900), g = G(0), bus = G(1.4, dest);
      n.connect(hp);
      for (const [f, q, a, f2] of [[750, 4, 1, 650], [1150, 5, 0.8, 1300], [2600, 6, 0.6, 2400]]) { const b = F('bandpass', f, q), bg = G(a); b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(f2, t + len); hp.connect(b); b.connect(bg); bg.connect(g); }
      g.connect(bus);
      // 음절처럼 세 번 부풀었다 꺼진다
      g.gain.setValueAtTime(0.0001, t);
      [[0, 0.55], [0.6, 0.5], [1.15, 1.0]].forEach(([dt, d]) => { g.gain.exponentialRampToValueAtTime(0.9, t + dt + d * 0.4); g.gain.exponentialRampToValueAtTime(0.02, t + dt + d); });
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      play(n, t, len + 0.05);
    };
    S.safe = (t, dest) => {
      const bus = G(0.25, dest), lp = F('lowpass', 900); lp.connect(bus); const v = G(0.6, E.verb); bus.connect(v);
      for (const f of [110, 130.8, 164.8, 220]) for (const det of [-1.2, 1.2]) {
        const o = O('triangle', f + det), g = G(0); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.6);
        o.connect(g); g.connect(lp); play(o, t, 4.7);
      }
    };
    S.door = (t, dest) => {
      const c = G(0.6, dest); S.creak(t, c);
      const h = t + 1.7;
      const b = O('sine', 75), bg = G(0); b.frequency.setValueAtTime(75, h); b.frequency.exponentialRampToValueAtTime(34, h + 0.4); env(bg.gain, h, 0.003, 1, 0.5); b.connect(bg); bg.connect(dest); play(b, h, 0.55);
      const n = N(WHITE), lp = F('lowpass', 1600), ng = G(0); env(ng.gain, h, 0.002, 0.8, 0.3); n.connect(lp); lp.connect(ng); ng.connect(dest); play(n, h, 0.35);
      const v = G(0.8, E.verb); ng.connect(v); bg.connect(v);
      const k = h + 0.55, m = O('square', 2200), mb = F('bandpass', 2200, 8), mg = G(0); env(mg.gain, k, 0.001, 0.3, 0.04); m.connect(mb); mb.connect(mg); mg.connect(dest); play(m, k, 0.05);   // 걸쇠
      const m2 = O('square', 1700), mg2 = G(0); env(mg2.gain, k + 0.07, 0.001, 0.25, 0.05); m2.connect(mb); mb.connect(mg2); mg2.connect(dest); play(m2, k + 0.07, 0.06);
    };
    /** 한 번 나는 소리. 녹음이 있으면 녹음, 없으면 합성. o.side/o.far를 주면 좌우 한쪽에서, o.chase면 추격자 자리(뒤, 거리 반영)에서 */
    E.one = (id, o) => {
      o = o || {}; const t = o.at !== undefined ? o.at : ctx.currentTime + 0.02;
      const dest = o.dest || (o.chase ? E.chaseIn : o.side !== undefined ? sideOut(o.side, o.far || 0) : id === 'tick' || id === 'cue' ? E.ui : E.master);
      if (E.silent(id)) { if (id === 'caught') S.boom(t, dest); return; }
      if (E.pickRec(id) && playSample(id, t, dest, o.vol)) { if (id === 'caught') S.boom(t, dest); return; }   // 잡힘은 녹음 비명이어도 쾅은 같이
      if (S[id]) S[id](t, o.vol !== undefined ? G(o.vol, dest) : dest, o.v === undefined ? 1 : o.v);
    };

    // ---------- 깔리는 소리 ----------
    function loopSample(id, g) { const b = sample(id); if (!b) return null; const s = N(b); s.loop = true; s.connect(g); return [s]; }
    const LOOPS = {
      drone(g) {
        const lp = F('lowpass', 160, 4, g), srcs = [];
        for (const f of [41.2, 41.2 * 1.012]) { const o = O('sawtooth', f, lp); srcs.push(o); }
        const sub = O('sine', 27.5), sg = G(0.5, g); sub.connect(sg); srcs.push(sub);
        const lfo = O('sine', 0.07), lg = G(70); lfo.connect(lg); lg.connect(lp.frequency); srcs.push(lfo);
        const n = N(BROWN), nl = F('lowpass', 140), ng = G(0.5, g); n.loop = true; n.connect(nl); nl.connect(ng); srcs.push(n);
        return srcs;
      },
      wind(g) {
        const n = N(BROWN), lp = F('lowpass', 420, 0.8, g); n.loop = true; n.connect(lp);
        const lfo = O('sine', 0.11), lg = G(180); lfo.connect(lg); lg.connect(lp.frequency);
        const n2 = N(WHITE, null, 0.5), bp = F('bandpass', 900, 0.6), g2 = G(0.04, g); n2.loop = true; n2.connect(bp); bp.connect(g2); const l2 = O('sine', 0.05), lg2 = G(400); l2.connect(lg2); lg2.connect(bp.frequency);
        return [n, lfo, n2, l2];
      },
      tension(g) {
        const srcs = [], bp = F('bandpass', 1300, 0.6), hi = G(0.5, g); bp.connect(hi);
        [1046.5, 1108.7, 1174.7, 1244.5].forEach((f, i) => {
          const o = O('triangle', f, bp), v = O('sine', 5 + i * 0.6), vg = G(7); v.connect(vg); vg.connect(o.frequency);
          srcs.push(o, v);
        });
        const lo = F('lowpass', 700, 1, G(0.5, g));
        for (const f of [73.4, 77.8]) srcs.push(O('sawtooth', f, lo));
        const tr = O('sine', 0.8), tg = G(0.25); tr.connect(tg); tg.connect(hi.gain); srcs.push(tr);
        return srcs;
      },
    };
    /** 깔리는 소리를 켠다. level은 AudioParam. 녹음이 있으면 녹음을 반복 재생 */
    E.loop = (id, at) => {
      if (E.loops[id]) return E.loops[id];
      const t = at !== undefined ? at : ctx.currentTime, g = G(0, E.bgm);
      const srcs = E.silent(id) ? [] : (E.pickRec(id) && loopSample(id, g)) || LOOPS[id](g);
      for (const s of srcs) s.start(t);
      return (E.loops[id] = { level: g.gain, stop(t2) { const w = t2 !== undefined ? t2 : ctx.currentTime; g.gain.cancelScheduledValues(w); g.gain.setValueAtTime(g.gain.value, w); g.gain.linearRampToValueAtTime(0, w + 1.2); for (const s of srcs) try { s.stop(w + 1.3); } catch (e) { } delete E.loops[id]; } });
    };
    E.stopLoops = (at) => { for (const k of Object.keys(E.loops)) E.loops[k].stop(at); };

    // ---------- 거리 → 소리 ----------
    E.CALL_VOL = 1.4;   // 휘파람과 웃음은 발소리보다 조금 멀리 간다. 튀면 다른 사람처럼 들린다
    // 미리듣기(검수 화면)의 거리 곡선. near 0(100m) ~ 1(붙음)을 m로 바꿔 실주행 곡선(GAP)을 그대로 쓴다. 미리듣기와 실주행이 같게 들린다
    const dOf = (n) => 100 * (1 - clamp(n, 0, 1));
    const LV = {
      chase: (n) => GAP.gain(dOf(n)),
      lp: (n) => GAP.lp(dOf(n)),
      verb: (n) => GAP.verb(dOf(n)),
      low: (n) => GAP.low(dOf(n)),
      drone: (n) => 0.12 + 0.3 * n,          // 드론·불협 현은 검수 미리듣기 전용. 실주행에서는 깔지 않는다(발소리를 덮는다)
      tension: (n) => 0.25 * clamp((n - 0.55) / 0.45, 0, 1),
      bpm: (n) => 70 + 90 * Math.pow(n, 1.4),
      heart: (n) => 0.3 * Math.pow(clamp((n - 0.5) / 0.5, 0, 1), 1.2),   // 30m 밖(near 0.5 아래)은 안 들린다. 추격자 발소리를 덮지 않게 0.5 → 0.3
    };
    E.LV = LV;
    /** 거리 반영. ramp를 주면 at 시각까지 직선으로(미리듣기), 아니면 부드럽게 따라간다(실시간) */
    E.setNear = (near, at, ramp) => {
      near = clamp(near, 0, 1); E.near = near;
      const t = at !== undefined ? at : ctx.currentTime;
      const set = (p, v) => { if (ramp) p.linearRampToValueAtTime(v, t); else p.setTargetAtTime(v, t, 0.35); };
      eachChase(LVF, (p, f) => set(p, f(near)));
      if (E.loops.drone) set(E.loops.drone.level, LV.drone(near));
      if (E.loops.tension) set(E.loops.tension.level, LV.tension(near));
    };
    /** 실주행용. 추격자까지 실제 거리(m)로 소리를 정한다. 거리감의 단서 넷
     *  1) 크기: 1/r보다 조금 가파르게. 60~75m(따돌리기 직전)는 8dB 더 빠진다. 떼어 내는 게 귀로 들린다
     *  2) 공기 흡수: 멀수록 고음이 먼저 사라진다. 1.5kHz 밑으로는 안 깎는다(뒤꿈치 탁 소리가 남아야 내 발·심장과 구분된다)
     *  3) 반사음 비율(DRR): 가까우면 마른 직접음, 멀수록 공간 너머의 울림. 직접음 대비 5m +14dB, 20m +9, 40m +5, 75m 0
     *     (컨볼버 정규화 약 -15dB, 직접음 경로 1.5배를 넣어 계산). 예전(0.06~0.36)은 직접음보다 27~43dB 작아 안 들렸다
     *  4) 저음: 5m 안은 근접 효과로 붙고, 10m 밖은 몸무게 쿵이 빠진다(먼 발소리가 내 발소리·심장과 같은 대역에서 섞이지 않게)
     *  심장(near)은 30m 안에서 반응한다 */
    const GAP = {
      gain: (d) => Math.pow(4 / (clamp(d, 0, 60) + 4), 1.3) * Math.pow(10, -8 / 20 * clamp((d - 60) / 15, 0, 1)),   // 0m 0dB, 10m -14, 30m -24, 60m -31, 75m -39
      lp: (d) => clamp(16000 / (1 + Math.max(0, d) / 5), 1500, 16000),     // 0m 16k, 10m 5.3k, 30m 2.3k, 48m 밖 1.5k
      verb: (d) => Math.pow(10, (2 + 17 * Math.pow(clamp(d / 75, 0, 1), 0.6)) / 20),   // 1.26(0m) ~ 8.9(75m)
      low: (d) => 9 * clamp(1 - d / 5, 0, 1) - 6 * clamp((d - 10) / 30, 0, 1),        // dB. 0m +9, 10m 0, 40m 밖 -6
      width: (d) => 0.03 + 0.27 * clamp(1 - d / 15, 0, 1),                 // 좌우 발 벌어짐(패너 x). 한 사람의 발 폭. 0.3이면 약 17도
    };
    E.GAP = GAP;
    const LVF = [LV.chase, LV.lp, LV.verb, LV.low], GAPF = [GAP.gain, GAP.lp, GAP.verb, GAP.low];
    /** 거리 반영(실시간). 게임은 1초에 한 번 거리를 준다. 그대로 따라가면 10m 안에서 크기가 계단처럼 뛴다.
     *  직전 두 값으로 속도를 재서, 다음 값이 올 때까지 예상 거리로 직선으로 잇는다. 잡힘·따돌림처럼 확 바뀌면 바로 옮긴다 */
    E.setGap = (d, at) => {
      const t = at !== undefined ? at : ctx.currentTime, pv = E.gapPrev;
      const dt = pv ? t - pv.t : 0, jump = !pv || Math.abs(d - pv.d) > 25 || dt <= 0.02 || dt > 3;
      E.gapPrev = { d, t };
      E.gapM = d; E.near = clamp(1 - d / 60, 0, 1);
      if (jump) eachChase(GAPF, (p, f) => p.setTargetAtTime(f(d), t, 0.3));
      else {
        const v = clamp((d - pv.d) / dt, -8, 8), span = clamp(dt, 0.1, 1.2), dn = Math.max(0, d + v * span);
        eachChase(GAPF, (p, f) => { if (p.cancelAndHoldAtTime) { p.cancelAndHoldAtTime(t); p.linearRampToValueAtTime(f(dn), t + span); } else p.setTargetAtTime(f(d), t, 0.3); });
      }
      E.applyDir(t);
    };
    /** 추격자 방향. x 오른쪽(+), z 뒤(+), 길이 1로 맞춘다. 앞쪽 반구는 쓰지 않는다(뒤에서 쫓아오는 사람. 앞에서 나면 앞뒤를 더 헷갈린다)
     *  정확히 뒤(|x| 0.45 미만)는 주행마다 고른 쪽으로 비스듬히 민다. 머리 가운데에서 나지 않게 */
    // GPS 흔들림으로 진행 방향이 매초 10~30도 흔들린다. 그대로 쓰면 직선에서 왼쪽 뒤와 오른쪽 뒤를 오가 두 사람처럼 들린다(12-15 러너 평가 P0)
    //  - 입력을 지수 평활(0.3)하고, 쪽(E.side)은 반대쪽이 0.35 넘게 3번(약 3초) 이어질 때만 바꾼다
    E.rawX = E.dirX; E.rawZ = E.dirZ; E.flipN = 0;
    E.setDir = (x, z, at) => {
      if (!isFinite(x) || !isFinite(z)) return;
      if (z < 0.17) z = 0.17;
      let m = Math.hypot(x, z) || 1;
      E.rawX += (x / m - E.rawX) * 0.3; E.rawZ += (z / m - E.rawZ) * 0.3;
      m = Math.hypot(E.rawX, E.rawZ) || 1; x = E.rawX / m; z = E.rawZ / m;
      if (Math.sign(x) !== E.side && Math.abs(x) > 0.35) { if (++E.flipN >= 3) { E.side = -E.side; E.flipN = 0; } } else E.flipN = 0;
      x = E.side * (Math.sign(x) === E.side ? Math.max(0.45, Math.abs(x)) : 0.45); z = Math.sqrt(1 - x * x);
      E.dirX = x; E.dirZ = z; E.applyDir(at);
    };
    E.applyDir = (at) => {
      const p = E.voice.pan; if (!p || !p.positionX) return;
      const t = at !== undefined ? at : ctx.currentTime;
      p.positionX.setTargetAtTime(E.dirX, t, 0.8); p.positionZ.setTargetAtTime(E.dirZ, t, 0.8);
    };
    /** 미리듣기용. t0~t1 동안 거리 곡선을 0.25초 간격 점으로 찍는다(직선 하나로 이으면 거리감이 틀린다) */
    function rampNear(t0, t1, nearAt) {
      eachChase(LVF, (p, f) => { p.cancelScheduledValues(t0); p.setValueAtTime(f(nearAt(t0)), t0); for (let t = t0 + 0.25; t <= t1; t += 0.25) p.linearRampToValueAtTime(f(nearAt(t)), t); });
    }
    /** 발소리와 심장을 until 시각까지 미리 예약한다. 실시간은 60ms마다 0.3초 앞까지, 미리듣기는 한 번에 끝까지.
     *  nearAt(t)를 주면 시각별 거리를 쓴다(미리듣기의 접근 연출) */
    E.pump = (until, nearAt) => {
      const now = ctx.currentTime;
      if (E.nextStep < now) E.nextStep = now + 0.02;
      if (E.nextBeat < now) E.nextBeat = now + 0.02;
      while (E.nextStep < until) {
        const t = E.nextStep, n = nearAt ? nearAt(t) : E.near;
        if (E.stepsOn && t >= E.holdUntil) {
          E.stepN++;
          // 왼발 오른발. 패너가 있으면 그 발 체인을 딛기 0.15초 전에 옮겨 두고, 없으면 발마다 좌우 패너를
          const ft = E.feet[E.stepN % 2], w = (E.gapM !== undefined ? GAP.width(E.gapAt ? E.gapAt(t) : E.gapM) : 0.05 + 0.75 * clamp((n - 0.75) / 0.25, 0, 1)) * (E.stepN % 2 ? -1 : 1);
          let d = ft.in;
          // 발 체인은 목소리 패너처럼 천천히 따라간다(발마다 25%). 방향이 바뀌어도 발소리가 한 번에 건너뛰지 않게
          E.footX = E.footX === undefined ? E.dirX : E.footX + (E.dirX - E.footX) * 0.25; const fz = Math.sqrt(Math.max(0, 1 - E.footX * E.footX));
          if (ft.pan) { const at2 = Math.max(ctx.currentTime, t - 0.15); ft.pan.positionX.setValueAtTime(clamp(E.footX + w, -0.97, 0.97), at2); ft.pan.positionZ.setValueAtTime(fz, at2); }
          else if (ctx.createStereoPanner) { const sp = ctx.createStereoPanner(); sp.pan.value = clamp(E.footX * 0.6 + w, -0.9, 0.9); sp.connect(ft.in); d = sp; }
          // 실주행은 거리감을 체인이 다 낸다. 발마다 세기만 살짝. 한쪽 발이 조금 무겁다(한 사람의 버릇). 돌진 때는 세게
          const sv = (E.gapM !== undefined ? 0.9 + R() * 0.1 : 0.6 + 0.4 * n) * (E.stepN % 2 ? 1 : 0.9) * (E.surge ? 1.25 : 1);
          if (!E.silent('step') && !(E.pickRec('step') && playSample('step', t, d, sv))) S.step(t, d, sv);
          // 숨: 40m 안. 발을 딛는 순간에 시작해 발 박자에 묶인다. 녹음이면 한 번 끝나고 다음 발에서 다시
          // 멀면 거리 곡선이 작게 만든다. 발소리와 숨이 같이 다가와야 한 사람이다
          const close = E.gapM !== undefined ? (E.gapAt ? E.gapAt(t) : E.gapM) < 40 : n > 0.5, per = 60 / E.spm;
          if (E.breath !== false && close && t >= E.breathAt && !E.silent('breath')) E.breathAt = t - 0.05 + ((E.pickRec('breath') && playSample('breath', t, E.chaseIn, E.surge ? 1.1 : 0.85)) || S.breath(t, E.chaseIn, (0.5 + 0.5 * n) * (E.surge ? 1.2 : 1), per));
        }
        // 달리는 사람의 박자는 고르다. 60m 밖(따돌리기 직전)은 박자가 흐트러진다. 지쳐서 처지는 게 귀로 들린다
        const gN = E.gapM !== undefined ? (E.gapAt ? E.gapAt(E.nextStep) : E.gapM) : 0;
        E.nextStep += (60 / E.spm) * (1 + (R() - 0.5) * (gN > 60 ? 0.14 : 0.02));
      }
      while (E.nextBeat < until) {
        const t = E.nextBeat, n = nearAt ? nearAt(t) : E.near;
        const hv = LV.heart(n);
        if (E.heartOn && hv > 0.01 && !E.silent('heart')) { if (!(E.pickRec('heart') && playSample('heart', t, E.master, hv))) S.heart(t, E.master, hv); }
        E.nextBeat += 60 / LV.bpm(n);
      }
    };
    /** 실시간 예약 루프 */
    E.run = () => { if (E.timer) return; E.timer = setInterval(() => E.pump(ctx.currentTime + 0.3), 60); };
    E.halt = () => { clearInterval(E.timer); E.timer = null; };
    /** 페이스(초/km) → 발 박자(걸음/분). 6:00/km 약 171, 4:00/km 약 186 */
    E.cadence = (paceS) => clamp(156 + (3600 / paceS - 8) * 4.5, 156, 196);   // 러너 본인 박자에서 약 6spm 비켜 둔다. 같은 박자면 내 발소리에 묻힌다

    // ---------- 미리듣기 ----------
    /** 검수 화면과 WAV 굽기가 같이 쓴다. 길이(초)를 돌려준다 */
    E.demo = (id) => {
      const t0 = ctx.currentTime + 0.05, it = BY[id]; if (!it) return 0;
      const end = t0 + it.dur;
      if (it.kind === 'one') {
        const far = { creak: 0.7, howl: 0.8, ring: 0.5, drag: 0.4, scream: 0.75 };
        if (far[id] !== undefined) E.one(id, { at: t0, side: -0.8, far: far[id] });
        else if (id === 'whisper') E.one(id, { at: t0, side: 0.7, far: 0.1 });
        else if (id === 'growl' || id === 'roar') { E.setNear(0.75, t0); E.one(id, { at: t0, chase: true }); }
        else if (id === 'whistle') { E.setNear(0.35, t0); E.one(id, { at: t0, chase: true, vol: E.CALL_VOL }); }
        else if (id === 'laugh') { E.setNear(0.8, t0); E.one(id, { at: t0, chase: true, vol: E.CALL_VOL }); }
        else E.one(id, { at: t0 });
        return it.dur;
      }
      if (id === 'drone' || id === 'wind' || id === 'tension') {
        const l = E.loop(id, t0); l.level.setValueAtTime(0, t0);
        const top = id === 'drone' ? LV.drone(1) : id === 'tension' ? LV.tension(1) : 0.35;
        l.level.linearRampToValueAtTime(top * (id === 'drone' ? 0.45 : 0.6), t0 + 1.5); l.level.linearRampToValueAtTime(top, end - 2);
        l.stop(end - 1.3); return it.dur;
      }
      if (id === 'step' || id === 'breath') {
        const nearAt = id === 'step' ? (t) => clamp((t - t0) / (it.dur - 1), 0, 1) : () => 1;
        E.spm = 168; E.stepsOn = true; E.heartOn = false; E.nextStep = t0;
        rampNear(t0, end, nearAt);
        E.pump(end - 0.6, nearAt); E.stepsOn = false; return it.dur;
      }
      if (id === 'heart') { E.heartOn = true; E.stepsOn = false; E.nextBeat = t0; E.pump(end - 0.4, (t) => 0.55 + 0.45 * clamp((t - t0) / (it.dur - 1), 0, 1)); E.heartOn = false; return it.dur; }
      if (id === 'scene') {
        // 실제 주행 소리 그대로. 한 사람: 멀리서 휘파람 한 번, 발소리가 100m에서 다가온다, 20m 안에서 숨이 발에 맞춰 붙고
        // 30m 안에서 내 심장, 웃음 한 번, 0m에서 붙잡힘 + '잡았다~'. 주행처럼 소리마다 후보 하나로 끝까지
        E.oneVoice = true;
        const run0 = t0 + 2.5, catchAt = end - 4, gapAt = (t) => 100 * (1 - clamp((t - run0) / (catchAt - run0), 0, 1));
        eachChase(GAPF, (p, f) => { p.cancelScheduledValues(t0); p.setValueAtTime(f(100), t0); for (let t = run0; t <= catchAt; t += 0.25) p.linearRampToValueAtTime(f(gapAt(t)), t); });
        const nearAt = (t) => clamp(1 - gapAt(t) / 60, 0, 1);
        E.gapM = 100; E.gapAt = gapAt;
        E.spm = 168; E.stepsOn = true; E.heartOn = true; E.nextStep = run0; E.nextBeat = run0;
        E.pump(catchAt, nearAt); E.stepsOn = false; E.heartOn = false; E.gapAt = null;
        E.one('whistle', { at: t0 + 0.1, chase: true, vol: E.CALL_VOL });
        E.one('laugh', { at: run0 + (catchAt - run0) * 0.8, chase: true, vol: E.CALL_VOL });
        E.one('pounce', { at: catchAt }); E.one('gotcha', { at: catchAt + 0.6 });
        return it.dur;
      }
      return 0;
    };
    return E;
  }
  // 합성음이 없는 소리(녹음만). 앱 검수 화면이 '합성음' 후보를 빼는 데 쓴다
  const NOSYN = ['growl', 'roar', 'howl', 'ring', 'drag', 'gotcha', 'laugh'];
  // 같은 녹음 후보를 쓰는 소리. 먼 포효 = 덮침 포효 녹음, 잡힘 = 비명 녹음
  const POOL = { roar: 'pounce', caught: 'scream' };
  return { LIST, BY, engine, NOSYN, POOL };
})();
if (typeof module !== 'undefined') module.exports = SND;
