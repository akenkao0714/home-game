// 音效全部即時合成，不需要音檔。瀏覽器規定要先有按鍵或點擊才能出聲。
const Sound = (() => {
  "use strict";
  let ac = null, out, noise, muted = false;

  function start() {
    if (!ac) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      ac = new Ctx();
      out = ac.createGain();
      out.gain.value = muted ? 0 : 0.35;
      // 柔和限幅：好幾個音效同時播放時也不會破音，小聲的部分不受影響。
      const limit = ac.createWaveShaper();
      limit.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.2) / 1.2);
      out.connect(limit);
      limit.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ac.state === "suspended") ac.resume();
  }

  function envelope(at, length, volume) {
    const g = ac.createGain();
    g.gain.setValueAtTime(volume, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + length);
    g.connect(out);
    return g;
  }
  function tone(from, to, length, { type = "square", volume = 0.3, delay = 0 } = {}) {
    const at = ac.currentTime + delay, o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + length);
    o.connect(envelope(at, length, volume));
    o.start(at);
    o.stop(at + length);
  }
  function hiss(from, to, length, volume = 0.4, delay = 0) {
    const at = ac.currentTime + delay, n = ac.createBufferSource(), f = ac.createBiquadFilter();
    n.buffer = noise;
    f.type = "lowpass";
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + length);
    n.connect(f);
    f.connect(envelope(at, length, volume));
    n.start(at);
    n.stop(at + length);
  }
  // 揮動聲：只留一段音高的雜音，由低掃到高再降下來，聽起來像劃過空氣。
  function swish(low, high, length, volume, delay = 0) {
    const at = ac.currentTime + delay, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noise;
    f.type = "bandpass";
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(low, at);
    f.frequency.exponentialRampToValueAtTime(high, at + length * 0.45);
    f.frequency.exponentialRampToValueAtTime(low, at + length);
    g.gain.setValueAtTime(0.001, at);
    g.gain.exponentialRampToValueAtTime(volume, at + length * 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, at + length);
    n.connect(f);
    f.connect(g);
    g.connect(out);
    n.start(at);
    n.stop(at + length);
  }
  const tune = (notes, gap, length) => notes.forEach((n, i) =>
    tone(n, n, length, { delay: i * gap, volume: 0.22, type: "triangle" }));

  const sounds = {
    jump: () => tone(260, 560, 0.13, { volume: 0.2 }),
    land: () => hiss(700, 120, 0.07, 0.35),
    climb: () => tone(420, 340, 0.04, { type: "triangle", volume: 0.18 }),
    crumble: () => hiss(1400, 200, 0.25, 0.4),
    hurt: () => { tone(420, 90, 0.32, { type: "sawtooth", volume: 1.1 }); hiss(2000, 200, 0.2, 0.8); },
    fall: () => tone(620, 80, 0.45, { type: "triangle", volume: 0.35 }),
    respawn: () => tune([392, 523], 0.07, 0.12),
    double: () => tone(380, 820, 0.13, { volume: 0.2 }),
    dash: () => { hiss(900, 5200, 0.16, 0.5); tone(240, 700, 0.12, { type: "triangle", volume: 0.25 }); },
    sword: () => { swish(1100, 5200, 0.2, 3.8); tone(2500, 1700, 0.14, { type: "triangle", volume: 0.45 }); },
    bow: () => { tone(180, 520, 0.1, { type: "triangle", volume: 1 }); tone(420, 150, 0.18, { volume: 0.55, delay: 0.11 }); swish(2400, 6000, 0.22, 3.2, 0.11); },
    axe: () => { swish(260, 1500, 0.38, 5.5); tone(190, 70, 0.32, { type: "sawtooth", volume: 0.65 }); },
    swap: () => tone(620, 780, 0.05, { volume: 0.12 }),
    block: () => { tone(1500, 1100, 0.12, { volume: 0.16 }); tone(2300, 1900, 0.1, { type: "triangle", volume: 0.2 }); },
    shield: () => { hiss(5000, 500, 0.25, 0.5); tone(900, 120, 0.22); },
    crack: () => { hiss(2400, 120, 0.4, 0.8); tone(110, 42, 0.35, { type: "sine", volume: 0.6 }); },
    warn: () => [0, 0.12].forEach(delay => tone(880, 1180, 0.1, { volume: 0.8, delay })),
    slam: () => { hiss(1400, 100, 0.4, 1.4); tone(120, 40, 0.38, { type: "sine", volume: 1.4 }); },
    thrust: () => { swish(900, 4200, 0.22, 3.8); tone(700, 1100, 0.12, { type: "triangle", volume: 0.5 }); },
    fireball: () => { hiss(800, 3200, 0.4, 2); tone(260, 80, 0.36, { type: "sawtooth", volume: 1 }); },
    breath: () => { hiss(700, 2600, 0.8, 1.6); tone(110, 65, 0.7, { type: "sawtooth", volume: 0.6 }); },
    meteor: () => { tone(900, 140, 0.8, { type: "triangle", volume: 0.7 }); hiss(500, 90, 0.4, 1.8, 0.8); tone(110, 40, 0.35, { type: "sine", volume: 1.2, delay: 0.85 }); },
    dive: () => { swish(300, 2600, 0.45, 4); tone(150, 620, 0.4, { type: "triangle", volume: 0.7 }); },
    sky: () => { [0, 0.22, 0.44].forEach(delay => swish(260, 1300, 0.24, 4, delay)); tone(140, 420, 0.6, { type: "triangle", volume: 0.6 }); },
    drop: () => { tone(980, 260, 0.45, { type: "triangle", volume: 0.55 }); hiss(700, 100, 0.25, 1.4, 0.5); },
    evade: () => { swish(700, 3600, 0.26, 4); tone(300, 720, 0.16, { volume: 0.4 }); },
    ult: () => { tone(70, 520, 1.3, { type: "sawtooth", volume: 0.7 }); swish(200, 5000, 1.5, 3); [523, 659, 880].forEach((n, i) => tone(n, n * 1.02, 0.4, { volume: 0.4, delay: 0.9 + i * 0.1 })); },
    erupt: () => { hiss(1800, 120, 0.6, 1.8); tone(110, 42, 0.55, { type: "sine", volume: 1.3 }); tone(220, 70, 0.4, { type: "sawtooth", volume: 0.5 }); },
    wave: () => { swish(500, 3400, 0.6, 3.6); tone(680, 240, 0.5, { type: "triangle", volume: 0.7 }); },
    burn: () => { hiss(900, 500, 1, 1.5); tone(75, 58, 0.95, { type: "sawtooth", volume: 0.5 }); },
    spin: () => [0, 0.35, 0.7, 1.05, 1.4, 1.75, 2.1, 2.45].forEach(delay => swish(240, 1300, 0.3, 3, delay)),
    burst: () => { tone(110, 620, 0.5, { type: "sawtooth", volume: 0.7 }); hiss(500, 4200, 0.5, 1.4); tone(150, 45, 0.35, { type: "sine", volume: 1.2, delay: 0.4 }); hiss(2600, 200, 0.35, 1.2, 0.4); },
    cast: () => sounds.wave(),
    dodge: () => [784, 1175].forEach((n, i) => tone(n, n, 0.2, { type: "triangle", volume: 0.9, delay: i * 0.08 })),
    dance: () => [523, 659, 784, 659, 880, 784, 659, 784, 1047].forEach((n, i) => { tone(n, n, 0.16, { volume: 0.38, delay: i * 0.21 }); tone(n / (i % 2 ? 3 : 4), n / (i % 2 ? 3 : 4), 0.14, { type: "triangle", volume: 0.8, delay: i * 0.21 }); }),
    lose: () => [392, 330, 262, 196].forEach((n, i) => tone(n, n * 0.97, 0.3, { type: "triangle", volume: 0.8, delay: 0.25 + i * 0.17 })),
    rage: () => { tone(130, 62, 0.95, { type: "sawtooth", volume: 0.9 }); tone(196, 88, 0.95, { type: "square", volume: 0.35 }); hiss(1800, 300, 0.95, 1.1); },
    bossdown: () => { [0, 0.16, 0.32].forEach(delay => { hiss(3200, 160, 0.4, 0.9, delay); tone(170, 40, 0.35, { type: "sine", volume: 0.8, delay }); }); [523, 659, 784, 1047].forEach((n, i) => tone(n, n, 0.25, { type: "triangle", volume: 0.5, delay: 0.55 + i * 0.09 })); },
    pickup: () => tune([523, 659, 784, 1047], 0.07, 0.2),
    ability: () => tune([392, 523, 659, 784, 1047, 1319, 1568], 0.09, 0.42),
    hit: () => { tone(240, 60, 0.18, { type: "sine", volume: 1.1 }); tone(520, 170, 0.12, { volume: 0.45 }); hiss(5000, 500, 0.13, 0.9); },
    bosshit: () => { tone(170, 42, 0.28, { type: "sine", volume: 1.3 }); tone(360, 90, 0.2, { type: "sawtooth", volume: 0.5 }); hiss(3600, 260, 0.22, 1.1); },
    kill: () => { tone(200, 45, 0.3, { type: "sine", volume: 1.1 }); tone(620, 70, 0.28, { volume: 0.45 }); hiss(5000, 200, 0.32, 0.9); [784, 1175].forEach((n, i) => tone(n, n, 0.14, { type: "triangle", volume: 0.4, delay: 0.14 + i * 0.08 })); },
    win: () => tune([523, 659, 784, 1047, 1319], 0.1, 0.3),
    medal: () => tune([1047, 1568, 2093], 0.08, 0.4)
  };

  return {
    start,
    play(name) { if (ac && !muted) sounds[name](); },
    get context() { return ac; },
    get muted() { return muted; },
    set muted(value) { muted = value; if (ac) out.gain.value = value ? 0 : 0.35; },
    get state() { return ac ? ac.state : "none"; }
  };
})();
