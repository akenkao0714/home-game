// 背景音樂：每 5 關一首，最後一關有魔王專用的一首；整首先算成一段波形再循環播放，不需要音檔。
// makeMusic 不能用到外面的變數，因為它的原始碼會整段交給背景執行緒計算，避免畫面停頓。
const makeMusic = () => {
  "use strict";
  const A1 = ["E5:2 G5:2 C6:3 B5:1", "B5:2 A5:1 G5:1 D5:4", "E5:2 A5:2 C6:3 B5:1", "A5:2 G5:1 F5:1 C5:3 D5:1"];
  const A2 = ["A4:1 C5:1 E5:2 A5:3 G5:1", "F5:2 E5:1 F5:1 C5:4", "G4:1 B4:1 D5:2 G5:3 F5:1", "E5:2 D5:1 C5:1 E5:4"];
  const A3 = ["D5:1 D5:1 F5:1 D5:1 A5:3 G5:1", "F5:2 D5:1 F5:1 A#5:4", "C5:1 C5:1 E5:1 C5:1 G5:3 F5:1", "E5:1 F5:1 E5:1 C5:1 D5:4"];
  // 每小節 8 個八分音符；「-」是休止。
  const SONGS = [
    { name: "冒險出發", levels: "第 1–5 關", bpm: 132, light: true,
      chords: "C G Am F C G F G F G Em Am F G C G C G Am F C F G C",
      melody: [...A1, "E5:2 G5:2 C6:3 D6:1", "B5:2 D6:2 G5:4", "A5:2 C6:1 A5:1 G5:2 F5:2", "G5:2 A5:1 B5:1 D6:4",
        "C6:3 A5:1 F5:2 A5:2", "B5:3 G5:1 D5:2 G5:2", "G5:3 E5:1 B4:2 E5:2", "A5:4 -:1 E5:1 A5:1 B5:1",
        "C6:2 C6:1 D6:1 C6:2 A5:2", "B5:2 B5:1 C6:1 B5:2 G5:2", "E6:3 D6:1 C6:2 G5:2", "D6:4 B5:2 D5:2",
        ...A1, "E5:2 G5:2 C6:2 E6:2", "C6:2 A5:2 F5:2 A5:2", "B5:2 C6:1 D6:1 G5:2 B5:2", "C6:6 -:2"] },
    { name: "疾風衝刺", levels: "第 6–10 關", bpm: 158,
      chords: "Am F G Am Am F G E F G Em Am F G E E Am F G Am Am F E Am",
      melody: [...A2, "A4:1 C5:1 E5:2 A5:2 C6:2", "A5:2 G5:1 F5:1 A5:4", "B5:3 A5:1 G5:2 D5:2", "E5:3 F5:1 G#5:2 B5:2",
        "C6:3 B5:1 A5:2 F5:2", "D6:3 C6:1 B5:2 G5:2", "B5:3 A5:1 G5:2 E5:2", "C6:2 B5:1 A5:1 E5:4",
        "A5:1 A5:1 C6:2 F6:3 E6:1", "D6:2 B5:2 G5:2 B5:2", "E6:3 D6:1 B5:2 G#5:2", "B5:2 G#5:2 E5:4",
        ...A2, "A5:1 C6:1 E6:2 C6:2 A5:2", "F6:2 E6:1 C6:1 A5:4", "B5:2 G#5:2 B5:2 D6:2", "A5:6 -:2"] },
    { name: "巔峰決戰", levels: "第 11–15 關", bpm: 168,
      chords: "Dm A# C Dm Gm Dm A A A# C Am Dm Gm A# A A Dm A# C Dm Gm A A Dm",
      melody: [...A3, "G5:1 G5:1 A#5:1 G5:1 D6:3 C6:1", "A5:2 F5:2 D5:2 F5:2", "E5:2 A5:2 C#6:3 D6:1", "E6:2 C#6:2 A5:4",
        "D6:3 C6:1 A#5:2 F5:2", "E6:3 D6:1 C6:2 G5:2", "E6:2 C6:1 A5:1 E5:2 A5:2", "F6:3 E6:1 D6:4",
        "D6:2 A#5:1 G5:1 A#5:2 D6:2", "F6:2 D6:1 A#5:1 D6:2 F6:2", "E6:1 C#6:1 A5:1 C#6:1 E6:2 C#6:2", "A5:1 C#6:1 E6:2 G6:4",
        ...A3, "G5:1 A#5:1 D6:2 G6:3 F6:1", "E6:2 C#6:2 A5:2 C#6:2", "E6:1 F6:1 E6:1 C#6:1 A5:2 C#6:2", "D6:6 -:2"] },
    // 半音上下擠壓的低音、警報般的顫音與連打大鼓，先壓低再爆發。
    { name: "巨龍來襲", levels: "第 15 關", bpm: 178, boss: true,
      chords: "Em Em F F Em Em D# B Em C Am B Em C F B Em F Em D# Am Em F B",
      melody: ["E4:1 E4:1 F4:1 E4:1 A#4:2 A4:2", "E4:1 E4:1 F4:1 E4:1 G4:3 F4:1", "F4:1 F4:1 G4:1 F4:1 B4:2 A#4:2", "F4:1 G4:1 G#4:1 A4:1 A#4:4",
        "E5:1 E5:1 F5:1 E5:1 A#5:2 A5:2", "E5:1 E5:1 F5:1 E5:1 G5:3 F5:1", "D#5:1 E5:1 F5:1 F#5:1 G5:2 A5:2", "B5:4 -:1 B5:1 D#6:1 B5:1",
        "E6:3 D6:1 B5:2 G5:2", "C6:3 B5:1 G5:2 E5:2", "A5:3 C6:1 E6:2 D6:2", "D#6:3 C6:1 B5:4",
        "E6:3 F6:1 E6:2 B5:2", "G6:3 E6:1 C6:2 G5:2", "F6:2 E6:1 C6:1 A5:2 C6:2", "B5:1 C6:1 B5:1 A5:1 B5:4",
        "E5:1 B5:1 E6:2 D#6:1 E6:1 F6:2", "F5:1 C6:1 F6:2 E6:1 F6:1 G6:2", "E6:1 D#6:1 E6:1 B5:1 G5:2 B5:2", "A#5:1 A5:1 A#5:1 F5:1 D#5:2 F5:2",
        "A5:2 C6:2 E6:2 A6:2", "G6:1 F6:1 E6:1 D#6:1 E6:4", "F6:2 C6:2 A5:2 F5:2", "B5:1 C6:1 C#6:1 D6:1 D#6:2 -:2"] }
  ];
  const TONES = { C: [48, 52, 55], G: [43, 47, 50], Am: [45, 48, 52], F: [41, 45, 48], Em: [40, 43, 47],
    E: [40, 44, 47], Dm: [38, 41, 45], "A#": [46, 50, 53], Gm: [43, 46, 50], A: [45, 49, 52], B: [47, 51, 54], "D#": [39, 43, 46] };
  const midi = n => 12 * (Number(n[n.length - 1]) + 1) + (n[1] === "#" ? 1 : 0) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[n[0]];
  const hz = m => 440 * 2 ** ((m - 69) / 12);

  function render(song, rate) {
    const CHORDS = song.chords.split(" "), MELODY = song.melody, BARS = MELODY.length;
    const beat = 60 / song.bpm, bar = beat * 4, size = Math.round(bar * BARS * rate), out = new Float32Array(size);
    // 尾音超過結尾時接回開頭，循環處才不會斷。
    const add = (at, length, sample) => {
      const start = Math.round(at * rate), n = Math.round(length * rate);
      for (let i = 0; i < n; i++) out[(start + i) % size] += sample(i / rate, i / n);
    };
    const blep = (t, d) => t < d ? (t /= d, t + t - t * t - 1) : t > 1 - d ? (t = (t - 1) / d, t * t + t + t + 1) : 0;
    const pulse = (at, length, note, duty, volume, vibrato = 0) => {
      const f = hz(note);
      let phase = 0;
      add(at, length, (t, k) => {
        const d = f * (1 + vibrato * Math.min(1, t * 4) * Math.sin(t * 36)) / rate;
        phase = (phase + d) % 1;
        const other = (phase + 1 - duty) % 1;
        const wave = (phase < duty ? 1 : -1) + blep(phase, d) - blep(other, d) - (2 * duty - 1);
        return wave * volume * Math.min(1, t * 200) * (0.45 + 0.55 * Math.exp(-t * 7)) * Math.min(1, (1 - k) * 8);
      });
    };
    const bass = (at, length, note) => add(at, length, (t, k) =>
      (4 * Math.abs((t * hz(note) + 0.25) % 1 - 0.5) - 1) * 0.3 * Math.min(1, t * 300) * Math.min(1, (1 - k) * 6));
    let seed = 7;
    const noise = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;
    const kick = at => add(at, 0.16, (t, k) =>
      Math.sin(2 * Math.PI * (48 * t + 4.5 * (1 - Math.exp(-t * 32)))) * 0.42 * (1 - k) ** 2);
    const snare = at => add(at, 0.15, (t, k) => (noise() * 0.2 + Math.sin(t * 1200) * 0.09) * (1 - k) ** 2.5);
    const hat = (at, volume) => { let last = 0; add(at, 0.04, (t, k) => {
      const v = noise(), high = v - last; last = v; return high * volume * (1 - k) ** 2; }); };

    const tom = (at, note) => add(at, 0.24, (t, k) =>
      Math.sin(2 * Math.PI * (hz(note) * t + 2.2 * (1 - Math.exp(-t * 22)))) * 0.34 * (1 - k) ** 2);
    const crash = at => { let last = 0; add(at, 1.1, (t, k) => {
      const v = noise(), high = v - last; last = v; return high * 0.09 * (1 - k) ** 3; }); };
    for (let b = 0; b < BARS; b++) {
      const at = b * bar, chord = TONES[CHORDS[b]], middle = b >= 8 && b < 16;
      let step = 0;
      for (const token of MELODY[b].split(" ")) {
        const [name, count] = token.split(":"), length = count * beat / 2;
        if (name !== "-") {
          const start = at + step * beat / 2;
          pulse(start, length * 0.94, midi(name), 0.25, 0.13, 0.004);
          pulse(start + beat * 0.75, length * 0.9, midi(name), 0.25, 0.032, 0.004);
        }
        // 長音加上低八度，旋律更有力。
        if (!song.light && name !== "-" && count > 1) pulse(at + step * beat / 2, length * 0.94, midi(name) - 12, 0.5, 0.05, 0.004);
        step += Number(count);
      }
      for (let i = 0; i < 16; i++) {
        const order = middle ? [0, 1, 2, 1] : [0, 2, 1, 2];
        if (song.boss && !middle) pulse(at + i * beat / 4, beat * 0.22, chord[0] + 24 + (i % 2), 0.125, i % 4 ? 0.035 : 0.06); // 半音顫音，像警報
        else pulse(at + i * beat / 4, beat * 0.22, chord[order[i % 4]] + (i % 8 > 3 ? 24 : 12), 0.125, 0.045);
      }
      (song.boss ? [0, 0, 1, 0, 0, 12, 1, 0] : song.light ? [0, 0, 12, 0, 7, 0, 12, 7] : [0, 0, 12, 0, 0, 12, 0, 12]).forEach((up, i) => bass(at + i * beat / 2, beat * 0.44, chord[0] + up));
      for (let i = 0; i < 8; i++) hat(at + i * beat / 2, i % 2 ? 0.07 : 0.04);
      // light 是輕快編曲：沒有強力和弦與重鼓。
      if (song.light) {
        [0, 2, ...(middle ? [2.5] : [])].forEach(i => kick(at + i * beat));
        [1, 3, ...(b % 8 === 7 ? [3.25, 3.5, 3.75] : [])].forEach(i => snare(at + i * beat));
        continue;
      }
      // 強力和弦：根音加五度，重音落在切分拍。
      for (let i = 0; i < 8; i++) for (const up of [0, 7])
        pulse(at + i * beat / 2, beat * (i % 3 ? 0.2 : 0.42), chord[0] + 12 + up, 0.5, i % 3 ? 0.035 : 0.06);
      if (b % 8 === 0) crash(at);
      if (song.boss) (b % 4 === 3 ? [2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75] : [0, 0.75, 1.5]).forEach((i, n) => tom(at + i * beat, b % 4 === 3 ? 50 - n * 1.5 : 38));
      [0, 1, 2, 3, ...(middle ? [1.5, 2.5] : [2.5])].forEach(i => kick(at + i * beat));
      [1, 3, ...(b % 8 === 7 ? [2.5, 2.75, 3.25, 3.5, 3.75] : b % 4 === 3 ? [3.5] : [])].forEach(i => snare(at + i * beat));
    }
    if (song.light) return out;
    // 柔和壓縮，再統一音量，避免破音。
    let peak = 0;
    for (let i = 0; i < size; i++) peak = Math.max(peak, Math.abs(out[i] = Math.tanh(out[i] * 1.3)));
    for (let i = 0; i < size; i++) out[i] *= 0.85 / peak;
    return out;
  }
  return { render, SONGS };
};

const Tunes = (() => {
  "use strict";
  const VOLUME = 0.27, waves = [];
  let ac = null, gain, source = null, playing = -1, wanted = -1, off = false, away = false;

  function compute(i, rate) {
    return new Promise(done => {
      const here = () => setTimeout(() => { const m = makeMusic(); done(m.render(m.SONGS[i], rate)); }, 30);
      try {
        const code = `const m=(${makeMusic})();onmessage=e=>{const d=m.render(m.SONGS[e.data[0]],e.data[1]);postMessage(d,[d.buffer]);}`;
        const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" })), worker = new Worker(url);
        const end = () => { worker.terminate(); URL.revokeObjectURL(url); };
        worker.onmessage = e => { end(); done(e.data); };
        worker.onerror = e => { e.preventDefault(); end(); here(); };
        worker.postMessage([i, rate]);
      } catch { here(); }
    });
  }
  function load(i) {
    return waves[i] = waves[i] || compute(i, ac.sampleRate).then(data => {
      const buffer = ac.createBuffer(1, data.length, ac.sampleRate);
      buffer.copyToChannel(data, 0);
      return buffer;
    });
  }

  function update() {
    const next = off || away || !ac ? -1 : wanted;
    if (next === playing) return;
    if (source) { // 短暫淡出，避免爆音
      gain.gain.setTargetAtTime(0, ac.currentTime, 0.05);
      source.stop(ac.currentTime + 0.3);
      source = null;
    }
    playing = next;
    if (next < 0) return;
    load(next).then(buffer => {
      if (playing !== next || source) return;
      gain = ac.createGain();
      gain.gain.value = VOLUME;
      gain.connect(ac.destination);
      source = ac.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      source.start();
    });
  }

  return {
    start(context) { ac = ac || context; update(); },
    play(i) { wanted = i; update(); },
    stop() { wanted = -1; update(); },
    set off(value) { off = value; update(); },
    get off() { return off; },
    set away(value) { away = value; update(); },
    get state() { return { playing, sounding: Boolean(source) }; }
  };
})();
if (typeof module !== "undefined") module.exports = makeMusic;
