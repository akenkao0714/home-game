'use strict';
// 小不點：機器人用正式規則跑完 15 關、3 個 BOSS 關和 6 個練習關，並確認少了武器、衝刺或二段跳就過不了該關。各關平行執行。
const assert=require('assert'),{fork}=require('child_process');
const Core=require('../rush/climb/core.js'),LEVELS=require('../rush/climb/levels.js'),Bot=require('./climb-bot.js');
const H=Core.STEP;

// without：拿掉 gear、axe、dash 或 double；jump 表示機器人不跳
function play(n,without){
 const L=Core.build(LEVELS[n],n);
 if(without==='dash'||without==='double')L[without]=false;
 if(without==='jump')L.noJump=true;
 if(without==='gear'){L.gear=[];L.pickups=[]}
 if(without==='axe'){L.gear=L.gear.filter(w=>w!=='axe');L.pickups=[]}
 const s=Core.create(L);
 let plan,k=0,held=false;
 for(let i=0;!s.won&&s.t<(without&&without!=='jump'?24:80);i++){
  if(i%12===0){const c=Bot.choose(s,L,{plan,k,held});plan=c.plan;k=c.k}
  const a=Bot.intent(s,L,plan,k++);
  Core.tick(s,L,{dx:a.dx,dy:a.dy,hold:a.hold,jump:a.hold&&!held,dash:a.dash,act:a.act,swap:a.swap});
  held=a.hold;s.events.length=0;
 }
 return {won:s.won,time:s.t,deaths:s.deaths,floor:s.floor,x:Math.round(s.x),medal:Core.medal(L,s.t)};
}

// 量出實際能力：在空地上能跨多寬、跳多高，再和關卡資料比較。
function abilities(){
 const flat={theme:'dusk',medals:[1,1],floors:[{y:480,x:[0,960],cp:40,dir:1,gaps:[[200,700]]}],flag:950};
 const reach=(index,dash,second)=>{
  let far=0;
  for(const wait of dash)for(const again of second){
   const L=Core.build(flat,index),s=Core.create(L);
   let left=0;
   for(let i=0;s.deaths===0&&i<400;i++){
    // 走到最邊緣、用完離地後的寬限時間才起跳，是最遠的情況。
    const edge=s.x+0>=200+13&&!left;
    if(edge)left=i;
    const air=left?i-left:-1;
    if(s.y+Core.H<=480)far=Math.max(far,s.x+Core.W-200);
    Core.tick(s,L,{dx:1,dy:0,jump:edge||air===again,hold:true,dash:air===wait});
   }
  }
  return far;
 };
 const range=[...Array(16)].map((_,i)=>8+i*7);
 const high=second=>{const L=Core.build({...flat,floors:[{y:480,x:[0,960],cp:40,dir:1}]},14),s=Core.create(L);let top=440;
  for(let i=0;i<200;i++){Core.tick(s,L,{dx:0,dy:0,jump:i===0||i===second,hold:true});top=Math.min(top,s.y)}return 440-top};
 return {jump:reach(4,[999],[999]),dash:reach(5,range,[999]),double:reach(14,[999],range),both:reach(14,range,range),
  high:high(999),higher:Math.max(...range.map(high))};
}

// 練習關：對手不會傷人；木頭人連挨 3、4、5 下才暴氣逃跑；光球的光波要二段跳才躲得過，被碰到只彈開。
function practice(all){
 const get=code=>all.find(l=>l.code===code);
 let L=get('P4'),s=Core.create(L),foe=s.foes[0];
 assert.deepEqual([L.gear.join(),L.flag,s.life],['sword',null,0]);
 // 走到木頭人身上：它一直跑來跑去，碰到也不受傷；不攻擊就不會過關。
 const x0=foe.x;let far=0,touched=false;
 for(let i=0;i<12/H;i++){const b=Core.foeBox(s,L,0);Core.tick(s,L,{dx:Math.sign(b.x+b.w/2-s.x-14),dy:0});far=Math.max(far,Math.abs(foe.x-x0));touched=touched||s.x+28>foe.x&&s.x<foe.x+44&&s.y+40>480-60}
 assert(far>200&&touched,'木頭人跑來跑去');assert.deepEqual([s.deaths,s.won,s.shots.length,s.hp[0]],[0,false,0,24]);
 // 連挨 3、4、5 下就暴氣：把玩家推開再逃跑，累了才停；打倒後自動過關。
 const rows=[];let row=0,ran=0;
 for(let i=0;i<90/H&&!s.won;i++){const calm=foe.wait<=0&&!foe.act,x=foe.x,b=Core.foeBox(s,L,0);Core.tick(s,L,{dx:Math.sign(b.x+b.w/2-s.x-14),dy:0,act:Math.abs(b.x+b.w/2-s.x-14)<60});for(const e of s.events)if(e[0]==='enemy'&&calm)row++;if(s.events.includes('burst')){rows.push(row);row=0}if(foe.wait>0)ran+=Math.abs(foe.x-x);assert(!s.events.includes('rage')&&!s.events.includes('ult'));s.events=[]}
 assert.deepEqual([s.won,s.deaths],[true,0]);assert.deepEqual(rows.slice(0,3),[3,4,5]);assert(ran>200,'暴氣後會逃跑');
 L=get('P11');
 for(const twice of [false,true]){ // 看光波距離起跳
  s=Core.create(L);let hurt=0;
  for(let i=0;i<40/H&&!s.won;i++){
   const near=s.shots.some(o=>(s.x+14-o.x)*o.dir>0&&(s.x+14-o.x)*o.dir<165),jump=s.onGround?near:twice&&s.airJump&&s.vy>-40;
   Core.tick(s,L,{dx:0,dy:0,jump,hold:true,act:true});hurt+=s.events.filter(e=>e==='hurt').length;s.events=[];assert(!s.lost&&s.dead<=0)}
  assert.equal(s.won,twice,'躲光波要二段跳');assert(twice?hurt===0:hurt>=3);if(!twice)assert.equal(s.hp[0],5,'被碰到不算躲過');
 }
 // 衝刺練習與第 6 關：每個坑都比直接衝刺的距離短，而且上面有低矮吊刺，不能用跳的。
 for(const code of ['P6','P6b','6'])for(const [f,floor] of get(code).floors.entries())for(const g of floor.gaps){
  assert(g.w>=80&&g.w<=115,code+' 坑洞寬度');
  assert(get(code).hangs.some(h=>h.f===f&&h.x<=g.x-40&&h.x+h.w>=g.x+g.w+40&&h.y+h.h===floor.y-60),code+' 坑洞上方有吊刺');
 }
 for(const code of ['P6','P6b','P8','P11b'])assert.equal(get(code).enemies.length,0,code+' 沒有敵人');
 // 站在低吊刺下面走路沒事；剛踩出坑洞邊緣才按衝刺也過得去。
 L=get('P6');s=Core.create(L);const gap=L.floors[0].gaps[0];s.x=gap.x-40;
 for(let i=0,late=0;i<200;i++){if(!s.onGround)late++;Core.tick(s,L,{dx:1,dy:0,dash:late===3})}
 assert.equal(s.deaths,0,'衝刺寬容時間');assert(s.x>gap.x+gap.w);
}

// 每種武器、盾牌、裂牆、魔王與技能的規則。
function rules(){
 const base={theme:'dusk',medals:[1,1],floors:[{y:330,x:[0,960],cp:40,dir:1},{y:180,x:[0,960],cp:40,dir:1}],flag:900};
 const make=(raw,index=14)=>{const L=Core.build({...base,...raw},index);return [L,Core.create(L)]};
 const run=(s,L,seconds,first={})=>{for(let i=0;i<seconds/H;i++)Core.tick(s,L,i?{dx:0,dy:0}:{dx:0,dy:0,...first})};
 // 第 3 關：沒有劍時按 X 沒作用；拾取後一刀打倒小怪；R 已無作用。
 let [L,s]=make({pickups:[['sword',200,0]],enemies:[['slime',90,122,0,0]]},2);
 run(s,L,.3,{act:true});assert.equal(s.weapon,null);assert.equal(s.hp[0],1);
 s.x=186;run(s,L,.1,{act:true});assert.deepEqual([s.weapon,s.taken[0]],['sword',true]);
 s.x=48;s.facing=1;run(s,L,.3,{act:true});assert.equal(s.hp[0],0,'長劍一刀打倒小怪');
 // 弓箭不追蹤：站在地上射不到蝙蝠，跳起來才行；射程有限。
 const wait=(raw,seconds,each=()=>({}))=>{const [L,s]=make(raw);for(let i=0;i<seconds/H;i++)Core.tick(s,L,{dx:0,dy:0,...each(i,s,L)});return s};
 for(const jump of [false,true]){
  s=wait({enemies:[['bat',160,194,0,0]]},3,(i,s)=>{s.weapon='bow';return {act:true,jump:jump&&i%90===0,hold:true}});
  assert.equal(s.hp[0],jump?0:1,'弓箭不追蹤');
 }
 for(const [x,hp] of [[230,0],[330,1]])assert.equal(wait({enemies:[['slime',x,x+32,0,0]]},1.5,(i,s)=>{s.weapon='bow';return {act:true}}).hp[0],hp,'弓箭射程');
 // 血量兩格以上的敵人會出招：站著不動會受傷，離太遠則不出招。
 LEVELS.forEach((raw,n)=>Core.build(raw,n).enemies.forEach(e=>assert.equal(Boolean(e.moves),e.hp>1,e.type)));
 for(const [type,w,near] of [['golem',44,160],['knight',40,115]]){
  assert(wait({enemies:[[type,near,near+w,0,0]]},2).deaths>0,type+' 會攻擊');
  assert.equal(wait({enemies:[[type,500,500+w,0,0]]},4).foes[0].next,0,type+' 太遠不出招');
 }
 // 第 5、10、15 關後面各接一個 BOSS 關，打倒才學到技能；BOSS 至少三種招式，而且都打得到人。
 const all=LEVELS.map((raw,n)=>Core.build(raw,n));
 assert.deepEqual(all.filter(l=>l.boss>=0).map(l=>[l.no,l.arena,l.enemies[l.boss].type,l.grants,l.dash,l.double]),[[4,true,'dummy',null,false,false],[5,true,'magma','dash',false,false],[10,true,'star','double',true,false],[11,true,'orb',null,true,true],[15,true,'dragon',null,true,true]]);
 assert.deepEqual(all.map(l=>l.code).join(),'1,2,3,P4,4,5,B5,P6,P6b,6,7,P8,8,9,10,B10,P11,P11b,11,12,13,14,15,B15');
 practice(all);
 assert(all.every(l=>l.arena||!l.grants),'一般關卡不給技能');
 // 被石頭擋住時停在原地，但仍有走路動作；放開按鍵就停止。
 [L,s]=make({rocks:[[120,0]]});for(let i=0;i<90;i++)Core.tick(s,L,{dx:1,dy:0});
 assert.deepEqual([s.x,s.vx,s.walk],[92,0,1]);run(s,L,.05);assert.equal(s.walk,0);
 // 鐵球兵：站在紅色範圍外完全不會受傷，而且弓箭射得到；踏進範圍就會受傷。
 for(const [gap,safe] of [[140,true],[210,true],[100,false]]){
  [L,s]=make({enemies:[['flail',68+gap,112+gap,0,0]]});let hurt=0;
  for(let i=0;i<6/H;i++){Core.tick(s,L,{dx:0,dy:0});hurt+=s.events.filter(e=>e==='hurt').length;s.events=[]}
  assert.equal(hurt===0,safe,'鐵球範圍 '+gap);if(!safe)continue;
  s.weapon='bow';for(let i=0;i<4/H&&s.hp[0]>0;i++)Core.tick(s,L,{dx:0,dy:0,act:true});assert.deepEqual([s.hp[0],s.deaths],[0,0],'弓箭射得到鐵球兵 '+gap);
 }
 // 玩家被打到、退回起點時，敵人的招式和場上的攻擊不中斷。
 [L,s]=make({enemies:[['flail',160,204,0,0],['golem',300,344,0,0]]});s.x=140;let before=-1,died=0;
 for(let i=0;i<4/H;i++){const t=s.foes[0].t,act=s.foes[0].act;Core.tick(s,L,{dx:0,dy:0});if(s.deaths){died++;if(act==='spin'&&s.foes[0].act==='spin')assert(s.foes[0].t>t||t>3.8,'招式持續進行');if(before<0)before=t}}
 assert(died>0&&before>0&&s.deaths>0);
 [L,s]=make({enemies:[['slime',900,932,0,0]]});s.x=300;s.shots=[{type:'ball',x:300,y:330,f:0,dir:1,far:0}];for(let i=0;i<.7/H;i++)Core.tick(s,L,{dx:0,dy:0});assert(s.deaths===1&&s.x===40&&s.shots.length===1,'復活後火球還在飛');
 // 退回的位置很安全：在每層起點站著不動不會受傷。
 for(const l of all.filter(l=>!l.arena))l.floors.forEach((f,i)=>{const s=Core.create(l);Object.assign(s,{floor:i,x:f.cp,y:f.y-40});for(let k=0;k<12/H;k++)Core.tick(s,l,{dx:0,dy:0});assert.equal(s.deaths,0,`${l.code} 第 ${i+1} 層起點安全`)});
 // 往下掉的陷阱不只在最上層。
 for(const code of ['4','8','12'])assert(new Set(all.find(l=>l.code===code).drops.map(d=>d.f)).size>=2,code+' 掉落物');
 assert.equal(new Set(all.find(l=>l.code==='4').drops.map(d=>d.f)).size,3);
 // 盾牌擋下長劍和弓箭，戰斧先破盾再造成傷害。
 [L,s]=make({enemies:[['knight',90,130,0,0]]});s.x=150;s.facing=-1;s.foes[0].wait=99;
 for(const w of ['sword','bow']){s.weapon=w;run(s,L,.8,{act:true});assert.deepEqual([s.shield[0],s.hp[0]],[true,2],w)}
 s.weapon='axe';run(s,L,.8,{act:true});assert.deepEqual([s.shield[0],s.hp[0]],[false,2]);
 run(s,L,.8,{act:true});assert.equal(s.hp[0],0,'戰斧傷害 2');
 // 盾牌只擋正面：從背後用任何武器都能傷害，盾牌不會破。
 for(const [w,hp] of [['sword',1],['bow',1],['axe',0]]){
  [L,s]=make({enemies:[['knight',90,130,0,0]]});s.x=w==='bow'?20:44;Object.assign(s.foes[0],{act:'thrust',t:.9,dir:1});s.weapon=w;run(s,L,.29,{act:true});
  assert.deepEqual([s.shield[0],s.hp[0]],[true,hp],'背後 '+w);
 }
 // 箭先上揚再下墜，落地後停住並消失；跳起來射也不會飛太遠。
 for(const up of [0,90]){
  [L,s]=make({});s.weapon='bow';s.y-=up;const y0=s.y+18;Core.tick(s,L,{dx:0,dy:0,act:true});let low=0,high=0,far=0;
  for(let i=0;i<200;i++){Core.tick(s,L,{dx:0,dy:0});for(const a of s.arrows){low=Math.max(low,a.y);high=Math.max(high,y0-a.y);far=Math.max(far,a.x-s.x-14)}}
  assert(low===328&&far>180&&far<330,`箭的軌跡 ${low} ${far}`);if(!up)assert(high>2);assert.equal(s.arrows.length,0);
 }
 // 裂牆只有戰斧能破，而且擋得住衝刺。
 [L,s]=make({cracks:[[90,0]]});run(s,L,.6,{act:true});assert.equal(s.broken[0],false);
 run(s,L,.4,{dash:true});assert(s.x<=62);s.weapon='axe';run(s,L,.8,{act:true});assert.equal(s.broken[0],true);
 // 切換武器會循環；失敗後武器與戰果都保留。
 [L,s]=make({spikes:[[90,60,0]],enemies:[['slime',400,432,0,0]]});s.hp[0]=0;
 for(const w of ['bow','axe','sword']){run(s,L,.05,{swap:true});assert.equal(s.weapon,w)}
 for(let i=0;!s.deaths&&i<200;i++)Core.tick(s,L,{dx:1,dy:0});
 run(s,L,.7);assert.equal(s.deaths,1);assert.equal(s.hp[0],0);assert.equal(s.owned.length,3);
 // 衝刺中仍會受傷。
 [L,s]=make({spikes:[[100,40,0]]});run(s,L,.2,{dash:true});assert.equal(s.deaths,1,'衝刺不無敵');
 // BOSS 關沒有旗子：打倒後寶物從天而降，碰到才過關；巨龍沒有寶物，倒下後自動過關。
 for(const l of all.filter(l=>l.arena&&!l.practice)){
  s=Core.create(l);assert.equal(l.flag,null);s.hp[l.boss]=1;s.weapon='sword';s.foes[0].wait=9;const b=Core.foeBox(s,l,l.boss);s.x=b.x-34;
  for(let i=0;i<30&&s.hp[l.boss];i++)Core.tick(s,l,{dx:0,dy:0,act:i===0});
  assert.equal(s.hp[l.boss],0);assert.equal(s.won,false);assert.equal(s.deaths,0);
  for(let i=0;i<400;i++)Core.tick(s,l,{dx:0,dy:0});
  assert.equal(s.won,!l.grants,'沒碰到寶物不算過關');
  if(l.grants){const p=Core.prizeBox(s,l);assert(p.x>0&&p.x+p.w<960&&p.y+p.h<=480);for(let i=0;i<200;i++)Core.tick(s,l,{dx:Math.sign(p.x+22-s.x-14),dy:0});assert.equal(s.won,true,'碰到寶物過關')}
  // 每一招都打得到站著不動的人；飛天俯衝和空中轟炸至少有一種。
  const boss=l.enemies[l.boss];assert(boss.moves.length>=4&&boss.moves.includes('dive'));
  boss.moves.forEach((act,n)=>{const s=Core.create(l);s.foes[0].next=n;s.foes[0].wait=0;s.x=s.foes[0].x-60;const used=[];
   for(let i=0;i<5/H&&s.life===5&&used.length<2;i++){Core.tick(s,l,{dx:0,dy:0});if(s.foes[0].act&&!used.includes(s.foes[0].act))used.push(s.foes[0].act)}
   assert.equal(used[0],act);assert.equal(s.life,4,l.name+' '+act+' 打得到人')});
  // 俯衝：落點鎖定後離開就不會被壓到；在空中打不到 BOSS。
  s=Core.create(l);Object.assign(s.foes[0],{act:'dive',t:0});s.x=300;let top=0;
  while(s.foes[0].t<Core.MOVES.dive.land-H){const f=s.foes[0];Core.tick(s,l,{dx:f.t>1.45?-1:0,dy:0,act:true});top=Math.max(top,f.lift);if(f.lift>0)assert.equal(s.hp[0],boss.hp)}
  assert(top>450&&s.life===5,'飛出畫面、來得及躲');
  // 不會站著挨打：貼著一直揮劍，最多連中 3 下就跳開；而且玩家在角落時不吐息。
  s=Core.create(l);let row=0,most=0,hops=0;
  for(let i=0;i<80/H&&s.hp[0]>0;i++){const f=s.foes[0],b=Core.foeBox(s,l,0),act=f.act;s.safe=1;s.life=5;s.weapon='sword';
   Core.tick(s,l,{dx:Math.sign(b.x+b.w/2-s.x-14),dy:0,act:true});
   for(const e of s.events){if(e[0]==='enemy')most=Math.max(most,++row);if(e==='evade')hops++}if(s.events.includes('rage')||s.events.includes('ult')||s.events.includes('evade'))row=0;s.events=[];
   if(!act&&f.act==='breath')assert((s.x+14>f.x+boss.w/2?960-f.x-boss.w:f.x)>=230,'角落不吐息');
   assert(f.x>=100&&f.x+boss.w<=860)}
  assert(most<=3&&hops>=2,`BOSS 會跳開 ${most} ${hops}`);
  // 大絕招：血量降到 60% 與 20% 各用一次，持續約 10 秒，期間打不到 BOSS；站著不動會受傷，照安全區走或跳過光波就完全不會受傷。
  for(const [n,at] of [.6,.2].entries())for(const dodge of [false,true])for(const x of [60,300,480,700,880]){
   s=Core.create(l);s.foes[0].ult=n;s.hp[0]=Math.floor(boss.hp*at)+1;s.foes[0].wait=9;s.foes[0].x=x<480?x+40:x-20-boss.w;s.x=x;s.facing=x<480?1:-1;s.weapon='sword';
   for(let i=0;i<40&&s.foes[0].act!=='ult';i++)Core.tick(s,l,{dx:0,dy:0,act:i===0});
   assert.equal(s.foes[0].act,'ult');const hp=s.hp[0];s.life=5;s.safe=0;let time=0,held=false;
   while(s.foes[0].act==='ult'&&!s.lost){
    const z=Core.blaze(s,l),me=s.x+14,goal=z?z.x+z.w/2:me,dx=Math.abs(goal-me)>8?Math.sign(goal-me):0;
    // 光波看距離起跳；火波看抵達安全區中央的時間，高的要早一點跳。
    const plan=n?Core.FURY:Core.ULT,u=s.foes[0].t-Core.MOVES.ult.windup;
    const soon=boss.type==='dragon'?plan.dragon.some((v,k)=>v>u&&v-u<(plan.tall.includes(k)?.6:.32)):s.shots.some(o=>(me-o.x)*o.dir>0&&(me-o.x)*o.dir<o.speed*.24);
    const jump=s.onGround?soon:s.airJump&&s.vy>-20&&s.shots.some(o=>o.tall&&(me-o.x)*o.dir>0);held=jump||held&&!s.onGround;
    Core.tick(s,l,dodge?{dx,dy:0,jump,hold:held,act:true}:{dx:0,dy:0});if(!dodge)s.life=Math.max(s.life,1);if(z&&z.on||s.shots.length)time+=H;
   }
   assert.equal(s.hp[0],hp);if(dodge)assert.equal(s.life,5,`${l.name} 大絕招躲得掉 ${x}`);else assert(s.life<=4,`${l.name} 站著會受傷 ${x}`);
   if(dodge&&!s.lost){assert.equal(s.foes[0].ult,n+1);assert(Core.MOVES.ult.stop-Core.MOVES.ult.windup===10)}
  }
  // 高火波：跳一次過不去，二段跳過得去。
  if(boss.type==='dragon')for(const twice of [false,true]){
   let clear=false;
   for(let gap=60;gap<=300;gap+=10){const s=Core.create(l);s.foes[0].wait=99;s.x=400;s.foes[0].x=800;s.shots=[{type:'wave',look:'dragon',tall:true,x:414-gap,y:480,f:0,dir:1,far:0,speed:Core.ULT.rush}];
    for(let i=0;i<150;i++)Core.tick(s,l,{dx:0,dy:0,jump:i===0||twice&&i===42,hold:true});clear=clear||s.life===5}
   assert.equal(clear,twice,'高火波要二段跳 '+twice);
  }
  // 碰到 BOSS 身體會扣一格並彈開。
  s=Core.create(l);s.foes[0].wait=99;s.x=s.foes[0].x-10;Core.tick(s,l,{dx:0,dy:0});assert(s.life===4&&s.knock>0,'碰到 BOSS 會扣血');
  // 玩家有 5 格血：被打到扣一格、彈開、短暫無敵，不退回起點，BOSS 的血也不恢復；扣完才輸。
  s=Core.create(l);s.hp[l.boss]=9;s.foes[0].wait=99;assert.equal(s.life,5);
  for(let n=4;n>=0;n--){
   const b=Core.foeBox(s,l,l.boss);s.safe=0;s.knock=0;s.x=b.x-30;s.y=440;const x=s.x;s.shots=[{type:'ball',x:x+14,y:480,f:0,dir:1,far:0}];Core.tick(s,l,{dx:0,dy:0});s.shots=[];
   assert.equal(s.life,n);assert.equal(s.lost,n===0);if(n){assert(s.safe>1);for(let i=0;i<30;i++)Core.tick(s,l,{dx:1,dy:0});assert(s.x<x&&s.x>100,'往後彈開');assert.equal(s.life,n,'短暫無敵')}
  }
  for(let i=0;i<200;i++)Core.tick(s,l,{dx:1,dy:0,act:true});assert.deepEqual([s.lost,s.life,s.won,s.hp[l.boss]],[true,0,false,9]);assert(s.foes[0].dance&&s.foes[0].t>1&&s.foes[0].lift===0,'BOSS 跳舞');
  // 血量低於 30% 才狂暴，而且同樣時間內出招更多。
  const full=l.enemies[l.boss].hp,count=hp=>{const s=Core.create(l);s.hp[l.boss]=hp;let n=0;for(let i=0;i<20/H;i++){s.safe=0;s.dead=0;s.life=9;s.knock=0;s.x=l.start.x+100;Core.tick(s,l,{dx:0,dy:0});n+=s.events.filter(e=>e==='warn').length;s.events=[]}return n};
  const edge=Math.ceil(full*.3)-1;s=Core.create(l);s.hp[l.boss]=edge+1;assert.equal(Core.raging(s,l,l.boss),false);s.hp[l.boss]=edge;assert.equal(Core.raging(s,l,l.boss),true);
  assert(count(edge)>count(full)*1.25,'狂暴出招更快');assert(count(full)>=4,'站遠一點 BOSS 也會攻擊');
 }
 // 爬梯：身體過半時按左右會順勢爬上樓；還不到一半則離開梯子；往下爬時不會被拉回去。
 for(const dx of [-1,1])for(const [above,floor] of [[18,1],[30,0]]){
  [L,s]=make({ladders:[[400,0,1]]});s.x=406;Core.tick(s,L,{dx:0,dy:-1});assert.equal(s.ladder,0);s.y=180-40+above;
  Core.tick(s,L,{dx,dy:0,turn:true});run(s,L,.4);assert.deepEqual([s.floor,s.onGround,s.ladder,s.y],[floor,true,-1,floor?140:290],`爬梯 ${dx} ${above}`);
 }
 [L,s]=make({ladders:[[400,0,1]]});s.x=406;s.y=140;s.floor=1;for(let i=0;i<60;i++)Core.tick(s,L,{dx:1,dy:1,turn:i===10});assert(s.y>150,'往下爬');
 // 二段跳不能從下層跳上樓、也不能碰到上層的終點。
 [L,s]=make({});s.x=890;
 for(let i=0;i<240;i++){Core.tick(s,L,{dx:0,dy:0,jump:i===0||i===40,hold:true});assert.equal(s.floor,0)}
 assert.equal(s.won,false);
}

if(process.send)process.on('message',({n,without})=>process.send({n,without,...play(n,without)},()=>process.exit()));
else{
 const can=abilities();
 rules();
 assert.equal(LEVELS.length,24);
 const Zhuyin=require('../rush/climb/zhuyin.js');
 LEVELS.forEach(l=>Zhuyin.split(l.name+l.tip));Object.values(Core.WEAPONS).forEach(w=>Zhuyin.split(w.name));
 const lines=require('fs').readFileSync(require('path').join(__dirname,'../rush/climb/game.js'),'utf8').match(/(HINTS|PRAISE|ULTIMATE) = .*|text: .*|text\("[^"]+"/g);assert(lines.length>5);lines.forEach(v=>Zhuyin.split(v));
 assert.deepEqual([...Zhuyin.missing],[],'關卡文字都要有注音');
 assert.equal(new Set(LEVELS.filter(l=>!l.arena&&!l.practice).map(l=>l.theme)).size,15,'一般關卡背景都不同');
 LEVELS.forEach((raw,n)=>{
  const L=Core.build(raw,n),name=L.code;n=L.no-1;
  if(!L.practice)assert.equal(L.enemies.length>0,n>=2,'第 3 關起才有小怪');
  // 打怪空間：巡邏範圍與走過來那側的 90 像素內，沒有缺口、機關、障礙或起點。
  for(const e of L.enemies){
   const f=L.floors[e.f],room=e.type==='flail'?190:90,[a,b]=f.dir>0?[e.x1-room,e.x2]:[e.x1,e.x2+room]; // 鐵球兵要多留射箭的空間
   const span=(name,x,w=0)=>assert(x+w<=a||x>=b,`第 ${name} 關 ${e.type} 離${name}太近：${Math.round(x)}`);
   span('起點',f.cp,28);f.gaps.forEach(g=>span('缺口',g.x,g.w));
   for(const name of ['rocks','spikes','blocks','cracks'])L[name].filter(o=>o.f===e.f).forEach(o=>span(name,o.x,o.w));
   for(const name of ['jets','drops'])L[name].filter(o=>o.f===e.f).forEach(o=>span(name,o.x-9,18));
   L.boulders.filter(o=>o.f===e.f).forEach(o=>span('滾石',Math.min(o.from,o.to),Math.abs(o.from-o.to)));
   L.enemies.filter(o=>o!==e&&o.f===e.f).forEach(o=>span('其他敵人',o.x1,o.x2-o.x1));
  }
  if(L.arena||L.practice)return;
  // 沒有移動平台或踏板輔助的最寬缺口
  const bare=Math.max(0,...L.floors.map((f,i)=>Math.max(0,...f.gaps.filter(g=>![...L.movers,...L.crumbles].some(o=>o.f===i&&(o.x===undefined?o.x1:o.x)<g.x+g.w&&(o.x===undefined?o.x1:o.x)>=g.x)).map(g=>g.w))));
  if(n>=7&&n<=9)assert(bare>can.jump+15&&bare<can.dash-15,'第 '+(n+1)+' 關需要跳加衝刺：'+bare);
  if(n===5||n===6)assert(bare<=115&&L.hangs.length,'第 '+(n+1)+' 關只需要衝刺：'+bare);
  if(n>=10)assert(L.blocks.some(b=>b.h>can.high+10&&b.h<can.higher-10),'第 '+(n+1)+' 關需要二段跳');
  if(n>=10)assert(bare<can.both-15);
 });
 // 關卡代號：5 是第 5 關，B5 是第 5 關後面的 BOSS 關，P6 是第 6 關前面的練習關。
 const tag=n=>LEVELS[n].code,find=v=>LEVELS.findIndex((_,n)=>tag(n)===v);
 const jobs=LEVELS.map((_,n)=>({n}))
  .concat(...[['jump',['P6','P6b','6']],['gear',['P4','7','8','9','10','15','B5','B10','B15']],['axe',['12','15']],['dash',['P6','P6b','6','7','P8','8','9','10']],['double',['P11','P11b','11','12','13','14','15']]]
   .map(([without,list])=>list.map(v=>({n:find(v),without}))));
 // 只測幾關：node qa/climb.cjs 12 B15（加 -v 列出每次結果）
 const only=process.argv.slice(2).filter(v=>v!=='-v').map(find);
 if(only.length)jobs.splice(0,jobs.length,...jobs.filter(j=>only.includes(j.n)));
 const total=jobs.length,done=[];
 const next=()=>{
  if(!jobs.length)return;
  const child=fork(__filename);
  child.on('message',r=>done.push(r));child.on('exit',next);child.send(jobs.shift());
 };
 for(let i=0;i<Math.max(4,require('os').cpus().length-2);i++)next();
 process.on('exit',code=>{
  if(code)return;
  if(process.argv.includes('-v')){console.log(can);done.sort((a,b)=>a.n-b.n).forEach(r=>console.log(tag(r.n),JSON.stringify(r)))}
  assert.equal(done.length,total);
  for(const r of done){
   if(!r.without)assert(r.won&&r.medal==='gold','第 '+tag(r.n)+' 關應能拿金牌：'+JSON.stringify(r));
   else if(r.without==='jump')assert(r.won,'第 '+tag(r.n)+' 關不用跳就能過：'+JSON.stringify(r));
   else assert(!r.won,'第 '+tag(r.n)+' 關沒有 '+r.without+' 不應過關');
  }
  console.log(only.length?'Climb: selected levels passed.':'Climb: 15 levels, 3 boss stages and 6 practice stages cleared with gold; weapons, dash and double jump are required where intended.');
 });
}
