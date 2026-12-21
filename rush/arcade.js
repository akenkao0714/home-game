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
const titles=['極速紙翼','陀螺對決','蟲潮突圍'],subs=['SKY BREAKER','SPIN CLASH','SWARM ZERO'];
const modes=['休閒','標準','極限'];
const moves=[
 [['WASD / ↑↓←→','控制紙飛機穿越光框'],['Shift','瞬間加速，短暫無敵'],['E','光速穿梭，連續突破閘門']],
 [['按住再放開','滑鼠左鍵或空白鍵，金區發射'],['WASD / Shift','控制陀螺方向／鎖定衝撞'],['碰撞時連打','左鍵或空白鍵，超過目標可重擊'],['E','雷霆裂擊，強制破甲加傷']],
 [['WASD','移動，走近空投強化武器'],['滑鼠左鍵','瞄準，按住持續射擊'],['Shift','無敵翻滾'],['E','電磁殲滅波，清除蟲群與敵彈']]
];
const bosses=[['哨戒蜂巢','雷射堡壘','赤焰飛艦','天穹核心'],['鐵壁','雷震','燼火','破界者'],['暗巢母后','酸蝕女王','深淵蟲后','終焉蟲皇']];
const tips=['WASD 飛行　 SHIFT 衝刺　 E 光速穿梭','按住左鍵或空白鍵，放開發射　 WASD 走位　 SHIFT 鎖定衝撞　 E 雷霆裂擊','WASD 移動　 左鍵連射　 SHIFT 翻滾　 E 電磁殲滅波'];
let id=0,level=1,diff=1,mute=false,records={},persistent=true;
const saveKey='pixel-rush-scores-v1';
try{
 const data=JSON.parse(localStorage.getItem(saveKey));
 if(data){records=data.records||{};mute=!!data.mute;if([0,1,2].includes(data.diff))diff=data.diff}
}catch{persistent=false}
const record=(i=id,l=level,d=diff)=>records[[d,i,l]];
function save(){
 try{
  const other=JSON.parse(localStorage.getItem(saveKey))?.records||{};
  for(let k in other)if(!records[k]||other[k].score>records[k].score)records[k]=other[k];
  localStorage.setItem(saveKey,JSON.stringify({diff,mute,records}));persistent=true;
 }catch{persistent=false}
}
const home=$('#home'),arena=$('#arena'),modal=$('#modal'),input={keys:new Set(),aim:{x:400,y:132},fire:false,stick:null,auto:false};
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
$('#modes').insertAdjacentHTML('beforeend',modes.map((m,i)=>`<button data-i="${i}" data-do="diff"><span class="signal" style="--sig:${[green,gold,red][i]}">${[0,1,2].map(j=>'<i class="'+(i>=j?'on':'')+'"></i>').join('')}</span>${m}</button>`).join(''));
function sync(){
 document.querySelectorAll('.audio').forEach(b=>{b.innerHTML=icon(mute?'mute':'sound');b.title=mute?'開啟音效':'關閉音效';b.setAttribute('aria-label',b.title)});
 document.querySelectorAll('[data-do=diff]').forEach((b,i)=>b.setAttribute('aria-pressed',i===diff));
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
 modal.close();arena.hidden=true;home.hidden=false;game=null;scene='home';resetInput();window.scrollTo(0,origin);
}
function goalText(){
 if(level%5===0)return ['按住空白鍵或左鍵反擊，避開紅色砲擊區。','連打破甲，留意狂暴反擊。'+(level>=10?'衝刺能穿過震波。':''),'閃開放射彈幕，集中火力擊倒蟲王。'][id];
 return ['穿過 '+(13+Math.floor(level*.55))+' 道閘門。貼近中心能加速蓄能。','碰撞才開啟連打，先耗盡對方體力就獲勝。','殲滅 '+(19+level*2+diff*5)+' 隻小強。散射、速射與穿甲可疊加。'][id];
}
function select(){
 scene='select';arena.hidden=true;home.hidden=false;game=null;resetInput();
 let levels=Array.from({length:20},(_,j)=>{
  const l=j+1,b=l%5===0;
  return `<button data-do="level" data-i="${l}" class="lv ${b?'boss':''} ${record(id,l)?'won':''}" aria-pressed="${l===level}" aria-label="第 ${l} 關${b?' BOSS':''}">${num(l)}${b?'<small>BOSS</small>':''}</button>`;
 }).join('');
 let list=moves[id].map(v=>row(...v)).join('');
 panel(subs[id]+'　/　'+modes[diff],titles[id],
 `<div class="levelset">${levels}</div><p><b>${level%5?'STAGE '+num(level):'BOSS ・ '+bossName()}</b>　${record()?'最佳 '+record().grade+'　'+record().score+' 分':''}<br>${goalText()}</p>
 <div id="commands">${list}</div><div class="actions">${action('start',icon('play')+'進入第 '+level+' 關')}</div>`);
}
function start(){
 modal.close();home.hidden=true;arena.hidden=false;arena.dataset.skin=id;window.scrollTo(0,0);
 $('#stage').textContent=titles[id]+'　'+num(level)+' / 20　'+(level%5?modes[diff]:bossName());
 $('#controls').textContent=tips[id]+(id===0&&level%5===0?'　 空白鍵反擊':'');
 $('#touch [data-code="Space"]').textContent=['開火','發射 / 連打','射擊'][id];
 $('#touch [data-code="Space"]').hidden=id===0&&level%5!==0;
 game=[flight,spin,swarm][id](level,diff);beat=beatNo=0;fx=[];alerts=[];shake=flash=0;outcome=null;
 resume(id===1?0:1.95);
}
function resume(t=1.25){
 resetInput();modal.close();count=t;scene='play';accum=0;last=performance.now();canvas.focus({preventScroll:true});
}
function pause(leave=false){
 if(scene!=='play'||outcome)return;
 if(id===1&&game.mode()==='charge')game.release('Space');
 resetInput();scene='pause';
 panel('PAUSED',leave?'離開這一關？':'暫停',`<p>${leave?'離開後本次分數不會保留。':goalText()}</p>${moves[id].map(v=>row(...v)).join('')}<div class="actions">${action('resume','繼續')}${action('start','重玩',true)}${action('levels','選關',true)}${action('home','主畫面',true)}</div>`,'resume');
}
function finish(){
 resetInput();scene='result';
 const {won,grade,score,info}=outcome;
 if(won&&score>(record()?.score||0)){records[[diff,id,level]]={score,grade};save()}
 (won?[523,659,784,1047]:[392,294,196]).forEach((f,i)=>tone(f,f,.22,'triangle',.09,.1*i));
 panel(won?'STAGE CLEAR':'GAME OVER',won?(level===20?'終極 BOSS 擊破！':'任務完成'):'挑戰失敗',
 `<p>${titles[id]} ・ ${modes[diff]} ・ 第 ${level} 關</p>
 <div class="score">${won?grade+'　':''}${score.toLocaleString()} <small>PTS</small></div>
 <p>${info}</p>${won?'':'<p>'+['瞄準光框中心，來不及轉向時按 Shift 穿越。','抓準金色區放開，撞上時才連按。能量滿就按 E。','保持移動，先拿空投。被包圍時按 E 清場。'][id]+'</p>'}
 <div class="actions">${won&&level<20?action('next','下一關'):''}${action('start','再戰',won&&level<20)}${action('levels','選關',true)}${action('home','主畫面',true)}</div>`,'levels');
}
const commands={
 home:lobby,levels:select,start,next(){level++;start()},resume:()=>resume(),pause:()=>pause(),leave:()=>pause(true),
 diff(i){diff=i;sync();save()},sound(){mute=!mute;sync();save();if(scene==='play')canvas.focus()},
 select(i){id=i;level=1;while(record()&&level<20)level++;select()},
 level(i){level=i;select();modal.querySelector('[aria-pressed=true]').focus({preventScroll:true})},
 help(){panel('HOW TO PLAY','操作說明','<p>選擇難度與遊戲，任選 20 關挑戰。<br>每 5 關都有一位 BOSS。</p>'+row('WASD / 方向鍵','移動或控制方向')+row('Shift','短距離衝刺')+row('E','能量滿時發動絕招')+row('Esc / P','暫停或繼續')+'<p>觸控裝置請橫放，拖曳左側移動，右側瞄準開火。陀螺可直接點擊戰場。</p><div class="actions">'+action('home','返回')+'</div>','home',0)},
 scores(){
  const rows=titles.map((name,i)=>{
   let scores=Array.from({length:20},(_,l)=>record(i,l+1)).filter(Boolean);
   return row(name,scores.length+' / 20 關　'+scores.reduce((s,v)=>s+v.score,0).toLocaleString()+' 分');
  }).join('');
  panel('HIGH SCORES  /  '+modes[diff],'個人戰績',rows+'<p>不同難度分開計分，累計每關的最高通關分數。<br>'+(persistent?'紀錄保存在目前的瀏覽器。':'目前無法儲存進度。')+'</p><div class="actions">'+action('home','返回')+'</div>','home',0);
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
 if(scene!=='play'||e.altKey||e.ctrlKey||e.metaKey)return;
 if(!/^(Arrow(Up|Right|Down|Left)|Space|Key[WASDE]|Shift(Left|Right))$/.test(e.code))return;
 e.preventDefault();if(!e.repeat)down(keyName(e.code));
});
window.addEventListener('keyup',e=>up(keyName(e.code)));
window.addEventListener('blur',()=>pause());
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function coords(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*480/r.width,y:(e.clientY-r.top)*270/r.height}}
canvas.onpointerdown=e=>{
 if(scene!=='play'||e.button!==0)return;
 canvas.focus();canvas.setPointerCapture(e.pointerId);
 let v=coords(e),left=e.pointerType==='touch'&&v.x<240&&id!==1;
 touches.set(e.pointerId,{...v,left});
 if(id===1)down('Space');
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
function frame(t){
 if(scene==='play'){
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
  paint(game,count);
 }
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
