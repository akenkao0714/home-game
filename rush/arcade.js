'use strict';
const icons={
 trophy:'M4 2h16v3h3v8h-4v2h-4v3h4v3H5v-3h4v-3H5v-2H1V5h3zm0 5H3v4h2V7zm15 0v4h2V7z',
 sound:'M2 9h4V7h3V5h3V3h2v18h-2v-2H9v-2H6v-2H2zm14-2h2v2h2v6h-2v2h-2zm4-4h2v3h2v12h-2v3h-2v-4h2V7h-2z',
 mute:'M2 9h4V7h3V5h3V3h2v18h-2v-2H9v-2H6v-2H2zm14-1h2v2h-2zm4 0h2v2h-2zm-2 2h2v3h-2zm-2 3h2v2h-2zm4 0h2v2h-2z',
 play:'M3 2h4v2h3v2h3v2h3v2h4v4h-4v2h-3v2h-3v2H7v2H3z'
};
const icon=s=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="'+(s==='trophy'?gold:'currentColor')+'" fill-rule="evenodd" d="'+icons[s]+'"/></svg>';
function logo(){
 const c=$('#brand').getContext('2d');
 const shapes={P:[62,63,51,51,63,62,48,48,48],I:[15,15,6,6,6,6,6,15,15],X:[51,51,51,30,12,30,51,51,51],E:[63,63,48,48,62,48,48,63,63],L:[48,48,48,48,48,48,48,63,63],R:[62,63,51,51,62,60,54,51,51],U:[51,51,51,51,51,51,51,63,30],S:[31,63,48,48,30,3,3,63,62],H:[51,51,51,51,63,51,51,51,51]};
 function fill(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 let blocks=[],x=32;
 for(let ch of 'PIXEL RUSH'){
  if(ch===' '){x+=6;continue}
  let w=ch==='I'?4:6;
  shapes[ch].forEach((row,i)=>{for(let j=0;j<w;j++)if(row&(1<<(w-1-j)))blocks.push([x+j*3-Math.floor(i/2)*2,4+i*3,i,x>125])});
  x+=w*3+3;
 }
 for(let [dx,dy,size,col] of [[-2,3,3,'#07041c'],[-1,2,2,'#361270'],[0,1,1,'#19113d']])
  for(let [x,y] of blocks)fill(x+dx-size,y+dy-size,3+size*2,7+size*2,col);
 for(let [x,y,,b] of blocks)fill(x,y+4,3,3,b?'#ac193d':'#4542cb');
 for(let [x,y,i,b] of blocks){
  let ramp=b?['#fff9ad','#ffec60','#ffdf30','#ffcd25','#ffae19','#ff9514','#ff7119','#ff5b16','#ff461c']:['#fff','#fff','#fff','#f6fcff','#dcfaff','#b7f2ff','#92e9ff','#71dcff','#51c4ff'];
  fill(x,y,3,3,ramp[i]);
 }
 for(let i=0;i<3;i++){
  fill(2+i*3,12+i*6,22-i*5,3,['#86efff','#3db9ff','#425fed'][i]);
  fill(224-i*2,12+i*6,20-i*4,3,['#ffde43','#ff9435','#f52f49'][i]);
 }
}
logo();
const titles=['紙飛機','陀螺對決','打小強','小不點','殭屍來了！'],subs=['PAPER PLANE','SPIN CLASH','ROACH SMASH','LITTLE DOT','ZOMBIE RUSH'];
const moves=[
 [['移動滑鼠','上下左右控制飛行，無需點擊'],['飛行物','從前方迎面飛來，提早移開'],['三次機會','被撞到 3 次就失敗'],['擦身而過','貼近閃過可獲得額外分數']],
 [['按住再放開','滑鼠左鍵或空白鍵，金區發射'],['WASD / Shift','控制陀螺方向／鎖定衝撞'],['碰撞時','依序按出畫面上的 3 個英文字母'],['評價','1 秒內 PERFECT，2 秒內 GOOD，3 秒內 NICE'],['E','雷霆裂擊，下次碰撞破甲加傷']],
 [['WASD','移動，撿取空投武器（只限本關）'],['滑鼠左鍵','瞄準，按住持續射擊'],['空白鍵','按住自動瞄準最近的小強'],['Shift','閃身步，短暫無敵'],['E','天殘腳，集滿氣後跳起重踩'],['紅光','蟲王蓄力震擊，快離開紅圈']]
];
const bosses=[['草地捕手','交叉雙網','疾風網陣','天羅地網'],['鐵壁','雷震','燼火','破界者'],['暗巢母后','酸蝕女王','深淵蟲后','終焉蟲皇']];
const tips=['移動滑鼠控制方向　 避開迎面飛來的東西　 被撞 3 次失敗','按住左鍵或空白鍵，放開發射　 WASD 走位　 SHIFT 鎖定衝撞　 E 雷霆裂擊　 碰撞時按出英文字母','WASD 移動　 左鍵連射　 SHIFT 閃身步　 E 天殘腳'];
// 首頁不再選難度，全部使用原本的「標準」；紀錄沿用標準難度的編號。
const diff=1;
// 小不點的音效開關獨立，每次進入都是開啟：以前關掉會一直記住，讓人以為遊戲沒有音效。
let trailMute=false;
let id=0,level=1,mute=false,records={},persistent=true;
const saveKey='pixel-rush-survival-v2';
try{
 const data=JSON.parse(localStorage.getItem(saveKey));
 if(data){records=data.records||{};mute=!!data.mute}
}catch{persistent=false}
const record=(i=id,l=level)=>records[[diff,i,l]];
function save(){
 try{
  const other=JSON.parse(localStorage.getItem(saveKey))?.records||{};
  for(let k in other)if(!records[k]||other[k].score>records[k].score)records[k]=other[k];
  localStorage.setItem(saveKey,JSON.stringify({mute,records}));persistent=true;
 }catch{persistent=false}
}
const home=$('#home'),arena=$('#arena'),trail=$('#trail'),zombie=$('#zombie'),modal=$('#modal'),input={keys:new Set(),aim:{x:400,y:132},fire:false,stick:null,auto:false};
let scene='home',game=null,last=0,count=0,accum=0,endTime=0,outcome,origin=0,touches=new Map();
const num=n=>('0'+n).slice(-2),bossName=()=>bosses[id][Math.floor((level-1)/5)];
const row=(a,b)=>'<div class="row"><b>'+a+'</b><span>'+b+'</span></div>';
const action=(cmd,name,alt=false)=>'<button class="go '+(alt?'alt':'')+'" data-do="'+cmd+'">'+name+'</button>';
$('.trophy').insertAdjacentHTML('afterbegin',icon('trophy'));
$('#games').innerHTML=titles.map((t,i)=>`<button class="cart" data-skin="${i}" data-do="select" data-i="${i}"><span class="shell"><span class="inside">
 <span class="cover"></span><span class="idx">0${i+1}</span>
 <span class="gameName">${t}</span><span class="english">${subs[i]}</span>
 <span class="go">${icon('play')}開始遊戲</span>
 </span></span></button>`).join('');
function sync(){
 Climb.mute(trailMute);ZombieSound.mute(trailMute);
 document.querySelectorAll('.audio').forEach(b=>{const off=b.closest('#trail,#zombie')?trailMute:mute;b.innerHTML=icon(off?'mute':'sound');b.title=off?'開啟音效':'關閉音效';b.setAttribute('aria-label',b.title)});
}
sync();
function unlock(){
 if(!ac&&window.AudioContext)try{ac=new AudioContext()}catch{}
 if(ac?.state==='suspended')ac.resume();
}
function resetInput(){
 input.keys.clear();input.fire=input.auto=false;input.stick=null;touches.clear();
}
function panel(kicker,title,body,exit='home',skin=id){
 modal.dataset.skin=skin;modal.innerHTML=`<button class="close" data-do="${exit}" aria-label="關閉">×</button><div class="kicker">${kicker}</div><h2 id="heading">${title}</h2>${body}`;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;modal.querySelector('.actions button').focus({preventScroll:true});
}
function lobby(){
 Climb.close();Zombie.close();modal.close();arena.hidden=trail.hidden=zombie.hidden=true;home.hidden=false;game=null;scene='home';resetInput();window.scrollTo(0,origin);
}
let runScore=0,advanceIn=0;
function goalText(){
 if(id===0)return level%5?'閃避迎面飛來的東西，飛行 1 分鐘抵達終點。':'躲開捕手的網子，飛行 1 分鐘抵達終點。';
 if(id===1)return level%5?'碰撞時按出 3 個英文字母攻擊，先耗盡對方體力就獲勝。':'按對字母擊破護甲，留意狂暴反擊。'+(level>=10?'衝刺能穿過震波。':'');
 return (level%5?'第 '+(59+level)+' 秒出現最後一波，消滅所有小強。':'撐過 60 秒，再擊倒蟲王。')+'<br>死亡後從第 1 關重來。';
}
function select(){
 scene='select';level=1;runScore=0;arena.hidden=true;home.hidden=false;game=null;resetInput();
 const zones=id===2?roomNames:bosses[id];
 const route=zones.map((name,i)=>'<div><small>'+num(i*5+1)+' – '+num(i*5+5)+'</small>'+name+'</div>').join('');
 panel(subs[id],titles[id],
 `<div class="route">${route}</div><p><b>連闖 20 關　每 5 關挑戰 BOSS</b><br>${goalText()}</p>
 <div id="commands">${moves[id].map(v=>row(...v)).join('')}</div>
 <div class="actions">${action('start',icon('play')+'從第 1 關開始')}</div>`);
}
// 小不點有自己的畫面、按鍵和紀錄，不使用難度與二十關流程。
function selectTrail(){
 scene='select';resetInput();
 panel(subs[3],Zhuyin.html(titles[3]),`<div class="kids story">${['跳過機關','打倒怪物','走到旗子就過關！'].map(v=>`<div>${Zhuyin.html(v)}</div>`).join('')}</div>
 <div class="actions kids">${action('start',icon('play')+Zhuyin.html('開始遊戲'))}</div>`);
}
function startTrail(){
 modal.close();home.hidden=true;trail.hidden=false;scene='trail';window.scrollTo(0,0);trailMute=false;sync();Climb.open();
}
// 「殭屍來了！」同樣有自己的畫面、按鍵和紀錄。
function selectZombie(){
 scene='select';resetInput();
 panel(subs[4],titles[4],`<div class="kids story"><div>守住你的塔</div><div>搶空投，把槍和塔升級</div><div>打倒殭屍王！</div></div>
 <div class="actions kids">${action('start',icon('play')+'開始遊戲')}</div>`);
}
function startZombie(){
 modal.close();home.hidden=true;zombie.hidden=false;scene='zombie';window.scrollTo(0,0);trailMute=false;sync();Zombie.open();
}
function start(){
 modal.close();home.hidden=true;arena.hidden=false;arena.dataset.skin=id;window.scrollTo(0,0);
 const label=id===2?roomNames[Math.floor((level-1)/5)]:level%5?'':bossName();
 $('#stage').textContent=titles[id]+'　'+num(level)+' / 20　'+label+(level%5?'':' • BOSS');
 $('#controls').textContent=tips[id];
 $('#touch').hidden=id===0;
 $('#touch [data-code="ShiftLeft"]').textContent=id===1?'衝撞':'閃身步';
 $('#touch [data-code="Space"]').textContent=id===1?'發射':'射擊';
 input.aim=id===0?{x:240,y:165}:{x:400,y:132};
 game=[flight,spin,swarm][id](level,diff);beat=beatNo=0;fx=[];alerts=[];shake=flash=0;outcome=null;
 resume(id===1||(id===0&&level===1)?0:1.95);
}
function resume(t=1.25){
 resetInput();modal.close();count=t;scene='play';accum=0;last=performance.now();canvas.focus({preventScroll:true});
}
function pause(leave=false){
 if(scene!=='play'||outcome)return;
 if(id===1&&game.mode()==='charge')game.release('Space');
 resetInput();scene='pause';
 panel('PAUSED',leave?'結束這次挑戰？':'暫停',`<p>${leave?'離開後下次從第 1 關開始。':goalText()}</p>${moves[id].map(v=>row(...v)).join('')}<div class="actions">${action('resume','繼續')}${action('home','回主畫面',true)}</div>`,'resume');
}
function finish(){
 resetInput();scene='result';
 const {won,grade,score,info}=outcome;
 if(won){
  runScore+=score;
  if(score>(record()?.score||0)){records[[diff,id,level]]={score,grade};save()}
 }
 (won?[523,659,784,1047]:[392,294,196]).forEach((f,i)=>tone(f,f,.22,'triangle',.09,.1*i));
 const next=won&&level<20;
 if(next){scene='advance';advanceIn=2.8}
 const restart=won||id===2;
 let message=won?'已全破 20 關':[
  '飛行物還遠的時候就先移開。',
  '指針進入金色區域時放開，碰撞時按出畫面上的字母。',
  '生存挑戰結束。下次從第 1 關重新開始。'
 ][id];
 if(next){
  let nextName=(level+1)%5?'':'BOSS ・ '+bosses[id][Math.floor(level/5)];
  if(id===2&&level%5===0)nextName=roomNames[level/5];
  message='即將進入第 '+(level+1)+' 關　'+nextName+'<div class="timer"><i id="progress"></i></div>';
 }
 panel(won?(next?'STAGE CLEAR':'ALL CLEAR'):'GAME OVER',won?(next?'關卡完成':'全破！'):'挑戰失敗',
 `<p>${titles[id]} ・ 第 ${level} 關</p>
 <div class="score">${won?grade+'　':''}${score.toLocaleString()} <small>PTS</small></div>
 <p>${info}　累計通關分數 ${runScore.toLocaleString()}</p><div class="note">${message}</div>
 <div class="actions">${next?action('next','立即進入下一關'):action(restart?'restart':'start',restart?'從第 1 關重新開始':'重試本關')}${action('home','回主畫面',true)}</div>`,'home');
}
function advance(){
 if(scene!=='advance'||level>=20)return;
 level++;start();
}
const commands={
 home:lobby,start(){id===3?startTrail():id===4?startZombie():start()},next:advance,restart(){runScore=0;level=1;start()},resume:()=>resume(),pause:()=>pause(),leave:()=>pause(true),
 sound(){if(scene==='trail'||scene==='zombie')trailMute=!trailMute;else mute=!mute;sync();save();if(scene==='play')canvas.focus();if(scene==='trail')Climb.focus();if(scene==='zombie')Zombie.focus()},
 select(i){id=i;i===3?selectTrail():i===4?selectZombie():select()},
 help(){panel('HOW TO PLAY','操作說明','<p>前三款從第 1 關自動接續至第 20 關，每 5 關一次 BOSS 戰。<br>小不點共 15 關，另有 3 個 BOSS 關和 6 個練習關，可任選。<br>殭屍來了！共 10 關，第 5、10 關是 BOSS。</p>'+row('紙飛機','移動滑鼠躲避，被撞 3 次失敗')+row('陀螺對決','按住蓄力，碰撞時按出英文字母')+row('打小強','WASD 移動，滑鼠瞄準連射')+row('小不點','方向鍵移動與爬梯，空白鍵跳，X 攻擊，C 衝刺，R 換武器；按「設定」可更改')+row('殭屍來了！','方向鍵走位，按住空白鍵射擊，X 大招；按「設定」可更改')+row('Shift / E','陀螺：衝撞和絕招　打小強：閃身步和天殘腳')+row('Esc / P','暫停或繼續（小不點的 Esc 是重來）')+'<p>打小強死亡後從第 1 關重來。<br>紙飛機與陀螺可以重試當關。</p><div class="actions">'+action('home','返回')+'</div>','home',0)},
 scores(){
  const rows=titles.map((name,i)=>{
   if(i===3)return row(name,Climb.summary());if(i===4)return row(name,Zombie.summary());
   let scores=Array.from({length:20},(_,l)=>record(i,l+1)).filter(Boolean);
   return row(name,scores.length+' / 20 關　'+scores.reduce((s,v)=>s+v.score,0).toLocaleString()+' 分');
  }).join('');
  panel('HIGH SCORES','個人戰績',rows+'<p>累計每關的最高通關分數。小不點記錄最佳時間。<br>'+(persistent?'紀錄保存在目前的瀏覽器。':'目前無法儲存進度。')+'</p><div class="actions">'+action('home','返回')+'</div>','home',0);
 }
};
document.addEventListener('click',e=>{
 let btn=e.target.closest('button[data-do]');if(!btn)return;
 if(scene==='home')origin=window.scrollY;
 unlock();commands[btn.dataset.do](+btn.dataset.i);tone(575,864,.07);
});
modal.addEventListener('cancel',e=>{e.preventDefault();commands[modal.querySelector('.close').dataset.do]()});
function down(k){
 if(scene!=='play'||outcome||input.keys.has(k))return;
 input.keys.add(k);if(count<=0)game.press(k,input);
}
function up(k){
 if(input.keys.delete(k)&&scene==='play'&&!outcome)game.release?.(k);
}
function keyName(k){return k==='ShiftRight'?'ShiftLeft':k}
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'||e.code==='KeyP'){
  if(scene==='play'){e.preventDefault();if(!e.repeat)pause()}
  else if(scene==='pause'&&!e.repeat){e.preventDefault();resume()}
  return;
 }
 if(e.code==='Space'&&scene!=='play'&&e.repeat){e.preventDefault();return}
 if(id===0||scene!=='play'||e.altKey||e.ctrlKey||e.metaKey)return;
 // 陀螺碰撞時整個字母區都是答案鍵；P 保留給暫停。
 const typing=id===1&&game.mode()==='clash'&&/^Key[A-Z]$/.test(e.code);
 if(!typing&&!/^(Arrow(Up|Right|Down|Left)|Space|Key[WASDE]|Shift(Left|Right))$/.test(e.code))return;
 e.preventDefault();if(!e.repeat)down(keyName(e.code));
});
window.addEventListener('keyup',e=>up(keyName(e.code)));
window.addEventListener('blur',()=>pause());
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function coords(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*480/r.width,y:(e.clientY-r.top)*270/r.height}}
canvas.onpointerdown=e=>{
 if(scene!=='play'||e.button!==0)return;
 canvas.focus();canvas.setPointerCapture(e.pointerId);
 let v=coords(e),left=e.pointerType==='touch'&&v.x<240&&id===2;
 touches.set(e.pointerId,{...v,left});
 if(id===0)input.aim=v;
 else if(id===1)down('Space');
 else if(!left){input.fire=true;input.aim=v}
};
canvas.onpointermove=e=>{
 let t=touches.get(e.pointerId),v=coords(e);
 if(t?.left)input.stick={x:(v.x-t.x)/24,y:(v.y-t.y)/24};
 else if(e.pointerType!=='touch'||t)input.aim=v;
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 let t=touches.get(e.pointerId);if(!t)return;touches.delete(e.pointerId);
 if(t.left)input.stick=null;else if(id===1)up('Space');else input.fire=false;
};
canvas.oncontextmenu=e=>e.preventDefault();
document.querySelectorAll('#touch button').forEach(b=>{
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);down(b.dataset.code)};
 b.onpointercancel=b.onpointerup=b.onlostpointercapture=()=>up(b.dataset.code);
});
// 觸控裝置在陀螺碰撞時，用四個字母按鈕代替鍵盤。
let shownLetters='';
function letters(){
 const typing=id===1&&game.mode()==='clash',choices=typing?game.read().choices:[];
 $('#touch').dataset.mode=typing?'type':'';
 if(choices.join('')===shownLetters)return;
 shownLetters=choices.join('');
 $('#letters').innerHTML=choices.map(c=>`<button data-letter="${c}">${c}</button>`).join('');
}
$('#letters').addEventListener('pointerdown',e=>{
 const c=e.target.dataset.letter;if(!c)return;
 e.preventDefault();down('Key'+c);up('Key'+c);
});
function frame(t){
 if(scene==='advance'){
  if(!document.hidden)advanceIn-=Math.min(.1,Math.max(0,(t-last)/1000));
  last=t;
  $('#progress').style.transform='scaleX('+Math.max(0,advanceIn/2.8)+')';
  if(advanceIn<=0)advance();
 }else if(scene==='play'){
  accum+=Math.min(.1,Math.max(0,(t-last)/1000));last=t;
  while(accum>=1/60){
   const dt=1/60;accum-=dt;
   tickFx(dt);
   if(outcome){if((endTime-=dt)<=0){finish();break}}
   else if(count>0)count-=dt;
   else{
    if(id!==1||game.mode()!=='ready')music(dt,id);
    outcome=game.step(dt,input);
    if(outcome){endTime=.54;hit(240,133,outcome.won?gold:red,1.4)}
   }
  }
  paint(game,count);letters();
 }
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
