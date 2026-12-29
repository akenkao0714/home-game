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
      out.connect(ac.destination);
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
    hurt: () => { tone(420, 90, 0.32, { type: "sawtooth" }); hiss(2000, 200, 0.18, 0.3); },
    fall: () => tone(620, 80, 0.45, { type: "triangle", volume: 0.35 }),
    respawn: () => tune([392, 523], 0.07, 0.12),
    double: () => tone(380, 820, 0.13, { volume: 0.2 }),
    dash: () => { hiss(900, 5200, 0.16, 0.5); tone(240, 700, 0.12, { type: "triangle", volume: 0.25 }); },
    sword: () => { swish(1100, 5200, 0.2, 4.4); tone(2500, 1700, 0.14, { type: "triangle", volume: 0.45 }); },
    bow: () => { tone(180, 520, 0.1, { type: "triangle", volume: 1 }); tone(420, 150, 0.18, { volume: 0.55, delay: 0.11 }); swish(2400, 6000, 0.22, 3.2, 0.11); },
    axe: () => { swish(260, 1500, 0.38, 5.5); tone(190, 70, 0.32, { type: "sawtooth", volume: 0.65 }); },
    swap: () => tone(620, 780, 0.05, { volume: 0.12 }),
    block: () => { tone(1500, 1100, 0.12, { volume: 0.16 }); tone(2300, 1900, 0.1, { type: "triangle", volume: 0.2 }); },
    shield: () => { hiss(5000, 500, 0.25, 0.5); tone(900, 120, 0.22); },
    crack: () => { hiss(2400, 120, 0.4, 0.8); tone(110, 42, 0.35, { type: "sine", volume: 0.6 }); },
    warn: () => tone(880, 1180, 0.09, { volume: 0.13 }),
    slam: () => { hiss(900, 80, 0.32, 0.7); tone(95, 38, 0.3, { type: "sine", volume: 0.6 }); },
    thrust: () => { hiss(4200, 1800, 0.1, 0.35); tone(700, 1000, 0.07, { type: "triangle", volume: 0.15 }); },
    fireball: () => { hiss(700, 2600, 0.25, 0.5); tone(160, 90, 0.25, { type: "sawtooth", volume: 0.18 }); },
    breath: () => { hiss(500, 1800, 0.7, 0.6); tone(80, 60, 0.6, { type: "sawtooth", volume: 0.16 }); },
    meteor: () => { tone(150, 70, 0.5, { type: "sawtooth", volume: 0.25 }); hiss(300, 1200, 0.5, 0.4); },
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
