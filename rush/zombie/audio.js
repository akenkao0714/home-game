// 「殭屍來了！」音效與音樂：全部即時合成，不需要音檔。使用 art.js 共用的 AudioContext（ac）。
const ZombieSound = (() => {
  'use strict';
  let out = null, fxBus, songBus, noise, muted = false, musicOn = true, song = null, step = 0, next = 0, last = {};
  function ready() {
    if (!ac) return false; if (out && out.context === ac) return true;
    out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 6; out.connect(ac.destination);
    fxBus = ac.createGain(); fxBus.gain.value = muted ? 0 : .8; fxBus.connect(out); songBus = ac.createGain(); songBus.gain.value = musicOn ? .24 : 0; songBus.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return true;
  }
  function osc(f, to, t, type, vol, at = 0, bus = fxBus) {
    const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(Math.max(1, to), a + t);
    g.gain.setValueAtTime(.0001, a); g.gain.linearRampToValueAtTime(vol, a + .004); g.gain.exponentialRampToValueAtTime(.0001, a + t); o.connect(g); g.connect(bus); o.start(a); o.stop(a + t + .02);
  }
  function hiss(f, to, t, vol, type = 'lowpass', at = 0, bus = fxBus, q = .8) {
    const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), a = ac.currentTime + at; n.buffer = noise; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, a); b.frequency.exponentialRampToValueAtTime(Math.max(20, to), a + t);
    g.gain.setValueAtTime(vol, a); g.gain.exponentialRampToValueAtTime(.0001, a + t); n.connect(b); b.connect(g); g.connect(bus); n.start(a, Math.random() * .5); n.stop(a + t + .02);
  }
  const chord = (list, t, type, vol, gap = .08) => list.forEach((f, i) => osc(f, f, t, type, vol, i * gap));
  const FX = {
    gun0() { osc(190, 38, .24, 'sine', .75); hiss(3600, 240, .2, .5); osc(90, 40, .12, 'square', .16); },
    gun1() { osc(620, 190, .055, 'square', .1); hiss(5200, 1600, .045, .17, 'highpass'); },
    gun2() { osc(140, 32, .32, 'sine', .8); hiss(2600, 160, .4, .62); hiss(900, 300, .5, .2, 'bandpass', .05); },
    gun3() { osc(210, 70, .05, 'sawtooth', .17); hiss(3000, 700, .045, .24); },
    gun4() { osc(1500, 170, .2, 'sawtooth', .16); osc(70, 46, .24, 'square', .2); hiss(7000, 2400, .17, .24, 'bandpass', 0, fxBus, 3); },
    gun5() { for (let i = 0; i < 3; i++) hiss(700, 3400, .22, .19, 'bandpass', i * .05); osc(120, 60, .2, 'sine', .3); },
    hit() { osc(240, 110, .05, 'triangle', .13); hiss(1400, 500, .035, .09); }, tin() { osc(1250, 900, .09, 'square', .07); osc(1870, 1500, .12, 'triangle', .09); },
    kill() { osc(340, 65, .13, 'triangle', .22); hiss(1000, 200, .11, .21); }, big() { osc(130, 28, .6, 'sine', .7); hiss(800, 90, .5, .4); },
    boom() { osc(115, 26, .5, 'sine', .8); hiss(2000, 80, .5, .52); }, zap() { osc(900, 140, .13, 'sawtooth', .07); hiss(6000, 2500, .1, .11, 'bandpass', 0, fxBus, 3); },
    rattle() { for (let i = 0; i < 9; i++) { osc(700 + i % 2 * 260, 480, .07, 'square', .07, i * .32); hiss(3800, 2000, .07, .15, 'bandpass', i * .32, fxBus, 4); } }, fence() { osc(150, 36, .4, 'sine', .6); hiss(4200, 500, .55, .42, 'bandpass'); osc(880, 300, .4, 'square', .08); },
    drop() { chord([880, 1175, 880, 1175], .14, 'square', .08, .15); }, land() { osc(95, 30, .4, 'sine', .8); hiss(900, 100, .35, .4); }, tick() { osc(660, 700, .05, 'square', .06); },
    open() { chord([523, 659, 784, 1047], .2, 'triangle', .2, .06); }, upgrade() { chord([392, 523, 659, 784, 1047, 1319], .32, 'square', .08, .07); chord([196, 262, 330], .5, 'triangle', .18, .1); },
    ready() { chord([784, 988, 1319], .22, 'triangle', .2, .09); }, ult() { osc(90, 620, .7, 'sawtooth', .15); hiss(300, 4200, .8, .3); }, warn() { osc(520, 520, .1, 'square', .09); osc(520, 520, .1, 'square', .09, .17); },
    tower() { osc(180, 120, .16, 'square', .13); osc(980, 980, .09, 'square', .07); osc(780, 780, .1, 'square', .07, .12); }, ouch() { osc(420, 130, .18, 'sawtooth', .17); }, down() { chord([392, 330, 262, 196], .22, 'triangle', .22, .12); }, up() { chord([330, 440, 660], .2, 'triangle', .2, .08); },
    roar() { osc(85, 42, 1.1, 'sawtooth', .4); osc(128, 50, 1, 'square', .15); hiss(700, 160, 1.1, .4, 'bandpass'); }, laser() { osc(240, 950, .8, 'sawtooth', .17); hiss(3000, 5200, .8, .2, 'bandpass'); },
    won() { chord([523, 659, 784, 1047, 784, 1047], .3, 'square', .09, .12); chord([262, 330, 392, 523], .5, 'triangle', .2, .18); }, lost() { osc(120, 24, 1, 'sine', .8); hiss(2200, 60, 1.1, .6); chord([330, 294, 247, 196], .4, 'triangle', .15, .25); },
    tide() { for (let i = 0; i < 3; i++) osc(330, 560, .42, 'sawtooth', .11, i * .5); }, spit() { osc(520, 190, .17, 'sine', .15); }, heal() { chord([880, 1175], .12, 'triangle', .1, .06); }, clang() { osc(1600, 1300, .08, 'triangle', .05); }, throw() { hiss(400, 1600, .4, .3, 'bandpass'); }
  };
  // 同一種音效太密時略過，避免吵成一團。
  const GAP = { hit: .045, kill: .05, boom: .055, zap: .1, tin: .07, tower: .35, clang: .18, tick: .1, warn: .25 };
  function play(name) { if (muted || !ready() || !FX[name]) return; const t = ac.currentTime; if (t - (last[name] ?? -9) < (GAP[name] || 0)) return; last[name] = t; FX[name](); }
  function event(e) {
    const k = { won: 'won', lost: 'lost', ready: 'ready', ult: 'ult', drop: 'drop', land: 'land', open: 'open', upgrade: 'upgrade', fence: 'fence', rattle: 'rattle', tide: 'tide', roar: 'roar', rage: 'roar', kingUlt: 'roar', down: 'down', up: 'up', ouch: 'ouch', zap: 'zap', spit: 'spit', heal: 'heal', clang: 'clang', throw: 'throw', warn: 'warn', bucket: 'tin', slam: 'boom', bossDown: 'big', shieldOn: 'up', boom: 'boom' }[e.type];
    if (e.type === 'shot') play('gun' + e.gun); else if (e.type === 'hit') { if (e.how !== 'laser') play(e.kind === 'bucket' || e.kind === 'giant' ? 'tin' : 'hit'); }
    else if (e.type === 'kill') play(e.z.s > 1.5 ? 'big' : 'kill'); else if (e.type === 'towerHit') play('tower'); else if (e.type === 'strike') play(e.m.kind === 'laser' ? 'laser' : e.m.kind === 'spit' ? 'hit' : 'boom'); else if (k) play(k);
  }
  // ---------- 音樂：每首 4 小節和弦，16 分音符一格 ----------
  const SONGS = {
    town: { bpm: 138, roots: [45, 45, 41, 43], lead: '9..c..e.g.e.c.9.|9..c..e.h.g.e.c.|5..9..c.e.c.9.5.|7..b..e.d.b.7.8.' },
    base: { bpm: 148, roots: [40, 40, 36, 38], lead: '4.47.4b.a.747.2.|4.47.4b.c.b.7.b.|0.47.0c.b.7.4.7.|2.69.2e.d.9.6.3.' },
    boss: { bpm: 162, roots: [38, 38, 39, 37], lead: '2525a.9.2525d.c.|e.d.a.9.e.g.h.e.|3737b.a.3737f.e.|1414a.8.d.a.8.4.' }
  };
  const hz = m => 440 * 2 ** ((m - 69) / 12), DIG = '0123456789abcdefgh';
  function music(name) { if (song !== name) { song = name; step = 0; next = 0; } }
  function pump(tense) {
    if (!song || !musicOn || !ready() || ac.state !== 'running') return; const s = SONGS[song], d = 60 / (s.bpm * (tense ? 1.08 : 1)) / 4; if (next < ac.currentTime - .2) next = ac.currentTime + .05;
    while (next < ac.currentTime + .18) {
      const at = Math.max(0, next - ac.currentTime), bar = Math.floor(step / 16) % 4, i = step % 16, root = s.roots[bar], full = Math.floor(step / 64) % 2 || song === 'boss' || tense;
      if (i % 4 === 0) osc(150, 40, .14, 'sine', .7, at, songBus); if (i % 8 === 4) { hiss(2200, 900, .13, .42, 'bandpass', at, songBus); osc(220, 120, .08, 'triangle', .3, at, songBus); } if (i % 2 === 0 || tense) hiss(8000, 6000, .035, i % 4 === 2 ? .2 : .1, 'highpass', at, songBus);
      if (i % 2 === 0 || i % 16 === 11) osc(hz(root + (i % 8 === 6 ? 12 : 0)), hz(root + (i % 8 === 6 ? 12 : 0)), d * 1.7, 'sawtooth', .3, at, songBus);
      if (i % 8 === 0 && full) for (const n of [12, 15 + (bar > 1 ? 1 : 0), 19]) osc(hz(root + n), hz(root + n), d * 5, 'triangle', .13, at, songBus);
      const c = s.lead.split('|')[bar][i]; if (full && c !== '.') osc(hz(60 + DIG.indexOf(c)), hz(60 + DIG.indexOf(c)), d * 1.6, 'square', .13, at, songBus);
      step++; next += d;
    }
  }
  return {
    play, event, music, pump, stop() { song = null; },
    mute(v) { muted = v; if (out) fxBus.gain.value = v ? 0 : .8; }, setMusic(v) { musicOn = v; next = 0; if (out) songBus.gain.value = v ? .24 : 0; },
    get muted() { return muted; }, get musicOn() { return musicOn; }, get song() { return song; }
  };
})();
