// 「殭屍來了！」輸入、介面、存檔與主迴圈。
const Zombie = (() => {
  'use strict';
  const C = ZombieCore, root = $('#zombie'), q = n => $('#z' + n), canvas = q('Game');
  const SAVE = 'zombie-rush-v1', KEYS = 'zombie-keys-v1';
  // 正式發布要過關才解鎖下一關時改成 true；開發期間可任選關卡。
  const LOCKED = false;
  const ACTIONS = { left: ['往左', 'ArrowLeft'], right: ['往右', 'ArrowRight'], up: ['往前', 'ArrowUp'], down: ['往後', 'ArrowDown'], fire: ['射擊', 'Space'], ult: ['大招', 'KeyR'] };
  const MEDAL = { gold: ['金牌', '太強了！你是高手！'], silver: ['銀牌', '你好強！'], bronze: ['銅牌', '守住了！你好棒！'] }, RANK = { bronze: 1, silver: 2, gold: 3 };
  // 玩的時候用圖示代替文字，說明放在 aria-label
  const LANE = ['左路', '中路', '右路'], WHERE = ['左邊', '中間', '右邊'], SIDE = ['left', 'mid', 'right'], lanes = f => f.map(i => LANE[i]).join('、');
  const svg = (label, body, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" role="img" aria-label="${label}"><title>${label}</title>${body}</svg>`;
  const shieldPath = 'M12 1.5 21 5v6.5c0 5.5-3.8 9.3-9 11-5.200-1.700-9-5.500-9-11V5z', starPath = 'm12 1.500 3.200 6.700 7.300 1-5.300 5.100 1.300 7.300L12 18.100l-6.500 3.500 1.300-7.300L1.500 9.200l7.300-1z';
  const ICON = {
    shield: svg('防線', `<path d="${shieldPath}" fill="#2ab4ff" stroke="#fff" stroke-width="1.800"/><path d="M12 5v14c3-1.300 5.500-3.800 5.500-7.500V7.200z" fill="#8ff5ff"/>`),
    broken: svg('防線破了', `<path d="${shieldPath}" fill="#d8302a" stroke="#fff" stroke-width="1.800"/><path d="m13.500 2-4 6.500 4.500 3-4 4 2.500 6.500" fill="none" stroke="#1a1030" stroke-width="2.400"/>`),
    zombie: svg('殭屍', '<path d="M3 4h18v17H3z" fill="#7fca58"/><path d="M2 2h20v5H2z" fill="#35304a"/><path d="M5 9h6v6H5zm8 1h5v5h-5z" fill="#fff"/><path d="M8 11h2.500v3H8zm7 1h2v2.500h-2zM7 17h10v3H7z" fill="#2a2038"/><path d="M8.500 17h2v1.700h-2zm5 1.500h2V20h-2z" fill="#fff"/>'),
    down: svg('殭屍從這裡來', '<path d="M8 2h8v9h6L12 22 2 11h6z" fill="#fff" stroke="#8a1010" stroke-width="1.200"/>'),
    left: svg('左邊', '<path d="M22 8v8h-9v6L2 12 13 2v6z" fill="#fff"/>'), right: svg('右邊', '<path d="M2 8v8h9v6l11-10L11 2v6z" fill="#fff"/>'), mid: svg('中間', '<path d="M8 2h8v9h6L12 22 2 11h6z" fill="#fff"/>'),
    // 大招：和「射擊」同一把槍，但更大、金色、噴出三排子彈，背後有星芒。比例 3:2，高度跟著其他圖示
    power: svg('火力全開', '<path d="M11.0 -0.6 13.2 5.3 18.4 1.8 16.7 7.9 23.0 8.1 18.0 12.0 23.0 15.9 16.7 16.1 18.4 22.2 13.2 18.7 11.0 24.6 8.8 18.7 3.6 22.2 5.3 16.1 -1.0 15.9 4.0 12.0 -1.0 8.1 5.3 7.9 3.6 1.8 8.8 5.3z" fill="#f0401e"/><path d="M1 5h19v9h-7.500l-2 9H2.800L5 14H1z" fill="#ffd930" stroke="#4a1400" stroke-width="1.600" stroke-linejoin="round"/><g fill="#ffe860" stroke="#4a1400" stroke-width=".7"><path d="M4.5 -1.900h4.200l1.600 1.900-1.600 1.900h-4.200z" transform="translate(18 9.500) rotate(-30)"/><path d="M11.5 -1.900h4.200l1.600 1.900-1.600 1.900h-4.200z" transform="translate(18 9.500) rotate(-30)"/><path d="M4.5 -1.900h4.200l1.600 1.900-1.600 1.900h-4.200z" transform="translate(18 9.500) rotate(0)"/><path d="M11.5 -1.900h4.200l1.600 1.900-1.600 1.900h-4.200z" transform="translate(18 9.500) rotate(0)"/><path d="M4.5 -1.900h4.200l1.600 1.900-1.600 1.900h-4.200z" transform="translate(18 9.500) rotate(30)"/><path d="M11.5 -1.900h4.200l1.600 1.900-1.600 1.900h-4.200z" transform="translate(18 9.500) rotate(30)"/></g>', 'wide').replace('0 0 24 24', '0 0 36 24'),
    star: svg('好棒', `<path d="${starPath}" fill="#ffd830" stroke="#8a4a00" stroke-width="1.200"/>`), dim: svg('', `<path d="${starPath}" fill="#3a3060" stroke="#6a60a0" stroke-width="1.200"/>`),
    run: svg('走位', '<circle cx="14" cy="3.500" r="3" fill="#ffcf9f"/><path d="m13 8-4 6 4 3-1 6M9 14l-3 4H2M12.500 8 7 9.500 5 13M12.500 9l4 3.500 4-1" stroke="#ff9a4a" stroke-width="2.800" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'),
    shoot: svg('射擊', '<path d="M0 6h14v7H8.500l-1.500 8H1.500L3 13H0z" fill="#e8edf8"/><path d="M15 7.500h3.500v4H15zM20 7.500h4v4h-4z" fill="#ffb030"/>'),
    again: svg('再玩一次', '<path d="M12 3.500A8.500 8.500 0 1 1 4.200 9" fill="none" stroke="currentColor" stroke-width="3.400"/><path d="M13.500-1v9L6.500 3.500z" fill="currentColor"/>'), go: svg('繼續', '<path d="M5 2v20l16-10z" fill="currentColor"/>'),
    medal: svg('獎牌', `<path d="M5 0h5l3 9H8zm14 0h-5l-3 9h5z" fill="#e23b3b"/><circle cx="12" cy="15" r="8.300" fill="var(--c)" stroke="#fff" stroke-width="1.500"/><path d="m12 9.500 1.700 3.500 3.800.5-2.800 2.700.7 3.800-3.400-1.800L8.600 20l.7-3.800-2.800-2.700 3.800-.5z" fill="#fff"/>`)
  };
  // BOSS 的臉
  const head = (label, skin, extra, under = '') => svg(label, `${under}<path d="M3 4h18v17H3z" fill="${skin}"/><path d="M2 2h20v5H2z" fill="#35304a"/><path d="M5 9h6v6H5zm8 1h5v5h-5z" fill="#fff"/><path d="M8 11h2.500v3H8zm7 1h2v2.500h-2zM7 17h10v3H7z" fill="#2a2038"/>${extra}`);
  const Z = {
    giant: head('巨人殭屍', '#8ab04a', '<path d="m4 8 7 2.500M20 8l-6 2.500" stroke="#3a1000" stroke-width="2.200"/><path d="M-1 1 5-3l3 5zm26 0-6-4-3 5z" fill="#c8b890"/>'), king: head('殭屍王', '#9a6ae0', '<path d="M2 5V-4l5 4 5-5 5 5 5-4v9z" fill="#ffc931" stroke="#8a4a00" stroke-width="1"/><path d="m4 8 7 2.500M20 8l-6 2.500" stroke="#2a0030" stroke-width="2"/>')
  };
  // 槍、強化、進化
  const GUN = [
    svg('爆裂手砲', '<path d="M1 8h14v7H9l-1 7H2.500L4 15H1z" fill="#c8d2ea"/><path d="M15 6h7v11h-7z" fill="#ffb030"/><path d="M19 8h3v7h-3z" fill="#7a3a00"/>'), svg('霓虹雙衝鋒槍', '<path d="M1 2h15v4H8l-1 5H3l1-5H1zM1 13h15v4H8l-1 5H3l1-5H1z" fill="#c8d2ea"/><path d="M16 3h6v2h-6zM16 14h6v2h-6z" fill="#ff5ad0"/><path d="M4 3.500h9M4 14.500h9" stroke="#4af0ff" stroke-width="1.200"/>'),
    svg('龍息散彈槍', '<path d="M0 11 7 8h10v5H8l-6 6H0z" fill="#b06a30"/><path d="M9 7h9v2.500H9zm0 3.500h9V13H9z" fill="#d8dcf0"/><path d="m18 10 6-7-1.500 5H24l-2 2 2 2h-1.500L24 17z" fill="#ff6a20"/>'), svg('六管旋風機砲', '<path d="M1 6h8v12H1z" fill="#4a5578"/><path d="M9 5.500h13V8H9zm0 3.700h13v2.600H9zM9 13h13v2.600H9zm0 3.500h13V19H9z" fill="#d8e0f4"/><path d="M18 5h2.500v14.500H18z" fill="#ffb030"/><path d="M3 18h4v5H3z" fill="#ffb030"/>'),
    svg('雷神電漿砲', '<path d="M1 7h8v11H1z" fill="#5a48b8"/><path d="M7 5h15v3H7zm0 12h15v3H7z" fill="#d8e4ff"/><circle cx="16" cy="12.500" r="4" fill="#4ad8ff"/><path d="m17.500 8-4 5h2.500l-1.500 4 4.500-5.500h-2.500z" fill="#fff"/>')
  ];
  const MOD = {
    pierce: svg('子彈穿透', '<path d="M7 2h4v20H7zM14 2h4v20h-4z" fill="#8a80c0"/><path d="M0 10h16V6l8 6-8 6v-4H0z" fill="#4ab8ff" stroke="#fff" stroke-width="1"/>'), blast: svg('爆炸彈', '<path d="m12 0 2.500 6L20 3l-1.500 6L24 12l-5.500 3L20 21l-5.500-3L12 24l-2.500-6L4 21l1.500-6L0 12l5.500-3L4 3l5.500 3z" fill="#ff7a1e"/><circle cx="12" cy="12" r="5" fill="#ffe86a"/>'),
    spread: svg('散射', '<path d="m12 24-1.500-8h3zM10.500 16V7H8l4-7 4 7h-2.500v9zM9 17 4.500 10 2.500 11.500 1 3l7.500 3.500-2 1.500L11 15zM15 17l4.500-7 2 1.500L23 3l-7.500 3.500 2 1.500L13 15z" fill="#ff7ac0" stroke="#fff" stroke-width=".7"/>'), rapid: svg('射速加快', '<path d="m1 3 8 9-8 9h5l8-9-8-9zm9 0 8 9-8 9h5l8-9-8-9z" fill="#ffe04a" stroke="#8a4a00" stroke-width=".8"/>'),
  };
  const EVO = { firework: svg('進化：煙火大砲', '<g stroke-width="2.400" stroke-linecap="round"><path d="M12 9V1M12 15v8" stroke="#ff5a9a"/><path d="M9 12H1M15 12h8" stroke="#5affa0"/><path d="M10 10 4 4M14 14l6 6" stroke="#ffe04a"/><path d="m14 10 6-6M10 14l-6 6" stroke="#6ad0ff"/></g><circle cx="12" cy="12" r="2.500" fill="#fff"/>'), laser: svg('進化：貫穿雷射', '<path d="M0 7h24v10H0z" fill="#ff3a6a"/><path d="M0 10h24v4H0z" fill="#fff"/>'), blades: svg('進化：迴旋飛刃', '<path d="M12 12C10 5 14 0 22 2c-5 1-7 4-7 8zM12 12c7 2 9 8 4 11 2-5 0-8-4-9zM12 12C7 17 0 15 0 8c4 4 7 4 11 2z" fill="#6affd8" stroke="#fff" stroke-width=".8"/>') };
  Object.assign(ICON, {
    safe: svg('綠圈安全', '<ellipse cx="12" cy="13" rx="11" ry="8" fill="#20d86a99" stroke="#6affa0" stroke-width="2.400"/><path d="m6 12 5 5 8-10" fill="none" stroke="#fff" stroke-width="3"/>'), gear: svg('按鍵設定', '<path d="M10 0h4l.7 3.300 2.300 1L19.800 2.500l2.700 2.700L20.700 8l1 2.300L24 11v4l-3 .7-1 2.300 1.700 2.800-2.700 2.700-2.800-1.700-2.300 1L13.500 24h-4L9 21.700l-2.300-1-2.800 1.800-2.700-2.700L3 17l-1-2.300L0 14v-4l2.700-.7 1-2.300L2 4.200l2.700-2.700L7.500 3.300l2.300-1z" fill="currentColor"/><circle cx="12" cy="12" r="4.200" fill="#100e31"/>'),
    cup: svg('全部過關', '<path d="M5 1h14v8a7 7 0 0 1-14 0z" fill="#ffc931" stroke="#fff" stroke-width="1"/><path d="M5 3H1c0 6 2 8 5 8M19 3h4c0 6-2 8-5 8" fill="none" stroke="#ffc931" stroke-width="2.200"/><path d="M10 15h4v4h4v4H6v-4h4z" fill="#e89a10"/><path d="m12 3.500 1.200 2.600 2.800.3-2.100 1.900.6 2.800-2.500-1.400-2.500 1.400.6-2.800L8 6.400l2.800-.3z" fill="#fff"/>')
  });
  const MAP = focus => `<em class="map" role="img" aria-label="${lanes(focus)}">${[0, 1, 2].map(i => `<i class="${focus.includes(i) ? 'on' : ''}">${focus.includes(i) ? ICON.down : ''}</i>`).join('')}</em>`, medalIcon = m => `<span class="coin ${m || 'none'}" title="${m ? MEDAL[m][0] : '還沒有獎牌'}">${m ? ICON.medal : ICON.dim}</span>`;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 無法儲存時照常遊玩 */ } };
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, old = obj(read(SAVE, {}));
  // 舊存檔的裝備格式不同：begin 用 C.clean 檢查，看不懂就給該關的常見配置；獎牌照舊保留
  const data = { music: true, ...old, medals: Object.fromEntries(Object.entries(obj(old.medals)).filter(([n, m]) => RANK[m] && C.LEVELS[n - 1])), loads: obj(old.loads), seen: obj(old.seen), level: Number.isInteger(old.level) ? old.level : 1 };
  let keys = Object.fromEntries(Object.entries(ACTIONS).map(([k, v]) => [k, v[1]])); const own = obj(read(KEYS, {}));
  // 大招的預設鍵由 X 改成 R：還在用舊預設的自動換過來；R 已給別的動作時維持原設定
  const taken = Object.keys(ACTIONS).some(a => a !== 'ult' && own[a] === 'KeyR'); if (own.ult === 'KeyX' && !taken) { own.ult = 'KeyR'; write(KEYS, own); } else if (!own.ult && taken) own.ult = 'KeyX';
  for (const k in keys) if (typeof own[k] === 'string') keys[k] = own[k];
  if (new Set(Object.values(keys)).size < 6) keys = Object.fromEntries(Object.entries(ACTIONS).map(([k, v]) => [k, v[1]]));
  let view = null, s = null, mode = 'off', level = 1, load = null, held = new Set(), last = 0, acc = 0, time = 0, slow = 0, slowRate = 1, freeze = 0, hint = 0, banner = 0, slowFrames = 0, frames = 0, sum = 0, endAt = 0, asking = null, ultTip = 0;
  const save = () => write(SAVE, data);
  const keyName = c => ({ ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: '空白鍵', Enter: 'Enter', Backspace: '←刪除' })[c] || c.replace(/^(Key|Digit)/, '').replace('Numpad', '數字鍵');
  const kbd = a => '<kbd>' + keyName(keys[a]) + '</kbd>', key = a => keys[a] === 'Space' ? '<kbd class="space" role="img" aria-label="空白鍵"></kbd>' : kbd(a);

  // ---------- 介面 ----------
  function buttons() {
    q('Levels').innerHTML = C.LEVELS.map((l, i) => { const n = i + 1, m = data.medals[n], shut = LOCKED && n > 1 && !data.medals[n - 1]; return `<button data-level="${n}" class="${l.boss ? 'boss ' : ''}${m || ''}" ${shut ? 'disabled' : ''} aria-current="${n === level}" title="${m ? MEDAL[m][0] : ''}">${l.boss ? 'BOSS ' : ''}${n}</button>`; }).join('');
    q('Controls').innerHTML = `<span>${key('left')}${key('right')}${key('up')}${key('down')} ${ICON.run}</span><span>${key('fire')} ${ICON.shoot}</span><span>${key('ult')} ${ICON.power}</span>`;
    q('UltKey').textContent = keyName(keys.ult).slice(0, 3); q('Music').classList.toggle('off', !data.music);
  }
  q('Setup').innerHTML = ICON.gear; q('UltIcon').innerHTML = ICON.power; for (const [a, i] of [['fire', 'shoot'], ['ult', 'power']]) { const e = q('Touch').querySelector(`[data-act=${a}]`); e.innerHTML = ICON[i]; e.setAttribute('aria-label', ACTIONS[a][0]); }
  function say(html, cls = '', t = 1.9) { const b = q('Banner'); b.className = cls; b.innerHTML = html; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; banner = t; }

  // ---------- 提示 ----------
  // 只有屍王的「躲進綠色安全區」要教，第一次遇到才出現。其他招式和殭屍看場景就懂，不跳圖示
  function teachSafe() { if (!data.seen.safe && !(hint > 0)) { hint = 3; q('Hint').innerHTML = ICON.run + ICON.right + ICON.safe; data.seen.safe = 1; save(); } }
  // 中央與下方同一時間只出現一個提示，依序是：最後保險或進化、安全區、快漏、大招。排不到的先等，時間不會少
  const PROMPTS = ['Banner', 'Hint', 'Danger', 'UltTip'], clearPrompts = () => { banner = hint = ultTip = 0; for (const n of PROMPTS) q(n).hidden = true; };
  function prompts(dt) {
    const near = i => s.zs.reduce((n, z) => n + (z.lane === i && z.z > -3 ? 1 : 0), 0), lane = s.over ? -1 : s.line.danger.reduce((a, v, i) => v > 0 && (a < 0 || near(i) > near(a)) ? i : a, -1);
    const top = banner > 0 ? 'Banner' : hint > 0 ? 'Hint' : lane >= 0 ? 'Danger' : ultTip > 0 && !s.p.down ? 'UltTip' : ''; for (const n of PROMPTS) q(n).hidden = n !== top;
    if (top === 'Banner') banner -= dt; if (top === 'Hint') hint -= dt;
    if (top === 'Danger') set('danger', lane, v => { const e = q('Danger'); e.setAttribute('aria-label', WHERE[v] + '快漏了！'); e.innerHTML = ICON[SIDE[v]]; e.style.left = [28, 50, 72][v] + '%'; });
    if (top === 'UltTip') { ultTip -= dt; const p = view.at(s.p.x, 4.1, s.p.z), e = q('UltTip'); e.style.left = Math.max(9, Math.min(91, p.x * 100)) + '%'; e.style.top = Math.max(14, p.y * 100) + '%'; }
  }

  // ---------- 遊玩中的資訊 ----------
  let shown = {};
  const set = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } }, pips = (n, max) => `<u>${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</u>`;
  function hud() {
    const l = s.line, gate = l.phase === 'gate', last = l.wave === s.def.waves.length - 1;
    set('hearts', s.p.down > 0 ? -Math.ceil(s.p.down) : s.p.hp, v => { q('Hearts').setAttribute('aria-label', v < 0 ? `${-v} 秒後站起來` : `體力 ${v}`); q('Hearts').innerHTML = v < 0 ? `<em>♥ ${-v}</em>` : '♥'.repeat(v) + `<i>${'♥'.repeat(C.PLAYER_HP - v)}</i>`; });
    set('combo', s.combo >= 5 ? s.combo : 0, v => { const c = q('Combo'); c.hidden = !v; if (v) { c.textContent = v; c.setAttribute('aria-label', v + ' 連擊'); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; } });
    const full = s.energy >= C.ULT_NEED; set('ult', Math.round(s.energy / C.ULT_NEED * 60), v => { q('Ult').style.setProperty('--p', v * 6 + 'deg'); q('Ult').classList.toggle('full', full); });
    set('line', l.hp + '/' + l.max, () => { const v = Math.max(0, l.hp), e = q('Line'); e.setAttribute('aria-label', `防線剩 ${v} 格，共 ${l.max} 格`); e.querySelector('span').innerHTML = v ? ICON.shield : ICON.broken; e.querySelector('p').innerHTML = Array.from({ length: l.max }, (_, i) => `<i class="${i < v ? 'on' : ''}${i >= C.LINE.max ? ' more' : ''}"></i>`).join(''); e.querySelector('b').textContent = v; e.classList.toggle('low', v <= 3); });
    // BOSS 關開打後，右上角改放 BOSS 血條
    const b = s.boss && !s.boss.dead && !gate ? s.boss : null; q('Hud').classList.toggle('fight', !!b);
    set('boss', b ? Math.ceil(b.hp / b.max * 200) + (b.guard ? 1000 : 0) + (b.rage ? 5000 : 0) : -1, () => { const e = q('Boss'); e.hidden = !b; if (!b) return; q('BossHp').style.width = b.hp / b.max * 100 + '%'; e.classList.toggle('guard', !!b.guard); e.classList.toggle('rage', !!b.rage); e.querySelector('span').innerHTML = Z[b.kind]; e.setAttribute('aria-label', `${b.kind === 'king' ? '殭屍王' : '巨人殭屍'}，血量剩 ${Math.ceil(b.hp / b.max * 100)}%${b.rage ? '，狂暴' : ''}`); });
    set('wave', (gate ? 'g' : 'w') + l.wave, () => { const e = q('Wave'); q('Hud').classList.toggle('gate', gate); e.classList.toggle('next', gate); e.setAttribute('aria-label', gate ? `下一波：${lanes(l.focus)}` : last ? '大屍潮' : `第 ${l.wave + 1} 波`); e.querySelector('span').innerHTML = gate ? (s.def.boss ? Z[s.def.boss] : ICON.zombie) + MAP(l.focus) : ICON.zombie.repeat(l.wave + 1); });
    set('progress', gate ? 0 : Math.max(0, Math.round((1 - (s.queue.length + s.zs.length) / l.size) * 50) * 2), v => { q('Wave').querySelector('p i').style.width = v + '%'; });
    // 選門倒數：一圈遞減的圓，最後 3 秒變紅並顯示數字
    const open = !!l.gates, all = l.limit - C.LINE.rest, left = Math.max(0, all - l.at); q('Clock').hidden = !open; set('clock', open ? Math.round(left / all * 60) : -1, v => { q('Clock').style.setProperty('--p', v * 6 + 'deg'); }); set('count', open && left <= 3 ? Math.ceil(left) : 0, v => { q('Clock').classList.toggle('late', !!v); q('Clock').querySelector('b').textContent = v || ''; });
    gear();
  }
  // 只放目前的槍、已拿到的強化和進化；塔就在場景裡看得到，說明仍寫在 aria-label
  function gear() {
    const b = s.build, mods = C.MODS.filter(m => b.mods[m]); set('gear', [b.gun, ...C.MODS.map(m => b.mods[m]), b.evos, ...b.forts.map(f => f ? f.id + f.lv : '-')].join(), () => {
      q('Gear').setAttribute('aria-label', [C.GUNS[b.gun], ...b.evos.map(e => C.EVOS[e].name), ...mods.map(m => `${C.PICKS[m]} ${b.mods[m]} 級`), ...b.forts.map((f, i) => f ? `${LANE[i]}${C.PICKS[f.id]} ${f.lv} 級` : `${LANE[i]}沒有塔`)].join('、'));
      q('Gear').innerHTML = `<div class="gun">${GUN[b.gun]}</div>${mods.length ? `<div class="mods">${mods.map(m => `<span data-id="${m}">${MOD[m]}${pips(b.mods[m], C.MAX_LV)}</span>`).join('')}</div>` : ''}${b.evos.length ? `<div class="evos">${b.evos.map(e => EVO[e]).join('')}</div>` : ''}`;
    });
  }
  function overlay(html, cls = '') { const o = q('Over'); o.hidden = !html; o.className = cls; o.innerHTML = html || ''; }

  // ---------- 流程 ----------
  // 貫穿雷射是持續的聲音：射擊時每格通知，暫停、過關、失敗、重玩、離開都要關掉
  const beam = power => ZombieSound.beam?.(power);
  const song = () => ZombieSound.music(C.LEVELS[level - 1].boss ? 'boss' : level > 5 ? 'base' : 'town');
  // load 是這一關開始時的強化，輸了重玩時恢復
  function begin(n, build) {
    beam(0); level = n; load = C.clean(build || data.loads[n]) || C.expected(n); data.level = n; save(); s = C.create(n, load); view.reset(n); shown = {}; held.clear(); clearPrompts(); overlay(''); mode = 'play'; acc = 0; slow = freeze = 0; last = performance.now(); buttons();
    q('Hud').className = C.LEVELS[n - 1].boss ? 'boss' : ''; q('Boss').className = ''; song(); focus();
  }
  function finish() {
    beam(0); endAt = time; held.clear(); clearPrompts();
    const again = main => `<button class="go${main ? '' : ' alt'}" data-z="again" aria-label="再玩一次" title="再玩一次">${ICON.again}${main ? ' ' + key('fire') : ''}</button>`;
    if (!s.won) { mode = 'lost'; overlay(`<div class="badge" role="img" aria-label="防線破了，再試一次">${ICON.broken}</div><div class="tally">${ICON.zombie} <b>${s.kills}</b></div><div>${again(true)}</div>`); return; }
    const m = C.medal(s), final = level === C.LEVELS.length, had = Object.keys(data.medals).length; mode = 'won'; if (!(RANK[data.medals[level]] >= RANK[m])) data.medals[level] = m; if (!final) data.loads[level + 1] = C.copy(s.build); save(); buttons();
    const rank = `<div class="rank">${[1, 2, 3].map(i => i <= RANK[m] ? ICON.star : ICON.dim).join('')}</div><div class="tally">${ICON.shield} <b>${s.line.hp}</b>　${ICON.zombie} <b>${s.kills}</b></div>`, next = final ? '' : `<button class="go" data-z="next" aria-label="下一關" title="下一關">${ICON.go} <b>${level + 1}</b> ${key('fire')}</button>`, all = Object.keys(data.medals).length === C.LEVELS.length;
    // 打倒殭屍王，或剛好集滿十面獎牌，就有慶祝畫面
    if (final || all && had < C.LEVELS.length) { overlay(`<div class="confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i style="--x:${(i * 37 + 9) % 100}%;--d:${-(i * 13 % 30) / 10}s;--h:${i * 47 % 360};--t:${2.4 + i % 5 * .35}s"></i>`).join('')}</div><div class="cup" role="img" aria-label="${all ? '十關全部過關！你拯救了大家！' : '殭屍王倒下了！你拯救了大家！'}">${ICON.cup}</div><div class="coins">${C.LEVELS.map((_, i) => `<div>${medalIcon(data.medals[i + 1])}<b>${i + 1}</b></div>`).join('')}</div>${rank}<div>${next}${again(final)}</div>`, 'win party'); return; }
    overlay(`<div class="badge ${m}" role="img" aria-label="${MEDAL[m].join('，')}">${ICON.medal}</div>${rank}<div>${next}${again(false)}</div>`, 'win');
  }
  function pause() { if (mode !== 'play') return; mode = 'pause'; held.clear(); beam(0); ZombieSound.stop(); overlay(`<div><button class="go" data-z="resume" aria-label="繼續" title="繼續">${ICON.go}</button><button class="go alt" data-z="again" aria-label="重玩這一關" title="重玩這一關">${ICON.again}</button></div>`); }
  function resume() { if (mode !== 'pause') return; mode = 'play'; overlay(''); last = performance.now(); acc = 0; song(); focus(); }
  const act = { again: () => begin(level, load), next: () => begin(level + 1, s.build), resume };
  const flash = (n, c) => { const k = q(n).classList; k.remove(c); void q(n).offsetWidth; k.add(c); };
  // 規則事件接到介面。畫面效果在 view.event，聲音在 ZombieSound.event，每個事件各送一次；場景已經看得懂的不再跳圖示
  const REACT = {
    kill(e) { if (e.z.s > 1.5 && e.z.kind !== 'rock') freeze = .05; }, ready() { ultTip = 2; q('UltTip').innerHTML = key('ult') + ICON.power; }, rageOn() { ultTip = 0; slow = .25; slowRate = .35; },
    gatePick(e) { flash(e.id === 'repair' ? 'Line' : 'Gear', 'gain'); }, evolve(e) { say(EVO[e.evo], '', 1.4); },
    leak() { flash('Line', 'hurt'); flash('Hud', 'leak'); }, leakBig() { REACT.leak(); }, rescue() { say(`<span class="rescue">${ICON.shield}</span>`, '', 2.2); slow = 1; slowRate = .3; },
    boss() { requestAnimationFrame(() => flash('Boss', 'gain')); }, rage() { flash('Boss', 'gain'); }, slam() { flash('Hud', 'leak'); }, warn(e) { if (e.shape === 'safe') teachSafe(); }, bossDown() { slow = 1.3; slowRate = .3; }
  };
  function react(e) { view.event(e, s); ZombieSound.event(e); REACT[e.type]?.(e); }
  function frame(t) {
    if (mode === 'off') return; requestAnimationFrame(frame);
    const raw = Math.max(0, (t - last) / 1000), dt = Math.min(.05, raw); last = t; time += dt;
    if (mode === 'play') {
      if (raw < .25) { sum += raw; if (++frames >= 90) { if (sum / frames > 1 / 38 && view.quality > 0) { if (++slowFrames > 1) { view.setQuality(view.quality - 1); slowFrames = 0; } } else slowFrames = 0; frames = sum = 0; } }
      let rate = 1; if (slow > 0) { slow -= dt; rate = slowRate; } if (freeze > 0) { freeze -= dt; rate = 0; }
      acc = Math.min(acc + dt * rate, .1); const on = a => held.has(a);
      while (acc >= C.STEP) { acc -= C.STEP; C.tick(s, { x: on('right') - on('left'), z: on('down') - on('up'), fire: on('fire'), ult: on('ult') }); for (const e of s.events) react(e); s.events.length = 0; }
      view.draw(s, dt * rate, time); hud(); prompts(dt); ZombieSound.ambient(dt, s.zs); ZombieSound.rage(s.over ? 0 : s.line.rage); beam(s.over ? 0 : s.line.beam); ZombieSound.pump(!s.over && (!!s.boss?.rage || s.line.phase === 'wave' && s.line.wave === s.def.waves.length - 1)); if (s.done) finish();
    } else if (mode !== 'pause') { view.draw(s, dt, time); ZombieSound.pump(false); }
  }
  function open() {
    if (!view) try { view = ZombieView.make(canvas); } catch (e) { console.error(e); overlay('<h2>無法開啟 3D 畫面</h2><p>請改用最新版的 Chrome 或 Edge。</p>'); return; }
    const was = mode; begin(Math.max(1, Math.min(10, data.level))); if (was === 'off') requestAnimationFrame(frame);
  }
  function close() { if (mode === 'off') return; mode = 'off'; held.clear(); beam(0); ZombieSound.stop(); q('Keys').close?.(); }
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
