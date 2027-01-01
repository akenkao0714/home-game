// 「殭屍來了！」音效與音樂：全部即時合成，不需要音檔。使用 art.js 共用的 AudioContext（ac）。
// 做法：人聲、槍聲、爆炸先在程式裡算成短音（每種幾個版本，邊玩邊換新的），播放時只用很少的節點；介面音效直接用振盪器。
// 混音：gun 槍、hit 命中、tower 塔、zom 低吼、yell 慘叫、boom 爆炸、ui 介面、top 大招 → 壓縮 → 限幅 → 喇叭。
const ZombieSound = (() => {
  'use strict';
  // 殭屍聲音的風格：A 低沉嚇人、B 卡通搞笑、C 介於兩者。改這個字母就能切換。
  const STYLE = 'C';
  // pitch 音高、tract 嘴巴大小（越大越尖細）、sub 喉嚨顫動、noise 氣音、bend 音高起伏、vib 抖音、long 長度
  const STYLES = {
    A: { pitch: .74, tract: .9, sub: 1.35, noise: 1.25, bend: .7, vib: .5, long: 1.15 },
    B: { pitch: 1.75, tract: 1.22, sub: .3, noise: .55, bend: 1.9, vib: 2.6, long: .95 },
    C: { pitch: 1.06, tract: 1.02, sub: .85, noise: .9, bend: 1.15, vib: 1.1, long: 1 }
  };
  const LEVEL = { gun: .62, hit: .5, tower: .34, zom: .56, yell: .6, boom: .7, ui: 1.15, top: .9 };
  // 每一類最多同時幾個聲音；超過時 gun、boom 收掉最舊的，其他略過
  const MAX = { gun: 7, hit: 6, tower: 4, zom: 6, yell: 3, boom: 5, top: 7 };
  let out = null, fxBus, songBus, gate, noise, muted = false, musicOn = true, song = null, step = 0, next = 0, last = {}, bus = {}, ducks = {}, live = [], rooms = [], style = STYLE;
  const rr = (a, b) => a + Math.random() * (b - a), any = list => list[Math.floor(Math.random() * list.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function ready() {
    if (!ac) return false; if (out && out.context === ac) return true;
    last = {}; bus = {}; ducks = {}; live = []; rooms = []; crowd = null; bed = null; ray = null; rageEnd = 0;
    const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; }, press = (th, knee, ratio, a, r) => { const c = ac.createDynamicsCompressor(); c.threshold.value = th; c.knee.value = knee; c.ratio.value = ratio; c.attack.value = a; c.release.value = r; return c; };
    // 最後一關：壓縮抓整體、限幅擋尖峰、曲線保證不超過 0.96
    const glue = press(-15, 12, 3, .004, .16), stop = press(-4, 0, 20, .001, .09), trim = ac.createGain(), edge = ac.createWaveShaper(), curve = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .26 * Math.tanh((a - .7) / .26)); }
    edge.curve = curve; trim.gain.value = .62; out = glue; glue.connect(trim); trim.connect(stop); stop.connect(edge); edge.connect(ac.destination);
    fxBus = gain(muted ? 0 : 1, out); gate = gain(1, fxBus); songBus = gain(musicOn ? .24 : 0, out);
    for (const k in LEVEL) { ducks[k] = gain(1, gate); bus[k] = gain(LEVEL[k], ducks[k]); }
    ducks.song = gain(1, songBus); bus.song = ducks.song;
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return true;
  }
  // 大招、重要警示時短暫壓低其他聲音
  let low = { v: 1, end: 0 };
  function duck(v, hold) {
    const t = ac.currentTime; if (low.end > t + hold || low.end > t && low.v < v) return; low = { v, end: t + hold };
    for (const k of ['gun', 'hit', 'tower', 'zom', 'boom', 'song']) { const g = ducks[k].gain, d = k === 'zom' ? v * .7 : v; g.cancelScheduledValues(t); g.setTargetAtTime(d, t, .015); g.setTargetAtTime(1, t + hold, .18); }
  }

  // ---------- 播放：短音、振盪器、雜音 ----------
  const done = v => { if (v.off) return; v.off = true; for (const n of v.nodes) n.disconnect(); };
  function track(kind, src, nodes, end) { const v = { kind, src, nodes, end }; live.push(v); src.onended = () => done(v); return v; }
  function sweepOut() {
    const t = ac.currentTime; live = live.filter(v => { if (v.end < t - .1) done(v); return !v.off; });
    rooms = rooms.filter(r => r.end > t || void r.node.disconnect());
  }
  // 有左右位置的介面音效共用一個定位節點，時間到就拆掉
  function place(name, x, t = 3.5) { if (!x) return bus[name]; const p = ac.createStereoPanner(); p.pan.value = clamp(x / 15, -.8, .8); p.connect(bus[name]); rooms.push({ node: p, end: ac.currentTime + t }); return p; }
  function osc(f, to, t, type, vol, at = 0, to2 = bus.ui) {
    const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(Math.max(1, to), a + t);
    g.gain.setValueAtTime(.0001, a); g.gain.linearRampToValueAtTime(vol, a + .004); g.gain.exponentialRampToValueAtTime(.0001, a + t); o.connect(g); g.connect(to2); o.start(a); o.stop(a + t + .02); track('osc', o, [o, g], a + t + .02);
  }
  // rise 為 true 時由小變大（吸氣、蓄力）
  function hiss(f, to, t, vol, type = 'lowpass', at = 0, to2 = bus.ui, q = .8, rise = false) {
    const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), a = ac.currentTime + at; n.buffer = noise; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, a); b.frequency.exponentialRampToValueAtTime(Math.max(20, to), a + t);
    if (rise) { g.gain.setValueAtTime(.001, a); g.gain.exponentialRampToValueAtTime(vol, a + t * .92); g.gain.linearRampToValueAtTime(.0001, a + t); } else { g.gain.setValueAtTime(.0001, a); g.gain.linearRampToValueAtTime(vol, a + .003); g.gain.exponentialRampToValueAtTime(.0001, a + t); }
    n.connect(b); b.connect(g); g.connect(to2); n.start(a, Math.random() * .5); n.stop(a + t + .02); track('osc', n, [n, b, g], a + t + .02);
  }
  // 播放算好的短音。low 低通頻率（遠的悶）、bend 播放時音高滑到幾倍、fade 由近飛遠
  function shot(kind, name, { vol = 1, x = 0, rate = rr(.95, 1.06), at = 0, lowpass = 0, bend = 0, fade = 0 } = {}) {
    sweepOut(); const mine = live.filter(v => v.kind === kind), t = ac.currentTime + at;
    if (mine.length >= MAX[kind]) { if (kind !== 'gun' && kind !== 'boom') return null; const v = mine[0]; v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .008); v.src.stop(t + .05); v.kind = 'old'; v.end = t + .05; }
    const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(), nodes = [s, g, p]; s.buffer = take(name); s.playbackRate.value = rate; g.gain.value = vol; p.pan.value = clamp(x / 15, -.8, .8);
    const long = s.buffer.duration / rate / (bend ? (1 + bend) / 2 : 1); if (bend) { s.playbackRate.setValueAtTime(rate, t + long * .25); s.playbackRate.exponentialRampToValueAtTime(rate * bend, t + long); }
    let tail = s;
    if (lowpass) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = lowpass; if (fade) { f.frequency.setValueAtTime(lowpass, t + long * .2); f.frequency.exponentialRampToValueAtTime(900, t + long); } s.connect(f); tail = f; nodes.push(f); }
    if (fade) { g.gain.setValueAtTime(vol, t + long * .3); g.gain.linearRampToValueAtTime(vol * fade, t + long); p.pan.linearRampToValueAtTime(clamp(x / 9, -.9, .9), t + long); }
    tail.connect(g); g.connect(p); p.connect(bus[kind]); s.start(t); const v = track(kind, s, nodes, t + long * 1.15 + .05); v.g = g; return v;
  }

  // ---------- 短音庫：每種聲音保留幾個不同版本，空檔時慢慢補新的 ----------
  const pool = {}, KEEP = 5; let fresh = 0;
  const bake = name => { const [data, rate] = BAKE[name] ? BAKE[name]() : voiceBake(name), b = new AudioBuffer({ length: data.length, sampleRate: rate }); b.copyToChannel(data, 0); return b; };
  function take(name) { const p = pool[name] ??= { list: [], i: -1 }; if (!p.list.length) p.list.push(bake(name)); let i = Math.floor(Math.random() * p.list.length); if (i === p.i) i = (i + 1) % p.list.length; p.i = i; return p.list[i]; }
  // 開場先排進常用的，之後每一格算一個
  const warm = () => { for (const k of ['gun0', 'hit', 'kill', 'pop', 'big', 'boom', 'punch', 'mega']) pool[k] ??= { list: [], i: -1 }; };
  // 每一格最多算一個，不會卡住畫面
  function refill(dt) {
    for (const k in pool) if (pool[k].list.length < KEEP) { pool[k].list.push(bake(k)); return; }
    if ((fresh -= dt) > 0) return; fresh = .5; const names = Object.keys(pool).filter(k => k.includes(':')); if (!names.length) return; const k = any(names); pool[k].list.shift(); pool[k].list.push(bake(k));
  }

  // ---------- 人聲：聲帶脈衝＋氣音，通過四個共鳴峰 ----------
  const VR = 24000, VOWEL = { a: [730, 1150, 2440], o: [560, 860, 2410], u: [360, 820, 2240], e: [540, 1800, 2480], i: [330, 2150, 2900], x: [500, 1350, 1750], v: [640, 1190, 2390] };
  // f 音高 [起, 最高, 結尾]、vow 母音順序、sub 隔次顫動、rattle 喉嚨打鼓的深淺、breath 氣音、loud 聲帶、puff 喘氣幾次、drive 沙啞
  function throat({ f, t, vow, tract = 1, sub = .4, rattle = .4, rate = 26, breath = .3, loud = 1, vib = .02, vibHz = 5.5, drive = 2, atk = .08, rel = .35, puff = 0, top = .28, hiccup = 0 }) {
    const n = Math.floor(t * VR), d = new Float32Array(n), y1 = [0, 0, 0, 0], y2 = [0, 0, 0, 0], c1 = [0, 0, 0, 0], c2 = [0, 0, 0, 0], k = [0, 0, 0, 0], amp = [1, .8, .42, .2], bw = [90, 120, 190, 260];
    let p = 0, odd = false, jit = 1, a = 1, x1 = 0, x2 = 0, rp = 0, rv = 1, rt = 1, env = 0, pitch = f[0], wob = rr(0, 6), oq = .62;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      if (i % 48 === 0) {
        const s = u < top ? u / top : (u - top) / (1 - top), e = s * s * (3 - 2 * s), from = u < top ? f[0] : f[1], to = u < top ? f[1] : f[2]; wob += rr(-.3, .3);
        pitch = from * (to / from) ** e * (1 + vib * Math.sin(u * t * vibHz * 6.283 + wob)); if (hiccup && Math.sin(u * t * hiccup * 6.283) > .75) pitch *= 1.35;
        const w = Math.min(.9999, u) * (vow.length - 1), j = Math.floor(w), h = w - j, h2 = h * h * (3 - 2 * h), A = VOWEL[vow[j]], B = VOWEL[vow[j + 1]] || A;
        for (let q = 0; q < 4; q++) { const fr = (q < 3 ? A[q] + (B[q] - A[q]) * h2 : 3500) * tract, r = Math.exp(-Math.PI * bw[q] / VR); c1[q] = 2 * r * Math.cos(6.2832 * Math.min(fr, 9000) / VR); c2[q] = -r * r; k[q] = (1 - r * r) / 2 * amp[q]; }
        env = Math.min(1, u * t / atk) * Math.min(1, (1 - u) / rel) ** 1.5; if (puff) env *= Math.max(.02, Math.sin((u * puff % 1) * Math.PI)) ** 1.4 * (Math.floor(u * puff) % 2 ? 1 : .6);
        if ((rp += 48 / VR * rate) > 1) { rp = 0; rt = Math.random() < .5 ? 1 : 1 - rattle * rr(.6, 1); } rv += (rt - rv) * .35;
      }
      p += pitch * jit / VR; if (p >= 1) { p -= 1; odd = !odd; jit = 1 + rr(-.035, .035) * (1 + sub) + (odd ? sub * .05 : 0); a = (odd ? 1 - sub * .8 : 1) * rr(.82, 1); oq = rr(.55, .68); }
      const q = p / oq, pulse = p < oq ? 2 * q - 3 * q * q : 0, x = loud * pulse * a + breath * (Math.random() * 2 - 1) * (p < oq ? 1 : .35), dx = x - x2; x2 = x1; x1 = x; let y = 0;
      for (let m = 0; m < 4; m++) { const v = k[m] * dx + c1[m] * y1[m] + c2[m] * y2[m]; y2[m] = y1[m]; y1[m] = v; y += m & 1 ? -v : v; }
      d[i] = Math.tanh(y * drive * 3) * env * rv;
    }
    return d;
  }
  // 悶在鐵桶裡：桶子的共鳴加短回音，再蓋掉高音
  function inBucket(d) {
    const D = Math.floor(VR * rr(.0019, .0024)), e = new Float32Array(d.length), modes = [[rr(480, 560), .5], [rr(1080, 1220), .45]]; let l = 0;
    for (let i = 0; i < d.length; i++) e[i] = d[i] + (i >= D ? e[i - D] * -.62 : 0);
    const o = new Float32Array(d.length); for (const [f, g] of modes) { const r = .992, a = 2 * r * Math.cos(6.2832 * f / VR); let p = 0, q = 0; for (let i = 0; i < d.length; i++) { const v = (1 - r) * 2 * e[i] + a * p - r * r * q; q = p; p = v; o[i] += v * g * 2; } }
    for (let i = 0; i < d.length; i++) { l += (e[i] * .45 + o[i] - l) * .42; o[i] = l; } return o;
  }
  // 每個聲音調到差不多大聲：只看小喇叭放得出來的 250 Hz 以上
  function level(d, rate, want = .2) {
    const a = Math.exp(-6.2832 * 250 / rate), win = Math.floor(rate * .1); let y = 0, x = 0, sum = 0, best = 1e-9, peak = 1e-9;
    for (let i = 0; i < d.length; i++) { y = a * (y + d[i] - x); x = d[i]; sum += y * y; peak = Math.max(peak, Math.abs(d[i])); if (i % win === win - 1) { best = Math.max(best, sum / win); sum = 0; } }
    const g = Math.min(want / Math.sqrt(best), .95 / peak); for (let i = 0; i < d.length; i++) d[i] *= g; return d;
  }
  const mix = (a, b, g) => { const d = new Float32Array(Math.max(a.length, b.length)); for (let i = 0; i < d.length; i++) d[i] = (a[i] || 0) + (b[i] || 0) * g; return d; };
  // 低吼的四種樣子
  const SHAPES = {
    growl: () => ({ f: [1, rr(1.08, 1.3), rr(.68, .8)], t: rr(.65, 1.1), vow: any(['vou', 'xao', 'oau', 'xvo']), sub: .55, rattle: .6, rate: rr(21, 31), breath: .32, drive: 2.6 }),
    moan: () => ({ f: [.9, rr(1.2, 1.5), rr(.72, .85)], t: rr(1.25, 2), vow: any(['uoau', 'oaou', 'uxao', 'ouou']), sub: .22, rattle: .28, rate: rr(12, 19), breath: .22, drive: 1.6, atk: .22, rel: .45, top: rr(.3, .5) }),
    pant: () => ({ f: [1, 1.1, .9], t: rr(.75, 1.15), vow: any(['xaxv', 'vxaa', 'exvx']), sub: .4, rattle: .35, breath: .95, loud: .3, drive: 1.7, puff: any([2, 3]), atk: .03, rel: .15 }),
    snarl: () => ({ f: [1.15, rr(1.5, 1.9), rr(.85, 1.05)], t: rr(.3, .5), vow: any(['eav', 'xav', 'iea']), sub: .45, rattle: .5, rate: rr(28, 38), breath: .5, drive: 3.2, atk: .025, rel: .4, top: .22 })
  };
  const MIXES = { walker: ['growl', 'growl', 'moan', 'moan', 'pant', 'snarl'], runner: ['snarl', 'snarl', 'pant', 'growl'], bucket: ['moan', 'growl', 'growl'], big: ['growl', 'moan', 'growl'], spitter: ['growl', 'snarl', 'moan'], boss: ['growl', 'moan'] };
  const WHO = { giant: 'boss', king: 'boss', bomber: 'runner', hopper: 'runner' }, who = z => WHO[z.kind] || (MIXES[z.kind] ? z.kind : z.s > 1.5 ? 'big' : 'walker');
  function voiceBake(name) {
    const [, kind, shape, st] = name.split(':'), S = STYLES[st], k = (kind === 'scream' ? SCREAMS[shape] : kind === 'uh' ? UH : SHAPES[shape])(); let f = rr(82, 116), d;
    if (kind === 'scream' || kind === 'uh') f = kind === 'uh' ? rr(135, 200) : rr(250, 330);
    if (kind === 'runner') { f = rr(135, 185); k.t *= .72; k.tract = 1.14; } if (kind === 'big') { f = rr(54, 68); k.t *= 1.35; k.tract = .8; k.rattle += .1; k.drive *= 1.5; }
    if (kind === 'boss') { f = rr(46, 58); k.t *= 1.6; k.tract = .72; k.sub += .15; k.drive *= 1.7; } if (kind === 'spitter') { f = rr(95, 135); k.rattle = .95; k.rate = rr(10, 15); k.hiccup = rr(6, 10); k.breath += .15; }
    const call = kind === 'scream' || kind === 'uh', p = call ? S.pitch ** .55 : S.pitch; k.tract = (k.tract || 1) * S.tract; k.t *= S.long; k.sub = Math.min(.95, k.sub * S.sub); k.rattle = Math.min(.97, k.rattle * S.sub ** .6); k.breath *= S.noise; k.vib = (k.vib || .018) * S.vib;
    k.f = k.f.map(v => f * p * v ** S.bend); d = throat(k);
    if (kind === 'boss' || kind === 'big') d = mix(d, throat({ ...k, f: k.f.map(v => v * 1.49), tract: k.tract * 1.12 }), .45); if (kind === 'bucket') d = inBucket(d);
    return [level(d, VR, call ? .24 : .2), VR];
  }
  // 三種卡通慘叫：哇啊～、呀～、嗚呃～；uh 是一般倒地的「呃」
  const SCREAMS = {
    waa: () => ({ f: [.85, rr(1.5, 1.75), .62], t: rr(.85, 1.15), vow: 'uaaao', sub: .12, rattle: .12, breath: .14, vib: .035, vibHz: rr(7, 9), drive: 1.7, atk: .05, rel: .5, top: .24 }),
    yaa: () => ({ f: [1.5, rr(2, 2.3), .95], t: rr(.6, .85), vow: 'iaaa', sub: .08, rattle: .08, breath: .12, vib: .03, vibHz: rr(8, 11), drive: 1.6, atk: .03, rel: .5, top: .16 }),
    uoe: () => ({ f: [.75, rr(1.1, 1.3), .5], t: rr(.8, 1.1), vow: any(['uoxx', 'uxou']), sub: .25, rattle: .2, breath: .2, vib: .06, vibHz: rr(5, 7), drive: 1.9, atk: .06, rel: .45, top: .3 })
  };
  const UH = () => ({ f: [1.1, 1.2, .6], t: rr(.16, .26), vow: any(['xv', 'vo', 'ax']), sub: .35, rattle: .15, breath: .35, drive: 2, atk: .012, rel: .6, top: .15 });

  const gap = (key, t) => { const n = ac.currentTime; if (n - (last[key] ?? -99) < t) return false; last[key] = n; return true; };
  // 近＝1、遠＝0
  const nearness = z => clamp(1 - Math.hypot((z.x || 0) * .6, (z.z ?? 0) - 4) / 36, 0, 1);
  function growl(z, shape) {
    if (!ready()) return; const kind = who(z), n = nearness(z), name = `v:${kind}:${shape || any(MIXES[kind])}:${style}`, size = { boss: 1.35, big: 1.15, runner: .85 }[kind] || 1;
    return shot('zom', name, { vol: size * (.12 + .88 * n ** 1.8), x: z.x, rate: rr(.92, 1.09), lowpass: 800 + 7000 * n ** 2 });
  }
  // 被炸飛的慘叫：由近飛遠，音高往下掉
  function scream(z, shape) {
    if (!ready()) return; const big = z.s > 1.5; return shot('yell', `v:scream:${shape || any(['waa', 'waa', 'yaa', 'uoe'])}:${style}`, { vol: big ? 1 : rr(.7, .9), x: z.x, rate: big ? rr(.55, .62) : rr(.9, 1.15), bend: .68, fade: .1, lowpass: 7000 });
  }
  const uh = z => shot('hit', `v:uh:-:${style}`, { vol: .75 * (.35 + .65 * nearness(z)), x: z.x, rate: z.s > 1.5 ? .6 : rr(.9, 1.15), lowpass: 4200 });

  // ---------- 遠處的一群低鳴：三層，越多隻疊越厚 ----------
  let crowd = null, groan = 1, tick = 0;
  const CROWD = 5;
  function crowdLayer(i) {
    const n = CROWD * VR, d = new Float32Array(n), names = ['growl', 'moan', 'moan'];
    for (let j = 0; j < 5 + i * 2; j++) { const b = take(`v:walker:${any(names)}:${style}`), v = b.getChannelData(0), at = Math.floor((j + Math.random() * .6) / (5 + i * 2) * n), r = rr(.72, 1.05) - i * .04, g = rr(.5, 1); for (let q = 0; q * r < v.length - 1; q++) d[(at + q) % n] += v[Math.floor(q * r)] * g; }
    const b = new AudioBuffer({ length: n, sampleRate: VR }); b.copyToChannel(level(d, VR, .16), 0); return b;
  }
  function murmur(count) {
    const t = ac.currentTime;
    if (!crowd) { crowd = { g: ac.createGain(), layers: [] }; const f = ac.createBiquadFilter(), h = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 950; h.type = 'highpass'; h.frequency.value = 190; crowd.g.connect(h); h.connect(f); f.connect(bus.zom); crowd.nodes = [crowd.g, h, f]; crowd.g.gain.value = 0; }
    if (crowd.layers.length < 3 && count > [3, 16, 34][crowd.layers.length]) { const i = crowd.layers.length, s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(); s.buffer = crowdLayer(i); s.loop = true; g.gain.value = 0; p.pan.value = [0, -.55, .55][i]; s.connect(g); g.connect(p); p.connect(crowd.g); s.start(t); crowd.layers.push({ s, g, nodes: [s, g, p] }); }
    crowd.layers.forEach((l, i) => l.g.gain.setTargetAtTime(clamp((count - [3, 16, 34][i]) / 16, 0, 1) * .55, t, .5));
    // 沒有人繼續呼叫（暫停、結算）時自己淡掉
    const g = crowd.g.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.22, t, .3); g.setTargetAtTime(0, t + .9, .25);
  }
  function crowdOff() { if (!crowd) return; const c = crowd; crowd = null; for (const l of c.layers) { l.s.stop(); for (const n of l.nodes) n.disconnect(); } for (const n of c.nodes) n.disconnect(); }
  // 每一格呼叫：殭屍越多，低吼越密
  function ambient(dt, zs) {
    if (muted || !ready() || ac.state !== 'running') return; refill(dt); tick -= dt; groan -= dt; if (tick > 0 && groan > 0) return;
    const list = zs.filter(z => !z.dead && z.kind !== 'rock' && z.z > -36); if (tick <= 0) { tick = .3; sweepOut(); murmur(list.length); } if (groan > 0) return; if (!list.length) { groan = .3; return; }
    groan = rr(.7, 1.3) * Math.max(.42, 1.5 - list.length * .03);
    // 多半挑近的叫，偶爾挑遠的，才有前後層次
    let z = any(list); if (Math.random() < .65) for (let i = 0; i < 3; i++) { const o = any(list); if (nearness(o) > nearness(z)) z = o; } growl(z);
  }

  // ---------- 打擊聲：瞬間爆點、主體、低頻、尾音 ----------
  const FR = 48000, room = t => new Float32Array(Math.floor(t * FR));
  // 有音高的一層：音高快速下墜；fold 越大越有力，fm 是金屬感
  function tone(d, f, to, t, vol, { at = 0, atk = .001, fold = 0, fall = 7, fm = 0, ratio = 1.41 } = {}) {
    const s = Math.floor(at * FR), n = Math.min(d.length - s, Math.floor(t * FR)); let p = 0, q = 0;
    for (let i = 0; i < n; i++) { const u = i / n, h = to + (f - to) * Math.exp(-fall * u); p += 6.28318 * h / FR; q += 6.28318 * h * ratio / FR; let y = Math.sin(p + (fm ? Math.sin(q) * fm * (1 - u) : 0)); if (fold) y = Math.tanh(y * (1 + fold)) / Math.tanh(1 + fold); d[s + i] += y * vol * Math.min(1, i / FR / atk) * Math.exp(-5 * u) * (1 - u); }
  }
  // 雜音的一層；crackle 是劈啪聲的疏密
  function dust(d, type, f, to, q, t, vol, { at = 0, atk = .0006, crackle = 0, fall = 5 } = {}) {
    const s = Math.floor(at * FR), n = Math.min(d.length - s, Math.floor(t * FR)), k = 1 / q; if (type !== 'hp') vol *= Math.min(3.5, Math.sqrt(12000 / f)); let a = 0, b = 0, g = 0, pop = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n; if (i % 32 === 0) g = Math.tan(Math.PI * Math.min(20000, f * (to / f) ** Math.min(1, u * 1.6)) / FR); let x = Math.random() * 2 - 1; if (crackle) { if (Math.random() < crackle / FR) pop = rr(.5, 1.6); pop *= .9965; x *= pop; }
      const h = (x - (k + g) * a - b) / (1 + g * (g + k)), m = g * h + a, l = g * m + b; a = g * h + m; b = g * m + l;
      d[s + i] += (type === 'lp' ? l : type === 'hp' ? h : m * k) * vol * Math.min(1, i / FR / atk) * Math.exp(-fall * u) * (1 - u);
    }
  }
  const finish = (d, drive = 1.4) => { let m = 1e-9; for (let i = 0; i < d.length; i++) { d[i] = Math.tanh(d[i] * drive); m = Math.max(m, Math.abs(d[i])); } const end = Math.min(d.length, 480); for (let i = 0; i < d.length; i++) d[i] *= .92 / m * Math.min(1, (d.length - 1 - i) / end); return [d, FR]; };
  const v = x => x * rr(.93, 1.07);
  const BAKE = {
    gun0() { const d = room(.42); dust(d, 'hp', 2600, 2000, .7, .012, .8); tone(d, v(620), 150, .12, .95, { fold: 1.2 }); dust(d, 'lp', v(3400), 520, .8, .17, .9); tone(d, v(170), 52, .22, .55, { fold: .6 }); dust(d, 'bp', v(820), 420, .9, .4, .22, { at: .03 }); return finish(d, 1.7); },
    gun1() { const d = room(.17); dust(d, 'bp', 2800, 2200, .8, .008, .55); tone(d, v(880), 260, .075, .5, { fm: .7, ratio: .5 }); dust(d, 'bp', v(1500), 700, .8, .06, .7); tone(d, v(200), 80, .08, .5, { fold: .5 }); dust(d, 'bp', 900, 500, .9, .16, .08, { at: .02 }); return finish(d, 1.3); },
    gun2() { const d = room(.62); dust(d, 'hp', 2200, 1600, .7, .014, .9); dust(d, 'lp', v(2800), 240, .8, .26, 1.1); dust(d, 'lp', 2000, 300, .8, .2, .6, { at: .022 }); tone(d, v(480), 130, .13, .8, { fold: 1.4 }); tone(d, v(130), 42, .3, .6, { fold: .9 }); dust(d, 'bp', v(1100), 600, .9, .55, .5, { at: .06, crackle: 90, fall: 3.5 }); return finish(d, 1.8); },
    gun3() { const d = room(.14); dust(d, 'bp', 2400, 1800, .8, .006, .5); tone(d, v(420), 150, .06, .8, { fold: 1 }); tone(d, v(180), 80, .06, .4); dust(d, 'bp', v(1250), 620, .8, .055, .6); tone(d, v(1750), 1500, .05, .07, { fm: .8 }); return finish(d, 1.3); },
    gun4() { const d = room(.5); dust(d, 'bp', 3000, 2400, .8, .012, .7); tone(d, v(1150), 150, .2, .5, { fm: 1.5, ratio: .5, fall: 5 }); tone(d, v(1420), 210, .24, .28, { fm: 2, ratio: 1.01, fall: 4 }); tone(d, v(140), 52, .24, .55, { fold: .8 }); dust(d, 'bp', v(2300), 1300, 1.6, .42, .6, { at: .02, crackle: 130, fall: 3 }); return finish(d, 1.5); },
    // 火力全開時墊在每幾發槍聲下面，厚度來自低頻與中頻，不加高音
    punch() { const d = room(.26); tone(d, v(150), 52, .2, .5, { fold: 1 }); tone(d, v(620), 190, .12, .95, { fold: .8 }); dust(d, 'lp', 1500, 300, .8, .12, .6); return finish(d, 1.5); },
    hit() { const d = room(.1); dust(d, 'bp', v(1300), 600, .9, .03, .9); tone(d, v(330), 130, .06, .8, { fold: .5 }); return finish(d, 1.2); },
    tin() { const d = room(.34), f = v(610); dust(d, 'bp', 2600, 1900, .9, .008, .4); tone(d, v(210), 110, .06, .6); for (const [r, g, t] of [[1, .5, .3], [1.83, .36, .24], [2.74, .24, .17], [3.9, .12, .1]]) tone(d, f * r * 1.02, f * r, t, g); return finish(d, 1.1); },
    kill() { const d = room(.26); dust(d, 'bp', 1800, 1200, .8, .01, .6); tone(d, v(520), 110, .1, .7, { fold: .4, fall: 6 }); dust(d, 'lp', v(1500), 260, .8, .15, .9); tone(d, v(130), 52, .18, .65); tone(d, v(300), v(620), .06, .16, { at: .05, atk: .01 }); return finish(d, 1.4); },
    big() { const d = room(.85); dust(d, 'lp', 2600, 300, .8, .05, .8); tone(d, v(260), 70, .16, .7, { fold: 1 }); tone(d, v(115), 36, .5, .65, { fold: 1 }); dust(d, 'lp', v(1400), 120, .8, .5, .9); tone(d, 95, 34, .3, .6, { at: .16, fold: 1 }); dust(d, 'bp', 700, 300, .8, .5, .35, { at: .16 }); return finish(d, 1.6); },
    boom() { const d = room(1); dust(d, 'hp', 1800, 1200, .7, .02, .7); dust(d, 'lp', v(2600), 130, .8, .5, 1.2); tone(d, v(320), 70, .14, .6, { fold: 1 }); tone(d, v(120), 36, .45, .65, { fold: 1.2 }); dust(d, 'bp', v(900), 420, .8, .9, .8, { at: .1, crackle: 60, fall: 3 }); return finish(d, 1.9); },
    pop() { const d = room(.42); dust(d, 'lp', v(2200), 260, .8, .2, 1); tone(d, v(300), 80, .1, .6, { fold: .8 }); tone(d, v(145), 50, .22, .55, { fold: .6 }); dust(d, 'bp', 900, 500, .8, .36, .5, { at: .05, crackle: 70, fall: 3.5 }); return finish(d, 1.5); },
    mega() { const d = room(1.9); dust(d, 'hp', 1500, 900, .7, .03, .8); dust(d, 'lp', 3600, 110, .8, 1, 1.3); tone(d, 380, 60, .22, .7, { fold: 1.4 }); tone(d, v(110), 32, .9, .75, { fold: 1.6 }); tone(d, v(160), 40, .5, .6, { at: .09, fold: 1 }); dust(d, 'bp', 800, 340, .7, 1.8, 1, { at: .14, crackle: 75, fall: 3 }); return finish(d, 2); },
    thoomp() { const d = room(.32); tone(d, v(300), 96, .26, .9, { fold: .5, fall: 5 }); dust(d, 'bp', v(620), 380, 1.4, .14, .8); dust(d, 'lp', 1800, 500, .8, .012, .5); return finish(d, 1.2); },
    frost() { const d = room(.45), f = v(1560); for (const [r, g, a] of [[1, .4, 0], [1.34, .32, .03], [1.79, .26, .06]]) tone(d, f * r * 1.05, f * r, .32, g, { at: a, atk: .004 }); dust(d, 'bp', 2600, 1500, .9, .3, .5, { atk: .02 }); return finish(d, 1); },
    spark() { const d = room(.3); dust(d, 'bp', v(2100), 1100, 1.3, .26, 1, { crackle: 170, fall: 3 }); tone(d, v(900), 220, .12, .4, { fm: 2.4, ratio: .5 }); tone(d, 160, 70, .1, .4); return finish(d, 1.2); },
    shatter() { const d = room(.6), f = v(520); dust(d, 'bp', 2400, 1500, .8, .03, .9); tone(d, v(260), 90, .1, .7, { fold: .8 }); for (const [r, g, t] of [[1, .42, .34], [1.57, .34, .28], [2.38, .26, .2], [3.3, .14, .14]]) tone(d, f * r * 1.04, f * r, t, g); for (let i = 0; i < 4; i++) tone(d, rr(1100, 2300), rr(1000, 1900), .09, .2, { at: rr(.1, .36) }); return finish(d, 1.3); },
    puff() { const d = room(.3); dust(d, 'lp', v(1500), 350, .7, .26, .7, { atk: .012 }); tone(d, v(260), v(620), .13, .45, { atk: .008, fall: 3 }); return finish(d, 1); },
    swish() { const d = room(.5); dust(d, 'bp', v(620), 1250, 1.3, .24, .7, { atk: .07, fall: 2.5 }); dust(d, 'bp', v(1100), 560, 1.3, .26, .45, { at: .22, atk: .08, fall: 2.5 }); return finish(d, 1); },
    chip() { const d = room(.28), f = v(1900); for (const [r, a] of [[1, 0], [1.41, .025], [1.87, .055]]) tone(d, f * r, f * r * .98, .16, .4, { at: a }); dust(d, 'bp', 3000, 2200, .9, .02, .6); tone(d, 420, 200, .05, .4); return finish(d, 1); }
  };

  // ---------- 火力全開：5 秒的能量底噪 ----------
  let bed = null, rageEnd = 0;
  const RAGE = 5, raging = () => ac.currentTime < rageEnd;
  function bedOn(at = .3, len = RAGE) {
    bedOff(.02); const t = ac.currentTime, end = t + len, g = ac.createGain(), f = ac.createBiquadFilter(), m = ac.createGain(), nodes = [g, f, m], src = []; f.type = 'lowpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(950, end);
    for (const [h, type, vol] of [[73.4, 'sawtooth', .5], [110.3, 'sawtooth', .34], [220.9, 'triangle', .4]]) { const o = ac.createOscillator(), k = ac.createGain(); o.type = type; o.frequency.value = h; k.gain.value = vol; o.connect(k); k.connect(f); src.push(o); nodes.push(o, k); }
    // 每秒 5 下的脈動，像心跳加速
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5; lg.gain.value = .4; m.gain.value = .6; l.connect(lg); lg.connect(m.gain); src.push(l); nodes.push(l, lg);
    f.connect(m); m.connect(g); g.connect(bus.ui); g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(.11, t + at + .25); g.gain.setValueAtTime(.11, end - .2); g.gain.linearRampToValueAtTime(0, end); for (const o of src) { o.start(t); o.stop(end + .02); }
    const me = { g, src }; bed = me; rageEnd = end; src[0].onended = () => { for (const n of nodes) n.disconnect(); if (bed === me) bed = null; };
  }
  // 每一格告知火力全開還剩幾秒：暫停再繼續、或中途取消靜音時，依剩餘時間把底噪和加厚槍聲接回來
  function rage(left) { if (left > .6 && !muted && ready() && ac.state === 'running' && !raging()) bedOn(.05, left); }
  function bedOff(fade = .12) { rageEnd = 0; if (!bed) return; const t = ac.currentTime, b = bed; bed = null; b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0, t, fade / 3); for (const o of b.src) o.stop(t + fade + .02); }

  // ---------- 貫穿雷射：射擊時每一格呼叫 beam(line.beam)，0 是停、1.5 是火力全開 ----------
  let ray = null;
  function beam(on) {
    if (!on || muted || !ready() || ac.state !== 'running') { beamOff(); return; }
    const t = ac.currentTime, hot = on > 1; if (ray && t > ray.end) ray = null;
    if (!ray) {
      const g = ac.createGain(), f = ac.createBiquadFilter(), w = ac.createGain(), nodes = [g, f, w], src = []; g.gain.value = 0; f.type = 'lowpass'; f.Q.value = .9; f.frequency.value = 1100;
      for (const [h, type, vol] of [[110, 'sawtooth', .34], [165.6, 'sawtooth', .22], [331, 'triangle', .36], [442, 'sine', .2]]) { const o = ac.createOscillator(), k = ac.createGain(); o.type = type; o.frequency.setValueAtTime(h * 1.5, t); o.frequency.exponentialRampToValueAtTime(h, t + .09); k.gain.value = vol; o.connect(k); k.connect(f); src.push(o); nodes.push(o, k); }
      // 慢慢起伏，聽久不死板
      const l = ac.createOscillator(); l.frequency.value = 3.3; w.gain.value = 260; l.connect(w); w.connect(f.frequency); src.push(l); nodes.push(l); f.connect(g); g.connect(bus.gun);
      for (const o of src) o.start(t); src[0].onended = () => { for (const n of nodes) n.disconnect(); }; ray = { g, f, src, next: 0, hot: false }; if (gap('ray', .25)) hiss(700, 1900, .1, .3, 'bandpass', 0, bus.gun);
    }
    if (t < ray.next && hot === ray.hot) return; ray.next = t + .08; ray.hot = hot; ray.end = t + .45;
    // 先排好收尾：0.2 秒內沒再被呼叫就自己淡掉並拆掉
    const a = ray.g.gain; a.cancelScheduledValues(t); a.setTargetAtTime(hot ? .36 : .27, t, .02); a.setTargetAtTime(0, t + .2, .03); ray.f.frequency.setTargetAtTime(hot ? 1500 : 1100, t, .05); for (const o of ray.src) o.stop(ray.end);
  }
  function beamOff() { if (!ray) return; const t = ac.currentTime, b = ray; ray = null; if (b.end < t) return; b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0, t, .022); for (const o of b.src) o.stop(t + .12); }

  // ---------- 各種音效 ----------
  const chord = (list, t, type, vol, gap = .08, at = 0, to) => list.forEach((f, i) => osc(f, f, t, type, vol, at + i * gap, to));
  // 柔和的鈴聲：基音加一點高八度
  const bell = (list, t, vol, gap = .07, at = 0, to) => list.forEach((f, i) => { osc(f, f, t, 'triangle', vol, at + i * gap, to); osc(f * 2.003, f * 2, t * .55, 'sine', vol * .3, at + i * gap, to); });
  const gun = (name, vol) => e => { const hot = raging(); shot('gun', name, { vol: vol * rr(.92, 1.05) * (hot ? 1.06 : 1), x: (e.x || 0) * .5, rate: rr(.95, 1.05) * (hot ? .94 : 1) }); if (hot && gap('punch', .1)) shot('gun', 'punch', { vol: .75, x: (e.x || 0) * .5 }); };
  const far = e => .5 + .5 * nearness(e), thing = (kind, name, vol) => e => shot(kind, name, { vol: vol * far(e), x: e.x || 0, lowpass: 2500 + 12000 * nearness(e) ** 1.5 });
  const FX = {
    gun0: gun('gun0', .92), gun1: gun('gun1', .8), gun2: gun('gun2', 1), gun3: gun('gun3', .88), gun4: gun('gun4', 1),
    hit: thing('hit', 'hit', .6), tin: thing('hit', 'tin', .5), kill: thing('hit', 'kill', .72), big: thing('boom', 'big', 1), boom: thing('boom', 'boom', .95), pop: thing('boom', 'pop', .62),
    mortar(e) { FX.turretFire(e); }, zap: thing('tower', 'spark', .6), turretFire: thing('tower', 'thoomp', .8), turretIce: thing('tower', 'frost', .62), turretZap: thing('tower', 'spark', .85), iceHit: thing('hit', 'chip', .34),
    rattle(e) { const p = place('ui', e.x, 4); for (let i = 0; i < 9; i++) { osc(700 + i % 2 * 260, 480, .07, 'square', .05, i * .32, p); hiss(3400, 1800, .07, .13, 'bandpass', i * .32, p, 4); } }, fence() { shot('boom', 'big', { vol: .8 }); hiss(3600, 500, .55, .4, 'bandpass'); osc(880, 300, .4, 'square', .06); },
    drop() { bell([880, 1175, 880, 1175], .16, .15, .15); }, land() { shot('boom', 'big', { vol: .8 }); }, tick() { osc(660, 700, .05, 'triangle', .16); },
    open() { bell([523, 659, 784, 1047], .22, .2, .06); }, upgrade() { bell([392, 523, 659, 784, 1047, 1319], .34, .15, .07); chord([196, 262, 330], .5, 'triangle', .18, .1); },
    ready() { bell([784, 988, 1319], .26, .2, .09); },
    // 流星雨大招（第 2～10 關）
    ult() { duck(.45, .9); osc(90, 620, .7, 'sawtooth', .2, 0, bus.top); hiss(300, 4200, .8, .5, 'lowpass', 0, bus.top); shot('top', 'big', { vol: .75 }); },
    warn() { for (const a of [0, .17]) { osc(520, 520, .12, 'triangle', .4, a); osc(520, 520, .1, 'square', .07, a); }; },
    tower() { osc(180, 120, .16, 'square', .12); osc(980, 980, .09, 'triangle', .1); osc(780, 780, .1, 'triangle', .1, .12); }, ouch() { osc(420, 130, .18, 'sawtooth', .15); }, down() { chord([392, 330, 262, 196], .22, 'triangle', .22, .12); }, up() { chord([330, 440, 660], .2, 'triangle', .2, .08); },
    roar(e) { duck(.6, .9); shot('top', `v:boss:growl:${style}`, { vol: 1.5, x: e.x, rate: .86 }); hiss(600, 180, 1.1, .2, 'bandpass', 0, bus.top); }, laser() { osc(240, 950, .8, 'sawtooth', .12); hiss(2600, 4200, .8, .18, 'bandpass'); },
    won() { chord([523, 659, 784, 1047, 784, 1047], .3, 'square', .07, .12); chord([262, 330, 392, 523], .5, 'triangle', .2, .18); }, lost() { osc(120, 24, 1, 'sine', .6, 0, bus.top); hiss(2200, 60, 1.1, .5, 'lowpass', 0, bus.top); chord([330, 294, 247, 196], .4, 'triangle', .18, .25); },
    tide() { for (let i = 0; i < 3; i++) { osc(330, 560, .42, 'sawtooth', .1, i * .5); osc(330, 560, .42, 'triangle', .3, i * .5); }; }, spit(e) { osc(520, 190, .17, 'sine', .15, 0, place('ui', e.x)); }, heal() { bell([880, 1175], .14, .09, .06); }, clang(e) { shot('hit', 'tin', { vol: .3, x: e.x, rate: 1.5 }); }, throw() { hiss(400, 1600, .4, .3, 'bandpass'); },
    // 守住防線
    leak(e) { const p = place('ui', e.x); osc(560, 210, .26, 'triangle', .34, 0, p); osc(280, 120, .2, 'square', .07, .02, p); shot('hit', 'kill', { vol: .6, x: e.x, rate: .7 }); },
    leakBig(e) { const p = place('ui', e.x); duck(.55, .45); shot('top', 'big', { vol: .75, x: e.x }); osc(480, 120, .5, 'sawtooth', .13, 0, p); osc(640, 160, .5, 'triangle', .3, 0, p); osc(440, 110, .4, 'triangle', .26, .22, p); },
    danger(e) { const p = place('ui', e.x ?? [-10, 0, 10][e.lane]); duck(.72, .3); for (const [f, a] of [[740, 0], [988, .12]]) { osc(f, f, .2, 'triangle', .62, a, p); osc(f, f, .14, 'square', .07, a, p); } },
    rescue() { duck(.3, 1.3); shot('top', 'mega', { vol: 1 }); hiss(4200, 200, 1.1, .3, 'bandpass', .02, bus.top); bell([523, 784, 1047, 1568], .6, .24, .1, .3); chord([131, 196, 262], .9, 'triangle', .2, 0, .3); },
    gateOpen() { hiss(350, 2400, .4, .3, 'bandpass', 0, bus.ui, 1, true); osc(110, 220, .35, 'triangle', .22); bell([659, 880, 1175], .32, .17, .09, .22); },
    gatePick(e) { const p = place('ui', e.x); shot('hit', 'kill', { vol: .5, rate: 1.2 }); chord([262, 392, 523], .4, 'triangle', .17, .015, 0, p); bell([784, 1047, 1319], .3, .19, .07, .05, p); },
    evolve() {
      duck(.4, 1.5); hiss(300, 3600, .42, .4, 'bandpass', 0, bus.top, 1, true); osc(130, 780, .42, 'sawtooth', .1, 0, bus.top); shot('top', 'mega', { vol: .78, at: .42, rate: 1.1 });
      for (const f of [131, 196, 262, 330]) osc(f, f, 1.3, 'sawtooth', .05, .44); bell([523, 659, 784, 1047, 1319, 1568], .5, .2, .085, .44); bell([1047, 1319, 1568, 2093], .7, .13, .05, 1.05); for (let i = 0; i < 7; i++) osc(rr(1800, 3000), rr(1800, 3000), .09, 'sine', .07, .95 + i * .1, place('ui', rr(-13, 13)));
    },
    itemDrop(e) { const p = place('ui', e.x); osc(1250, 420, .34, 'sine', .26, 0, p); osc(190, 90, .12, 'sine', .5, .33, p); bell([988, 1319], .2, .16, .08, .38, p); },
    itemPick(e) { const p = place('ui', e.x); bell([659, 880, 1319, 1760], .22, .22, .045, 0, p); hiss(1500, 3200, .16, .14, 'bandpass', 0, p); }, itemSoon(e) { const p = place('ui', e.x); osc(1175, 1150, .06, 'triangle', .22, 0, p); osc(880, 860, .06, 'triangle', .2, .12, p); },
    waveStart(e) { if (e.last) FX.tide(); shot('boom', 'big', { vol: .6 }); for (const [f, a, t] of [[147, 0, .5], [220, .04, .5], [196, .46, .8], [294, .5, .8]]) { osc(f, f * 1.01, t, 'sawtooth', .1, a); osc(f * 2, f * 2.01, t, 'triangle', .13, a); } },
    breathe() { hiss(900, 280, 1.1, .16, 'bandpass'); chord([262, 330, 392, 523], 1.1, 'triangle', .12, .1); chord([523, 659], .9, 'sine', .07, .16, .25); },
    // 第 2～10 關的敵人與 BOSS
    hop(e) { const p = place('ui', e.x), d = e.dir || 1; osc(330, 700, .13, 'triangle', .5, 0, p); osc(440, 960, .15, 'triangle', .46, .14, place('ui', (e.x || 0) + d * 4)); },
    bonk(e) { shot('hit', 'tin', { vol: .8 * far(e), x: e.x, rate: .78 }); },
    plate(e) { shot('hit', 'shatter', { vol: .95 * far(e), x: e.x }); },
    // BOSS 暈倒時一次消失很多隻：同一批最多 4 聲，錯開播放
    poof(e) { const t = ac.currentTime; if (t - (last.puffs ?? -9) > .6) { last.puffs = t; puffs = 0; } if (puffs < 4) shot('hit', 'puff', { vol: .5 - puffs * .07, x: e.x, at: puffs++ * .09 }); },
    summon(e) {
      duck(.65, .7); for (const [f, to, x] of [[98, 262, -5], [139, 370, 5], [196, 554, 0]]) { const p = place('ui', x); osc(f, to, 1.15, 'triangle', .22, 0, p); osc(f * 1.012, to * 1.02, 1.15, 'sawtooth', .05, 0, p); }
      hiss(260, 1900, 1.1, .3, 'bandpass', 0, bus.ui, 2.5, true); shot('top', `v:boss:moan:${style}`, { vol: .7, x: e.x, rate: 1.15 });
    },
    // BOSS 登場：三下越來越近的重步，長音越來越強，約 2.4 秒後接 roar
    boss(e) {
      duck(.6, 2.2); for (let i = 0; i < 3; i++) shot('top', 'big', { vol: .5 + i * .2, x: e.x, at: .1 + i * .75, rate: .74 - i * .03 });
      const t = ac.currentTime; for (const [f, type, vol] of [[73.4, 'sawtooth', .16], [77.8, 'sawtooth', .12], [146.8, 'triangle', .3], [220, 'triangle', .16], [311, 'triangle', .12]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.06, t + 2.5); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + 2.2); g.gain.linearRampToValueAtTime(.0001, t + 2.9); o.connect(g); g.connect(bus.top); o.start(t); o.stop(t + 2.95); track('osc', o, [o, g], t + 2.95); }
    },
    tired(e) { duck(.55, .9); shot('top', 'big', { vol: .7, x: e.x }); osc(620, 130, .75, 'triangle', .28, .04); [1175, 988, 1109, 932, 1047, 880, 988, 831].forEach((f, i) => osc(f, f * .94, .16, 'sine', .2 - i * .016, .35 + i * .13, place('ui', i % 2 ? 9 : -9))); },
    trip(e) { duck(.5, .5); shot('top', 'big', { vol: 1, x: e.x, rate: .82 }); shot('top', 'boom', { vol: .5, x: e.x, at: .2, rate: .9 }); osc(420, 110, .3, 'triangle', .2, 0, place('ui', e.x)); },
    blade() { shot('hit', 'swish', { vol: .3, x: -7 }); shot('hit', 'swish', { vol: .3, x: 7, at: .03 }); },
    rageOn() {
      duck(.38, .8); hiss(260, 3400, .3, .6, 'bandpass', 0, bus.top, .9, true); osc(110, 700, .3, 'sawtooth', .12, 0, bus.top); shot('top', 'mega', { vol: 1, at: .28 });
      for (const f of [147, 220, 294, 440]) { osc(f, f, 1, 'sawtooth', .07, .29, bus.top); osc(f * 2, f * 2, .5, 'triangle', .08, .29, bus.top); } osc(1200, 300, .5, 'triangle', .14, .29, bus.top); bedOn(.3);
    },
    rageEnd() { bedOff(); osc(620, 90, .5, 'triangle', .3); osc(310, 60, .5, 'sawtooth', .07); hiss(2400, 260, .5, .3, 'bandpass'); osc(95, 50, .16, 'sine', .4, .42); },
    freezeAll() { duck(.45, .8); hiss(3600, 700, 1.1, .4, 'bandpass', 0, bus.top, .8); bell([2093, 1760, 1397, 1175, 880, 698], .5, .17, .055, 0, bus.top); for (let i = 0; i < 5; i++) shot('top', 'chip', { vol: .4, at: .1 + i * rr(.09, .13), x: rr(-12, 12), rate: rr(.7, 1.1) }); osc(160, 48, .5, 'sine', .5, .34, bus.top); }
  };
  // 同一種音效太密時略過，避免吵成一團。
  let puffs = 0;
  const GAP = { hop: .14, plate: .12, bonk: .15, summon: 1, boss: 3, tired: 1, trip: .5, blade: .45, rattle: .5, spit: .12, throw: .2, ouch: .2, gun1: .055, gun3: .055, gun0: .06, gun2: .09, gun4: .09, hit: .05, kill: .06, boom: .08, big: .12, zap: .12, tin: .09, tower: .35, clang: .2, tick: .1, warn: .25, pop: .11, mortar: .15, turretFire: .15, turretZap: .12, turretIce: .3, iceHit: .12, leak: .14, leakBig: .4, danger: 1.3, itemSoon: .4, itemDrop: .2, itemPick: .12, gateOpen: .5, gatePick: .3, evolve: 1, waveStart: 1, rescue: 1.5, breathe: 2, rageOn: 1, rageEnd: .5, freezeAll: .8, roar: .8, land: .3, fence: .3 };
  function play(name, e = {}) { if (muted || !ready() || !FX[name] || !gap(name, GAP[name] || 0)) return; sweepOut(); FX[name](e); }
  // 大招一次打倒很多隻，只挑一部分慘叫
  function yell(e) {
    const rage = e.how === 'rage'; if (Math.random() < (rage ? .3 : .6) && ac.currentTime - (last.yell ?? -9) > (rage ? .55 : .24)) { const z = e.z; if (rage && live.filter(v => v.kind === 'yell' && v.end > ac.currentTime).length > 1) return true; last.yell = ac.currentTime; scream(z); return true; }
    return false;
  }
  function event(e) {
    if (muted || !ready()) return; const at = typeof e.z === 'object' && e.z || e, pos = { ...e, x: at.x, z: typeof at.z === 'number' ? at.z : 0 };
    if (e.type === 'won' || e.type === 'lost') bedOff(); if (e.type === 'gatePick' && e.evo) return; // 進化另有 evolve，不重複發聲
    if (e.type === 'breathe' && ac.currentTime - (last.tired ?? -9) < .5) return; // BOSS 暈倒的聲音已經夠了
    if (e.type === 'danger') { if (!gap('lane' + e.lane, 3.5)) return; }
    const k = { won: 'won', lost: 'lost', ready: 'ready', ult: 'ult', drop: 'drop', land: 'land', open: 'open', upgrade: 'upgrade', fence: 'fence', rattle: 'rattle', tide: 'tide', roar: 'roar', rage: 'roar', kingUlt: 'roar', down: 'down', up: 'up', ouch: 'ouch', zap: 'zap', spit: 'spit', heal: 'heal', clang: 'clang', throw: 'throw', warn: 'warn', bucket: 'bonk', slam: 'boom', bossDown: 'mega', shieldOn: 'up', boom: e.how === 'bomb' || e.how === 'rage' ? 'pop' : 'boom', leak: e.n > 1 || e.big ? 'leakBig' : 'leak', save: 'rescue', pick: e.evo ? 'evolve' : 'gatePick', gates: 'gateOpen', hurry: 'tick', wave: e.last ? 'tide' : 'waveStart', item: 'itemDrop', got: 'itemPick', mortar: 'turretFire' }[e.type];
    if (e.type === 'shot') play('gun' + e.gun, pos); else if (e.type === 'hit') { if (e.how !== 'laser') play(e.how === 'ice' ? 'iceHit' : e.kind === 'bucket' || e.kind === 'giant' ? 'tin' : 'hit', pos); }
    else if (e.type === 'kill') { if (e.how === 'meteor' || e.how === 'rage') yell(e); else if (Math.random() < .14 && gap('uh', .8)) uh(pos); play(at.s > 1.5 ? 'big' : 'kill', pos); }
    else if (e.type === 'towerHit') play('tower'); else if (e.type === 'strike') play(e.m.kind === 'laser' ? 'laser' : e.m.kind === 'spit' ? 'hit' : 'boom', e.m.x === undefined ? {} : { x: e.m.x, z: e.m.z }); else if (k === 'mega') { duck(.4, 1); shot('top', 'mega', { x: pos.x }); } else if (k || FX[e.type]) play(k || e.type, pos);
    if ((e.type === 'got' || e.type === 'itemPick') && e.kind === 'nuke') shot('top', 'mega', { vol: .8 });
  }
  // 暫停、離開、重玩：把還在響的聲音、底噪、群體低鳴全部收乾淨
  function stop() {
    song = null; if (!out || out.context !== ac) return; const t = ac.currentTime; bedOff(.05); beamOff(); crowdOff(); groan = .5; low = { v: 1, end: 0 };
    gate.gain.cancelScheduledValues(t); gate.gain.setTargetAtTime(0, t, .01); gate.gain.setValueAtTime(1, t + .08);
    for (const v of live) { if (v.off) continue; try { v.src.stop(t + .07); } catch { /* 已經停了 */ } v.end = Math.min(v.end, t + .07); }
    for (const k in ducks) { ducks[k].gain.cancelScheduledValues(t); ducks[k].gain.setTargetAtTime(1, t, .02); }
  }

  // ---------- 音樂：每首 4 小節和弦，16 分音符一格 ----------
  const SONGS = {
    town: { bpm: 138, roots: [45, 45, 41, 43], lead: '9..c..e.g.e.c.9.|9..c..e.h.g.e.c.|5..9..c.e.c.9.5.|7..b..e.d.b.7.8.' },
    base: { bpm: 148, roots: [40, 40, 36, 38], lead: '4.47.4b.a.747.2.|4.47.4b.c.b.7.b.|0.47.0c.b.7.4.7.|2.69.2e.d.9.6.3.' },
    boss: { bpm: 162, roots: [38, 38, 39, 37], lead: '2525a.9.2525d.c.|e.d.a.9.e.g.h.e.|3737b.a.3737f.e.|1414a.8.d.a.8.4.' }
  };
  const hz = m => 440 * 2 ** ((m - 69) / 12), DIG = '0123456789abcdefgh';
  function music(name) { warm(); if (out) bedOff(); if (song !== name) { song = name; step = 0; next = 0; } }
  function pump(tense) {
    if (!song || !musicOn || !ready() || ac.state !== 'running') return; const s = SONGS[song], d = 60 / (s.bpm * (tense ? 1.08 : 1)) / 4; if (next < ac.currentTime - .2) next = ac.currentTime + .05;
    while (next < ac.currentTime + .18) {
      const at = Math.max(0, next - ac.currentTime), bar = Math.floor(step / 16) % 4, i = step % 16, root = s.roots[bar], full = Math.floor(step / 64) % 2 || song === 'boss' || tense;
      if (i % 4 === 0) osc(150, 40, .14, 'sine', .7, at, bus.song); if (i % 8 === 4) { hiss(2200, 900, .13, .42, 'bandpass', at, bus.song); osc(220, 120, .08, 'triangle', .3, at, bus.song); } if (i % 2 === 0 || tense) hiss(8000, 6000, .035, i % 4 === 2 ? .2 : .1, 'highpass', at, bus.song);
      if (i % 2 === 0 || i % 16 === 11) osc(hz(root + (i % 8 === 6 ? 12 : 0)), hz(root + (i % 8 === 6 ? 12 : 0)), d * 1.7, 'sawtooth', .3, at, bus.song);
      if (i % 8 === 0 && full) for (const n of [12, 15 + (bar > 1 ? 1 : 0), 19]) osc(hz(root + n), hz(root + n), d * 5, 'triangle', .13, at, bus.song);
      const c = s.lead.split('|')[bar][i]; if (full && c !== '.') osc(hz(60 + DIG.indexOf(c)), hz(60 + DIG.indexOf(c)), d * 1.6, 'square', .13, at, bus.song);
      step++; next += d;
    }
  }
  return {
    play, event, ambient, music, pump, stop, rage, beam, get raging() { return bed && raging() ? rageEnd - ac.currentTime : 0; }, growl, scream,
    mute(v) { muted = v; if (v && out) beamOff(); if (out) fxBus.gain.value = v ? 0 : 1; }, setMusic(v) { musicOn = v; next = 0; if (out) songBus.gain.value = v ? .24 : 0; },
    setStyle(v) { if (STYLES[v]) { style = v; if (out) crowdOff(); for (const k in pool) if (k.includes(':')) delete pool[k]; } },
    get muted() { return muted; }, get musicOn() { return musicOn; }, get song() { return song; }, get style() { return style; }, get live() { return live.length + rooms.length; }
  };
})();
