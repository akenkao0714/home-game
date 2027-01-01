// 「殭屍來了！」輸入、介面、存檔與主迴圈。
const Zombie = (() => {
  'use strict';
  const C = ZombieCore, root = $('#zombie'), q = n => $('#z' + n), canvas = q('Game');
  const SAVE = 'zombie-rush-v1', KEYS = 'zombie-keys-v1';
  // 正式發布要過關才解鎖下一關時改成 true；開發期間可任選關卡。
  const LOCKED = false;
  const ACTIONS = { left: ['往左', 'ArrowLeft'], right: ['往右', 'ArrowRight'], up: ['往前', 'ArrowUp'], down: ['往後', 'ArrowDown'], fire: ['射擊', 'Space'], ult: ['大招', 'KeyX'] };
  const MEDAL = { gold: ['金牌', '太強了！你是高手！'], silver: ['銀牌', '你好強！'], bronze: ['銅牌', '守住了！你好棒！'] }, RANK = { bronze: 1, silver: 2, gold: 3 };
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 無法儲存時照常遊玩 */ } };
  const data = { medals: {}, loads: {}, level: 1, music: true, seen: {}, ...read(SAVE, {}) };
  let keys = Object.fromEntries(Object.entries(ACTIONS).map(([k, v]) => [k, v[1]])); const own = read(KEYS, {}); for (const k in keys) if (typeof own[k] === 'string') keys[k] = own[k];
  if (new Set(Object.values(keys)).size < 6) keys = Object.fromEntries(Object.entries(ACTIONS).map(([k, v]) => [k, v[1]]));
  let view = null, s = null, mode = 'off', level = 1, load = null, held = new Set(), last = 0, acc = 0, time = 0, slow = 0, slowRate = 1, freeze = 0, hint = null, hintT = 0, banner = 0, slowFrames = 0, frames = 0, sum = 0, endAt = 0, asking = null, wasFire = false;
  const save = () => write(SAVE, data);
  const keyName = c => ({ ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: '空白鍵', Enter: 'Enter', Backspace: '←刪除' })[c] || c.replace(/^(Key|Digit)/, '').replace('Numpad', '數字鍵');
  const kbd = a => '<kbd>' + keyName(keys[a]) + '</kbd>';

  // ---------- 介面 ----------
  function buttons() {
    q('Levels').innerHTML = C.LEVELS.map((l, i) => { const n = i + 1, m = data.medals[n], shut = LOCKED && n > 1 && !data.medals[n - 1]; return `<button data-level="${n}" class="${l.boss ? 'boss ' : ''}${m || ''}" ${shut ? 'disabled' : ''} aria-current="${n === level}" title="${m ? MEDAL[m][0] : ''}">${l.boss ? 'BOSS ' : ''}${n}</button>`; }).join('');
    q('Controls').innerHTML = `<span>${kbd('left')}${kbd('right')}${kbd('up')}${kbd('down')} 走位</span><span>${kbd('fire')} 射擊</span><span>${kbd('ult')} 大招</span>`;
    q('UltKey').textContent = keyName(keys.ult).slice(0, 3); q('Music').classList.toggle('off', !data.music);
  }
  function say(text, cls = '', t = 1.9) { const b = q('Banner'); b.className = cls; b.innerHTML = text; b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; banner = t; }
  function teach(id, html, until, t = 9) { if (data.seen[id] && id !== 'move') return; hint = { id, until }; hintT = t; q('Hint').innerHTML = html; q('Hint').hidden = false; }
  function endHint(done) { if (!hint) return; if (done) { data.seen[hint.id] = 1; save(); } hint = null; q('Hint').hidden = true; }
  function label(n, text, x, y, z) { const e = q('Tags').children[n]; if (!e) return; if (!text) { e.hidden = true; return; } const p = view.at(x, y, z); e.hidden = !p.ok; e.textContent = text; e.style.left = Math.max(6, Math.min(94, p.x * 100)) + '%'; e.style.top = Math.max(12, Math.min(92, p.y * 100)) + '%'; }
  let shown = {};
  const set = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };
  function hud() {
    const w = s.tower, pct = Math.max(0, w.hp);
    set('hp', Math.round(pct), v => { q('Hp').style.width = v + '%'; q('Tower').classList.toggle('low', v < 35); }); set('shield', Math.round(w.shield), v => { q('Shield').style.width = v / 30 * 100 + '%'; }); set('hurt', w.hurt > 0, v => q('Tower').classList.toggle('hurt', v));
    set('hearts', s.p.down > 0 ? -Math.ceil(s.p.down) : s.p.hp, v => { q('Hearts').innerHTML = v < 0 ? `<em>${-v} 秒後站起來</em>` : '♥'.repeat(v) + `<i>${'♥'.repeat(C.PLAYER_HP - v)}</i>`; });
    set('combo', s.combo >= 5 ? s.combo : 0, v => { const c = q('Combo'); c.hidden = !v; if (v) { c.innerHTML = v + '<b>連擊！</b>'; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; } });
    const full = s.energy >= C.ULT_NEED; set('ult', Math.round(s.energy / C.ULT_NEED * 60), v => { q('Ult').style.setProperty('--p', v * 6 + 'deg'); q('Ult').classList.toggle('full', full); });
    set('gear', s.gun + '/' + s.twr, () => { q('Gear').innerHTML = [['槍', s.gun, C.MAX_GUN, C.GUNS[s.gun]], ['塔', s.twr, C.MAX_TOWER, C.TOWERS[s.twr]]].map(([n, v, m, name]) => `<div>${n} <i>${'●'.repeat(v + 1)}<u>${'●'.repeat(m - v)}</u></i> ${name}</div>`).join(''); });
    const b = s.boss && !s.boss.dead ? s.boss : null; set('boss', b ? Math.ceil(b.hp / b.max * 200) + (b.guard ? 1000 : 0) + (b.rage ? 5000 : 0) : -1, () => { q('Boss').hidden = !b; if (b) { q('BossHp').style.width = b.hp / b.max * 100 + '%'; q('Boss').classList.toggle('guard', !!b.guard); q('BossName').textContent = (b.kind === 'king' ? '殭屍王' : '巨人殭屍') + (b.rage ? '　狂暴！' : ''); } });
    const d = s.drop, c = s.choice, safe = s.marks.find(m => m.shape === 'safe'); label(0, d ? d.in ? Math.ceil(C.HOLD - d.hold) + '' : '空投！' : '', d?.x, 3.3, d?.z); label(1, c ? (c.list[0].what === 'gun' ? '槍升級' : '塔升級') : safe ? '安全區' : '', c ? c.list[0].x : safe?.x, c ? 4.3 : 1.5, c ? c.list[0].z : safe?.z); label(2, c?.list[1] ? '塔升級' : '', c?.list[1]?.x, 4.3, c?.list[1]?.z);
    const rocks = s.zs.find(z => z.kind === 'rock'); label(3, rocks ? '打爆它！' : '', rocks?.x, (rocks?.y || 0) + 3.2, rocks?.z);
  }
  function overlay(html, cls = '') { const o = q('Over'); o.hidden = !html; o.className = cls; o.innerHTML = html || ''; }

  // ---------- 流程 ----------
  function begin(n, gear) {
    level = n; load = gear || data.loads[n] || C.expected(n); data.level = n; save(); s = C.create(n, { ...load }); view.reset(n); shown = {}; held.clear(); endHint(false); overlay(''); mode = 'play'; acc = 0; slow = freeze = 0; last = performance.now(); buttons(); q('Banner').hidden = true;
    ZombieSound.music(C.LEVELS[n - 1].boss ? 'boss' : n > 5 ? 'base' : 'town'); focus();
    say(C.LEVELS[n - 1].boss ? 'BOSS 來了！' : `第 ${n} 關`, 'big'); if (n === 1) teach('move', `${kbd('left')}${kbd('right')}${kbd('up')}${kbd('down')} 走位　按住 ${kbd('fire')} 射擊`, () => s.kills > 12, 30);
  }
  function finish() {
    endAt = time; held.clear(); endHint(false); q('Banner').hidden = true;
    if (!s.won) { mode = 'lost'; overlay(`<h2>再試一次！</h2><p>這次打倒 <b>${s.kills}</b> 隻，最高 <b>${s.best}</b> 連擊</p><div><button class="go" data-z="again">再玩一次 ${kbd('fire')}</button></div>`); return; }
    const m = C.medal(s), final = level === 10; mode = 'won'; if (!(RANK[data.medals[level]] >= RANK[m])) data.medals[level] = m; if (!final) data.loads[level + 1] = { gun: s.gun, tower: s.twr }; save(); buttons();
    overlay(`<div class="medal ${m}">${MEDAL[m][0]}</div><h2>${final ? '殭屍王倒下了！你拯救了大家！' : MEDAL[m][1]}</h2><p>打倒 <b>${s.kills}</b> 隻　最高 <b>${s.best}</b> 連擊</p><div>${final ? '' : `<button class="go" data-z="next">下一關 ${kbd('fire')}</button>`}<button class="go alt" data-z="again">再玩一次</button></div>`, 'win');
  }
  function pause() { if (mode !== 'play') return; mode = 'pause'; held.clear(); ZombieSound.stop(); overlay(`<h2>暫停</h2><div><button class="go" data-z="resume">繼續</button><button class="go alt" data-z="again">重玩這一關</button></div>`); }
  function resume() { if (mode !== 'pause') return; mode = 'play'; overlay(''); last = performance.now(); acc = 0; ZombieSound.music(C.LEVELS[level - 1].boss ? 'boss' : level > 5 ? 'base' : 'town'); focus(); }
  const act = { again: () => begin(level, load), next: () => begin(level + 1, { gun: s.gun, tower: s.twr }), resume };
  const PRAISE = { 30: '好強！', 60: '太神啦！', 100: '無人能擋！', 150: '超級高手！', 220: '殭屍剋星！', 300: '傳說！' };
  function react(e) {
    view.event(e, s); ZombieSound.event(e);
    if (e.type === 'kill' && PRAISE[s.combo]) say(PRAISE[s.combo], 'praise', 1.2);
    if (e.type === 'kill' && e.z.s > 1.5) freeze = .05; if (e.type === 'boom' && e.how === 'meteor') freeze = .025;
    if (e.type === 'ult') { say('流星轟炸！', 'ult', 1.5); slow = .5; slowRate = .4; endHint(hint?.id === 'ult'); }
    if (e.type === 'drop') { say('空投來了！', '', 1.6); teach('drop', '衝進光圈，<b>站住 3 秒</b>開箱！', () => !s.drop, 30); }
    if (e.type === 'open' && !data.seen.pick) teach('pick', '走過去，<b>選一個</b>升級！', () => !s.choice, 30);
    if (e.type === 'upgrade') say(e.what === 'gun' ? '獲得 ' + C.GUNS[e.gun] + '！' : e.what === 'tower' ? '塔升級：' + C.TOWERS[e.tower] + '！' : '大招集滿了！', 'up', 2);
    if (e.type === 'ready') teach('ult', `按 ${kbd('ult')} 放大招！`, () => false, 12); if (e.type === 'rattle' && !s.def.boss) { teach('fence', '鐵網快倒了！注意旁邊！', () => false, 4); }
    if (e.type === 'warn' && e.shape === 'lane') teach('lure', '往旁邊跑，<b>把巨人引開塔！</b>', () => !s.marks.some(m => m.shape === 'lane'), 4);
    if (e.type === 'tide') say('大屍潮來了！', 'danger', 2); if (e.type === 'rage') say('狂暴了！', 'danger', 1.6); if (e.type === 'kingUlt') say('屍王末日！<small>快躲進綠色安全區</small>', 'danger', 2.6); if (e.type === 'tired') say('趁現在！', 'praise', 1.4);
    if (e.type === 'bossDown') { slow = 1.3; slowRate = .3; } if (e.type === 'gone') say('空投飛走了…', '', 1.4);
    if (e.type === 'won') say(s.level === 5 ? '槍和塔都升級了！' : '守住了！', 'praise', 2.4); if (e.type === 'lost') say('塔倒了！', 'danger', 2);
  }
  function frame(t) {
    if (mode === 'off') return; requestAnimationFrame(frame);
    const raw = Math.max(0, (t - last) / 1000), dt = Math.min(.05, raw); last = t; time += dt;
    if (mode === 'play') {
      if (raw < .25) { sum += raw; if (++frames >= 90) { if (sum / frames > 1 / 38 && view.quality > 0) { if (++slowFrames > 1) { view.setQuality(view.quality - 1); slowFrames = 0; } } else slowFrames = 0; frames = sum = 0; } }
      let rate = 1; if (slow > 0) { slow -= dt; rate = slowRate; } if (freeze > 0) { freeze -= dt; rate = 0; }
      acc = Math.min(acc + dt * rate, .1); const on = a => held.has(a);
      while (acc >= C.STEP) { acc -= C.STEP; C.tick(s, { x: on('right') - on('left'), z: on('down') - on('up'), fire: on('fire'), ult: on('ult') }); for (const e of s.events) react(e); s.events.length = 0; }
      if (s.drop?.in && Math.floor(s.drop.hold * 4) !== Math.floor((s.drop.hold - dt) * 4)) ZombieSound.play('tick');
      if (hint) { hintT -= dt; if (hint.until()) endHint(true); else if (hintT <= 0) endHint(true); } if (banner > 0 && (banner -= dt) <= 0) q('Banner').hidden = true;
      view.draw(s, dt * rate, time); hud(); ZombieSound.pump(s.tideAt === 0 || !!s.boss?.rage); if (s.done) finish();
    } else if (mode !== 'pause') { view.draw(s, dt, time); ZombieSound.pump(false); }
  }
  function open() {
    if (!view) try { view = ZombieView.make(canvas); } catch (e) { console.error(e); overlay('<h2>無法開啟 3D 畫面</h2><p>請改用最新版的 Chrome 或 Edge。</p>'); return; }
    const was = mode; begin(Math.max(1, Math.min(10, data.level || 1))); if (was === 'off') requestAnimationFrame(frame);
  }
  function close() { if (mode === 'off') return; mode = 'off'; held.clear(); ZombieSound.stop(); q('Keys').close?.(); }
  const focus = () => canvas.focus({ preventScroll: true });

  // ---------- 輸入 ----------
  const find = code => Object.keys(keys).find(a => keys[a] === code), ended = () => mode === 'won' || mode === 'lost';
  const press = a => { if (mode === 'play') held.add(a); else if (ended() && a === 'fire' && time - endAt > .7) act[mode === 'won' && level < 10 ? 'next' : 'again'](); };
  addEventListener_('keydown', e => {
    if (mode === 'off') return; if (asking) { e.preventDefault(); if (!e.repeat) bind(e.code); return; } if (q('Keys').open || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP' && !find('KeyP')) { e.preventDefault(); if (!e.repeat) mode === 'pause' ? resume() : pause(); return; }
    const a = find(e.code); if (a) { e.preventDefault(); if (!e.repeat) { if (mode === 'pause' && a === 'fire') resume(); else press(a); } return; } if (e.code === 'KeyN' && !e.repeat) toggleMusic(); if (e.code === 'KeyM' && !e.repeat) $('#zombie .audio').click();
  });
  addEventListener_('keyup', e => { const a = find(e.code); if (a && mode !== 'off') { held.delete(a); if (!q('Keys').open) e.preventDefault(); } }); addEventListener_('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  function addEventListener_(t, f) { window.addEventListener(t, f); }
  function toggleMusic() { data.music = !data.music; ZombieSound.setMusic(data.music); save(); buttons(); }
  ZombieSound.setMusic(data.music);
  q('Levels').addEventListener('click', e => { const n = +e.target.closest('button')?.dataset.level; if (n && view) { unlock(); begin(n); } });
  q('Over').addEventListener('click', e => { const a = e.target.closest('[data-z]')?.dataset.z; if (a) { unlock(); act[a](); } }); q('Music').onclick = () => { toggleMusic(); focus(); };
  q('Touch').addEventListener('pointerdown', e => { const a = e.target.dataset.act; if (!a) return; e.preventDefault(); e.target.setPointerCapture(e.pointerId); press(a); });
  for (const t of ['pointerup', 'pointercancel']) q('Touch').addEventListener(t, e => held.delete(e.target.dataset.act));

  // ---------- 按鍵設定 ----------
  function listKeys(note = '點一個動作，再按想用的按鍵') { q('KeysNote').textContent = note; q('KeysList').innerHTML = Object.entries(ACTIONS).map(([a, v]) => `<button data-key="${a}" aria-pressed="${asking === a}"><span>${v[0]}</span><kbd>${asking === a ? '請按鍵' : keyName(keys[a])}</kbd></button>`).join(''); }
  function bind(code) {
    const a = asking; asking = null; if (code === 'Escape') return listKeys(); if (/^(Shift|Control|Alt|Meta|Tab|CapsLock|F\d|KeyM$|KeyN$|KeyP$|ContextMenu)/.test(code) || !code) return listKeys('這個按鍵不能用，換一個試試');
    const other = find(code); if (other && other !== a) keys[other] = keys[a]; keys[a] = code; write(KEYS, keys); buttons(); listKeys(other && other !== a ? `和「${ACTIONS[other][0]}」交換了` : '改好了！');
  }
  q('Setup').onclick = () => { pause(); asking = null; listKeys(); q('Keys').showModal(); }; q('KeysList').addEventListener('click', e => { const a = e.target.closest('button')?.dataset.key; if (a) { asking = a; listKeys('請按下「' + ACTIONS[a][0] + '」要用的按鍵'); } });
  q('KeysDone').onclick = () => { asking = null; q('Keys').close(); resume(); }; q('KeysReset').onclick = () => { for (const a in ACTIONS) keys[a] = ACTIONS[a][1]; asking = null; write(KEYS, keys); buttons(); listKeys('已恢復預設'); }; q('Keys').addEventListener('cancel', e => { e.preventDefault(); if (!asking) { q('Keys').close(); resume(); } });

  return { open, close, focus, summary: () => { const n = Object.keys(data.medals).length, g = Object.values(data.medals).filter(m => m === 'gold').length; return `${n} / 10 關　金牌 ${g} 面`; }, get state() { return s; }, get mode() { return mode; }, get view() { return view; }, begin };
})();
