'use strict';
const chitin=[
 '..#...........#..',
 '...#..#####..#...',
 '....##rxxxr##....',
 '..#.#rrxoxrr#.#..',
 '...##boowoob##...',
 '....#bbowobb#....',
 '.###bwwobowob###.',
 '#...#wooboob#...#',
 '...##oobxboo##...',
 '..#.#obxoxbo#.#..',
 '.#..#bbxxxbb#..#.',
 '.....#bxxxb#.....',
 '......#####......'];
// Weapons dropped by supply crates. The pistol is the starting gun; a picked-up weapon lasts until the stage ends.
const arms=[
 {name:'標準手槍',tip:'穩定單發',col:'#40f4ff',icon:'•',rate:.2,dmg:10,speed:371,count:1,spread:0,jitter:0,life:1.4},
 {name:'散彈槍',tip:'近距離扇形六發',col:'#ffde49',icon:'Ⅴ',rate:.5,dmg:9,speed:330,count:6,spread:.12,jitter:.03,life:.5},
 {name:'衝鋒機槍',tip:'極高射速',col:'#7dff9a',icon:'»',rate:.066,dmg:7,speed:430,count:1,spread:0,jitter:.09,life:1.2},
 {name:'穿甲雷射',tip:'貫穿整排敵人',col:'#ff69d2',icon:'◆',rate:.36,dmg:28,speed:640,count:1,spread:0,jitter:0,life:1,pierce:true},
 {name:'火焰噴射器',tip:'短距離持續燒灼',col:'#ff8a2a',icon:'▲',rate:.036,dmg:2.8,speed:200,count:1,spread:0,jitter:.26,life:.42,pierce:true,flame:true},
 {name:'榴彈發射器',tip:'命中爆炸範圍傷害',col:'#c58bff',icon:'●',rate:.62,dmg:14,speed:265,count:1,spread:0,jitter:0,life:1.05,splash:42,splashDmg:34}];
// Only offered when health runs low; it is not a weapon and does not replace the gun.
const medkit={name:'急救包',tip:'恢復 30 體力',col:'#acff43',icon:'+'};
function crawler(t,time){
 const big=t.kind===3, heavy=t.kind===2,fast=t.kind===1;
 if(fast)for(let i=1;i<4;i++)disk(t.x-Math.cos(t.a)*i*5,t.y-Math.sin(t.a)*i*5,5-i,'#ffde49'+['55','33','18'][i-1]);
 if(!t.fallen)disk(t.x,t.y+t.size*3,8*t.size,'#15072073',5*t.size);
 p.save();p.translate(Math.round(t.x),Math.round(t.y));p.rotate(t.a+Math.PI/2);
 p.scale(t.size,t.size);
 for(let i=0;i<3;i++)for(let j of [-1,1]){
  const v=Math.sin(time*(fast?34:heavy?12:22)+i*2)*1.7;
  seg(4*j,i*4-4,9*j,i*4-6+v,'#10051b',1.9);
  seg(9*j,i*4-6+v,10*j,i*4-2+v,'#dd7928',.9);
 }
 for(let side of [-1,1]){
  seg(side*3,-5,side*9,-11,'#150720',1.7);
  seg(side*3,-5,side*9,-11,'#ffa539',.8);
 }
 if(big){
  glow(0,0,17,'#ff325565');
  for(let j of [-1,1]){
   poly([[j*3,0],[j*12,-6],[j*6,6]],t.armor);
   if(t.phase>=1)poly([[j*3,-3],[j*7,-9],[j*3,-12],[j*4,-8]],gold);
   if(t.phase>=2)poly([[j*3,1],[j*10,8],[j*4,6]],t.armor);
   if(t.phase>=3)poly([[j*7,-1],[j*14,1],[j*8,4]],'#ffbf39');
  }
 }
 if(heavy)for(let j of [-1,1])poly([[j*2,-3],[j*9,-1],[j*8,5],[j*2,6]],'#21406a');
 sprite(chitin,0,0,{'#':'#0b0711',r:red,x:'#401627',b:big?'#432656':heavy?'#38608d':'#8e351b',o:big?t.armor:heavy?'#79abd1':fast?gold:'#e4791e',w:t.blink>0?white:big?'#ffefc4':'#ffd35b'});
 if(heavy)for(let j of [-1,1])rect(j*4-1,-1,2,4,'#b9e2ff');
 if(t.blink>0)disk(0,0,5,'#ffffffb3');p.restore();
 if(!big&&t.hp<t.max&&t.max>12){
  const w=Math.round(10*t.size);
  bar(t.x-w,t.y-9*t.size-5,w*2,2,t.hp/t.max,heavy?'#79abd1':'#ffb347');
 }
}
function swarm(level,diff){
 const g=core(level,diff),r=g.rank,h=g.chapter,boss=g.boss;
 const player={x:240,y:158},bugs=[],bullets=[],drops=[],hazards=[],waves=[],blasts=[];
 g.energy=0;
 const dashLast=.19;
 let aim=0,gun=0,inv=0,dash=0,dx=1,dy=0,kills=0,chain=0,link=0,drop=6,dropIndex=0;
 let spawn=.38,spawnNo=0,weapon=0,bossFire=2.5,flashMuzzle=0;
 const waveTime=boss?60:59+level;
 let finalWave=false,bossActive=false,walk=0,reinforcements=0,rushAt=14;
 const queenHP=620+90*h+diff*30;
 const queen={x:240,y:65,a:Math.PI/2,hp:queenHP,max:queenHP,kind:3,size:2.65+h*.2,radius:23,speed:11+4*h,blink:0,
  phase:h,armor:['#ff764b','#9bff26','#50cafa','#ef46ad'][h]};
 let enraged=false;
 // Boss ground slam: a red glow warns before the wide shockwave lands.
 const slamRadius=96+8*h,slamWarn=1.45-diff*.08;
 let slamWait=4.5,slam=null;
 // 天殘腳: crouch, jump, hang, then dive. The quake hits everything inside the ellipse drawn on the floor.
 const stompRadius=95,flat=.7,sole=10,windup=.13,apex=.38,dive=.45,stompLand=.55,killCharge=2-.5*r,crateCharge=4;
 let stomp=null,freeze=0;
 const quakes=[],fallen=[],rubble=[],dust=[],ghosts=[];
 // Broken floor colours per room: slab top, lit edge, slab side, inner wall, bottom of the crack.
 const floor=[['#96452a','#ffb676','#4d1d14','#6b2a1a','#120406'],['#47798a','#b9ecf5','#1b3743','#2a5260','#03090f'],
  ['#62bfa8','#e2fff5','#1f625a','#2d8072','#031416'],['#cb823b','#ffe0a0','#6a3414','#8a4a1f','#1a0804']][h];
 const shade=document.createElement('canvas');shade.width=shade.height=64;
 const shadeCtx=shade.getContext('2d');
 // Distance from the landing point, measured along the floor.
 const reach=b=>Math.hypot(b.x-player.x,(b.y-player.y-sole)/flat);
 const weapons=new Set([0]);
 g.read=()=>({player,drops,bugs,hazards,queen,weapon,weapons,spawnNo,kills,finalWave,bossActive,slam,slamRadius,stomp,stompRadius});
 // kind 0 normal, 1 fast and fragile, 2 slow and tough.
 const types=[{hp:14+h*2,size:1,radius:8,speed:1,touch:8},{hp:6+h,size:.78,radius:6,speed:1.55,touch:5},
  {hp:38+6*h,size:1.55,radius:12,speed:.5,touch:11}];
 function enemy(){
  const edge=(spawnNo++*3+level)%4,s=rand(0,1);
  const kind=s<.15+.12*r?2:s<.4+.12*r?1:0,t=types[kind];
  const z={x:[-13,rand(30,450),493,rand(30,450)][edge],y:[rand(91,230),17,rand(91,230),264][edge],
   kind,hp:t.hp,max:t.hp,size:t.size,radius:t.radius,touch:t.touch,
   speed:(26+r*18+diff*5)*t.speed*rand(.88,1.12),a:0,blink:0};
  // Keep an escape route even when the player is hugging the lower edge.
  if(dist(z,player)<80){
   if(edge%2)z.x=player.x+(player.x<240?98:-98);
   else z.y=player.y<161?230:91;
  }
  bugs.push(z);
 }
 function advanceWave(dt){
  if(finalWave)return;
  if(g.time>=waveTime-1e-8){
   g.time=Math.max(waveTime,g.time);
   finalWave=true;
   if(boss){
    bossActive=true;
    queen.x=player.x<240?362:118;
    queen.y=103;
    bugs.unshift(queen);
    shout('蟲王現身！',red,240,71,17,1.4);
    tone(96,32,.65,'sawtooth',.062);
   }else{
    for(let i=0;i<4+h+diff;i++)enemy();
    shout('最後一波',gold,240,71,16);
    tone(440,880,.21);
   }
   return;
  }
  // Gradually speed up, with small groups arriving together later in the run.
  spawn-=dt;
  if(g.time>=rushAt&&rushAt<waveTime-6){
   rushAt+=14;
   for(let i=0;i<3+h+diff&&bugs.length<40;i++)enemy();
   shout('蟲群突襲！',gold,240,60,13,.85);
  }
  if(spawn<=0){
   const progress=g.time/waveTime;
   if(bugs.length<40){
    enemy();
    if(spawnNo%11===0&&progress>.22)enemy();
   }
   spawn=.95-r*(boss?.1:.2)-diff*.115-progress*.14;
  }
 }
 function damage(n){
  if(inv>0)return;inv=1.05;g.hp=Math.max(0,g.hp-n);chain=0;hit(player.x,player.y,red,.77);shout('−'+n,red,player.x,player.y-17,12,.58);
 }
 function crate(){
  // Cycle through the five weapons, never dropping the one already in hand.
  let kind=1+(dropIndex++*2+level)%5;
  if(kind===weapon)kind=kind%5+1;
  if(g.hp<40&&dropIndex%2===0)kind=6;
  const x=clamp(player.x+rand(-122,122),56,424),y=clamp(player.y+rand(-66,66),109,217);
  drops.push({x,y,alt:y-53,kind,t:16});
 }
 function hurt(b,n){
  if(b.hp<=0)return;
  b.hp-=n;b.blink=.07;
  if(b.hp<=0){
   sparks(b.x,b.y,b.kind===3?'#ff67d4':gold,b.kind===3?72:12);chain=link>0?chain+1:1;link=1.65;
   kills++;g.charge(killCharge);g.score+=b.kind===3?5500:[120,100,200][b.kind]+Math.min(20,chain)*18;
   tone(153,51,.09,'sawtooth',.03);
  }
 }
 function explode(x,y,w){
  blasts.push({x,y,r:w.splash,t:0,col:w.col});sparks(x,y,w.col,22,120);shake=Math.max(shake,3);
  tone(120,30,.25,'sawtooth',.05);
  for(const b of bugs)if(dist(b,{x,y})<w.splash+b.radius)hurt(b,b===queen?w.splashDmg*.6:w.splashDmg);
 }
 function shoot(){
  const w=arms[weapon];
  gun=w.rate;flashMuzzle=.05;
  const volley={hitQueen:false};
  for(let i=0;i<w.count;i++){
   const a=aim+(i-(w.count-1)/2)*w.spread+rand(-w.jitter,w.jitter);
   const ux=Math.cos(a),uy=Math.sin(a),sp=w.speed*(w.flame?rand(.8,1.15):1);
   bullets.push({x:player.x+ux*18,y:player.y+uy*18,vx:ux*sp,vy:uy*sp,sp,w,life:w.life,age:0,volley,seen:new Set(),newShot:true});
  }
  if(w.flame){if(Math.random()<.3)tone(90,60,.06,'sawtooth',.02)}
  else tone([780,300,900,530,0,200][weapon],114,.09,'triangle',.055);
 }
 // The whole fracture is decided on landing, so it never flickers while drawn.
 function shatter(){
  const cracks=[],slabs=[],rim=[];
  function crack(a,x,y,from,len,w,main){
   const n=Math.max(3,Math.round(len/9)),pts=[];
   for(let i=0;i<=n;i++){
    pts.push({x,y:y*flat,at:from+len*i/n,w:w*(1-i/n)**.7*rand(.7,1.2)});
    if(main&&i>1&&i<n-1&&Math.random()<.42)
     crack(a+(Math.random()<.5?-1:1)*rand(.55,1.05),x,y,from+len*i/n,(len*(1-i/n))*rand(.5,.85),w*(1-i/n)*.75,false);
    const turn=a+(i%2?1:-1)*rand(.1,.65);
    x+=Math.cos(turn)*len/n;y+=Math.sin(turn)*len/n;
   }
   cracks.push(pts);
  }
  for(let i=0;i<9;i++){
   const a=(i+rand(-.3,.3))*tau/9;
   crack(a,Math.cos(a)*15,Math.sin(a)*15,15,stompRadius*rand(.55,.88),rand(5.5,8.5),true);
  }
  for(let i=0;i<13;i++){const a=i*tau/13,d=rand(17,25);rim.push([Math.cos(a)*d,Math.sin(a)*d*flat])}
  for(let i=0;i<10;i++){
   const a=(i+rand(-.25,.25))*tau/10,wide=rand(.2,.3),d=rand(19,24),e=d+rand(10,19);
   const at=(v,k)=>[Math.cos(v)*k,Math.sin(v)*k*flat];
   slabs.push({inner:[at(a-wide,d),at(a+wide,d*rand(.9,1.1))],outer:[at(a+wide*rand(.5,.9),e),at(a-wide*rand(.5,.9),e*rand(.85,1))],lift:rand(5,11)});
  }
  slabs.sort((a,b)=>a.inner[0][1]-b.inner[0][1]);
  quakes.push({x:player.x,y:player.y+sole,t:0,cracks,slabs,rim});
 }
 function quake(){
  stomp.landed=true;freeze=.07;shatter();
  const x=player.x,y=player.y+sole,outer=stompRadius*1.6;
  for(let i=hazards.length-1;i>=0;i--)if(reach(hazards[i])<outer)hazards.splice(i,1);
  inv=Math.max(inv,.6);
  for(const b of bugs){
   const d=reach(b)||1,ux=(b.x-x)/d,uy=(b.y-y)/d;
   if(d<stompRadius+b.radius){
    hurt(b,b.kind===3?queenHP*.24:999);
    if(b.hp>0)continue;
    // Bugs under the foot are flattened, the others are thrown outward and land on their backs.
    const flatten=d<42||b.kind===3,v=rand(95,170);b.gone=true;
    fallen.push({...b,hp:b.max,blink:0,fallen:true,flatten,z:0,t:0,vx:ux*v,vy:uy*v,vz:rand(130,210),spin:rand(9,16)*(ux<0?-1:1),
     goo:Array.from({length:6},()=>[rand(-11,11),rand(-5,6),rand(2,5)])});
   }else if(d<outer&&b.kind!==3){
    // Bugs just outside the circle are thrown back by the tremor.
    const push=34*(1-(d-stompRadius)/(outer-stompRadius));
    b.x+=ux*push;b.y+=uy*push;b.blink=.12;
   }
  }
  // Kills from the quake must not refill the meter.
  g.energy=0;
  shake=Math.max(shake,8);
  for(let i=0;i<34;i++){
   const a=rand(0,tau),v=rand(35,150);
   rubble.push({x:x+Math.cos(a)*24,y:y+Math.sin(a)*17,z:2,vx:Math.cos(a)*v,vy:Math.sin(a)*v*flat,vz:rand(90,270),s:rand(1.5,4.5),col:floor[i%3===2?2:0],t:rand(1.1,2)});
  }
  for(let i=0;i<20;i++){
   const a=(i+rand(-.4,.4))*tau/20,v=rand(90,190);
   puff(x+Math.cos(a)*32,y+Math.sin(a)*22,Math.cos(a)*v,Math.sin(a)*v*flat,rand(3,7),rand(.5,.95));
  }
  tone(70,22,.7,'sawtooth',.1);tone(190,36,.35,'square',.07,.02);tone(900,90,.16,'square',.03,.03);
  shout('天殘腳！',gold,240,78,20,1);
 }
 function puff(x,y,vx,vy,r,life){dust.push({x,y,vx,vy,r,t:life,max:life})}
 function settle(dt){
  for(const q of quakes)q.t+=dt;
  while(quakes[0]?.t>3)quakes.shift();
  for(const list of [rubble,fallen])for(const b of list){
   if(b.flatten)continue;
   b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.vz-=560*dt;
   if(b.spin)b.a+=b.spin*dt;
   if(b.z<0){b.z=0;b.vz=b.vz<-60?b.vz*-.32:0;b.vx*=.4;b.vy*=.4;b.spin=0}
  }
  for(const b of fallen)b.t+=dt;
  while(fallen[0]?.t>1.7)fallen.shift();
  for(const list of [rubble,dust,ghosts])for(let i=list.length-1;i>=0;i--)if((list[i].t-=dt)<=0)list.splice(i,1);
  for(const d of dust){d.x+=d.vx*dt;d.y+=d.vy*dt;d.vx*=.93;d.vy*=.93;d.r+=dt*11}
 }
 g.press=(k,input)=>{
  if(k==='KeyE'&&!stomp&&g.use()){
   stomp={t:0,landed:false};inv=Math.max(inv,stompLand+.15);dash=flash=0;
   tone(220,880,.32,'triangle',.06);
  }
  if(k==='ShiftLeft'&&g.dashTime<=0&&!stomp){
   [dx,dy]=movement(input.keys,input.stick);
   if(!dx&&!dy){
    // Standing still, slip sideways past the target, toward the roomier side.
    dx=-Math.sin(aim);dy=Math.cos(aim);
    if(dx*(240-player.x)+dy*(161-player.y)<0){dx=-dx;dy=-dy}
   }
   dash=dashLast;g.dashTime=1.7;inv=Math.max(inv,.34);tone(115,830,.21,'triangle',.065);
   for(let i=0;i<5;i++)puff(player.x,player.y+15,-dx*rand(20,80),-dy*rand(20,60)+rand(-14,14),rand(2,4),.3);
  }
 };
 function lift(){
  if(!stomp||stomp.landed||stomp.t<windup)return 0;
  const t=stomp.t;
  return 54*(t<apex?1-(1-(t-windup)/(apex-windup))**2:t<dive?1:1-((t-dive)/(stompLand-dive))**2);
 }
 g.step=(dt,input)=>{
  // A blink of stillness sells the impact; game time stops with it.
  if(freeze>0){freeze-=dt;return}
  settle(dt);
  let [mx,my]=movement(input.keys,input.stick);g.time+=dt;g.dashTime-=dt;
  dash-=dt;inv-=dt;drop-=dt;gun-=dt;flashMuzzle-=dt;link-=dt;
  const airborne=stomp&&!stomp.landed;
  if(stomp){
   stomp.t+=dt;
   if(!stomp.landed&&stomp.t>=stompLand)quake();
   else if(stomp.t>stompLand+.6)stomp=null;
  }
  if(airborne)mx=my=0;
  // The slip starts at full speed and brakes into a normal walk.
  const slip=Math.max(110,820*dash/dashLast);
  if(dash>0&&(!ghosts.length||dist(ghosts[ghosts.length-1],player)>17))ghosts.push({x:player.x,y:player.y,t:.34});
  player.x=clamp(player.x+dt*(dash>0?dx*slip:mx*99),38,442);
  player.y=clamp(player.y+dt*(dash>0?dy*slip:my*99),91,231);
  walk=mx||my||dash>0?walk+dt:0;
  advanceWave(dt);
  if(drop<=0){crate();drop+=11.5}
  for(let i=drops.length-1;i>=0;i--){
   const d=drops[i];
   if(d.alt>0)d.alt=Math.max(0,d.alt-dt*(d.y-53)/3);
   else d.t-=dt;
   if(!d.alt&&!airborne&&dist(d,player)<24){
    const w=d.kind===6?medkit:arms[d.kind];
    if(d.kind===6)g.hp=Math.min(g.maxHP,g.hp+30);
    else{weapon=d.kind;weapons.add(weapon);gun=Math.min(gun,.1)}
    g.charge(crateCharge);sparks(d.x,d.y,w.col);shout(w.name+'　'+w.tip,w.col,240,85);
    tone(440,1540,.28);d.t=0;
   }
   if(d.t<=0)drops.splice(i,1);
  }
  let target=input.aim;
  if(input.auto||(!input.fire&&input.keys.has('Space'))){
   let nearest=Infinity;
   for(const b of bugs)if(dist(b,player)<nearest){nearest=dist(b,player);target=b}
  }
  aim=Math.atan2(target.y-player.y,target.x-player.x);
  if((input.fire||input.auto||input.keys.has('Space'))&&gun<=0&&!airborne)shoot();
  for(let i=bullets.length-1;i>=0;i--){
   const a=bullets[i],w=a.w;
   // Sweep from the grip to the muzzle on the first frame, so close targets count.
   const back=a.newShot?14/a.sp:0;
   const x0=a.x-a.vx*back,y0=a.y-a.vy*back;
   a.x+=a.vx*dt;a.y+=a.vy*dt;a.newShot=false;a.life-=dt;a.age+=dt;
   let burst=false;
   for(let b of bugs){
    if(b.hp<=0||a.seen.has(b))continue;
    const u=clamp(((b.x-x0)*a.vx+(b.y-y0)*a.vy)/(a.sp*a.sp),0,dt+back);
    const ix=x0+a.vx*u,iy=y0+a.vy*u;
    if(Math.hypot(b.x-ix,b.y-iy)<b.radius+(w.pierce?5:3)+(w.flame?a.age*14:0)){
     // The queen's armor absorbs most of the extra pellets from a single volley.
     if(b===queen){
      hurt(b,a.volley.hitQueen?w.dmg*.5:w.dmg*(w.pierce&&!w.flame?.8:1));
      a.volley.hitQueen=true;
     }else hurt(b,w.dmg);
     a.seen.add(b);if(!w.flame)sparks(ix,iy,w.col,5,58);
     if(w.splash){a.x=ix;a.y=iy;burst=true}
     if(!w.pierce)break;
    }
   }
   if(w.splash&&(burst||a.life<=0))explode(a.x,a.y,w);
   if((!w.pierce&&a.seen.size)||a.life<=0||a.x<0||a.x>480||a.y<14||a.y>260)bullets.splice(i,1);
  }
  // Let the last stomp play out before the stage ends.
  const settling=!!stomp?.landed;
  if(bossActive&&queen.hp<=0)return settling?undefined:g.result(true,'擊破 '+kills+' 隻　蟲王殲滅');
  if(bossActive&&!enraged&&queen.hp<=queenHP*.5){
   enraged=true;bossFire=.32;shout('蟲王狂暴',red,240,73,16);sparks(queen.x,queen.y,queen.armor,36);
   queen.speed*=1.6;
  }
  if(bossActive){
   if(!slam&&(slamWait-=dt)<=0){
    slam={t:slamWarn,max:slamWarn};
    shout('蟲王蓄力！快離開紅圈',red,240,62,13,1.1);tone(60,200,slamWarn,'sawtooth',.05);
   }else if(slam&&(slam.t-=dt)<=0){
    // The shockwave reaches the whole red circle at once; rolling through it still avoids the hit.
    if(dist(player,queen)<slamRadius+6)damage(12+diff*4+h*2);
    waves.push({x:queen.x,y:queen.y,t:0,r:slamRadius,col:red});
    sparks(queen.x,queen.y,red,50,230);shake=Math.max(shake,8);flash=Math.max(flash,.12);
    tone(55,20,.6,'sawtooth',.09);
    slam=null;slamWait=(enraged?4.4:6.4)-h*.35;
   }
  }
  if(bossActive&&!slam&&(bossFire-=dt)<=0){
   const rage=queen.hp<queenHP*.48,count=6+h*2+(rage?3:0);
   bossFire=2.9-h*.3-(rage?.43:0);
   for(let j=0;j<count;j++){
    let a=queen.a+j*tau/count;
    hazards.push({x:queen.x,y:queen.y,vx:Math.cos(a)*(51+9*h),vy:Math.sin(a)*(51+9*h)});
   }
   if(reinforcements<4+h){
    enemy();if(h>=2)enemy();
    reinforcements++;
   }
   if(h===3&&rage)hazards.push({x:player.x,y:player.y,mine:1.32});
   tone(238,42,.39,'sawtooth');
  }
  for(let i=hazards.length-1;i>=0;i--){
   const a=hazards[i];
   if(a.mine!==undefined){
    a.mine-=dt;if(a.mine<=0){if(dist(player,a)<33)damage(22);sparks(a.x,a.y,red,35);hazards.splice(i,1)}
   }else{
    a.x+=a.vx*dt;a.y+=a.vy*dt;
    if(dist(a,player)<10){damage(10+diff*2);hazards.splice(i,1)}
    else if(a.x<0||a.x>480||a.y<22||a.y>250)hazards.splice(i,1);
   }
  }
  for(let i=bugs.length-1;i>=0;i--){
   const b=bugs[i];if(b.hp<=0){bugs.splice(i,1);continue}
   b.blink-=dt;b.a=Math.atan2(player.y-b.y,player.x-b.x);
   const gap=dist(b,player);
   if(b.kind===3){
    if(!slam){
     const step=gap>102?1:gap<61?-.68:0,strafe=.75*Math.sin(g.time*1.66);
     b.x=clamp(b.x+dt*b.speed*(Math.cos(b.a)*step-Math.sin(b.a)*strafe),36,444);
     b.y=clamp(b.y+dt*b.speed*(Math.sin(b.a)*step+Math.cos(b.a)*strafe),102,204);
    }
   }else{
    b.x+=Math.cos(b.a)*dt*b.speed;b.y+=Math.sin(b.a)*dt*b.speed;
   }
   for(let j=0;j<i;j++){
    const a=bugs[j],d=dist(a,b);
    if(d>0&&d<a.radius+b.radius){
     const push=(a.radius+b.radius-d)*.4/d;
     b.x+=(b.x-a.x)*push;b.y+=(b.y-a.y)*push;
    }
   }
   if(gap<b.radius+7){damage((b.kind===3?14:b.touch)+diff*2);if(b.kind!==3){b.x-=Math.cos(b.a)*26;b.y-=Math.sin(b.a)*26}}
  }
  for(let w of waves)w.t+=dt;
  while(waves[0]?.t>1)waves.shift();
  for(let w of blasts)w.t+=dt;
  while(blasts[0]?.t>.3)blasts.shift();
  const done=finalWave&&!boss&&bugs.length===0&&!settling;
  if(g.hp<=0||done)return g.result(done&&g.hp>0,'擊破 '+kills+' 隻');
 };
 function drawCrack(pts,far){
  const seen=pts.filter(v=>v.at<=far);if(seen.length<2)return;
  const next=pts[seen.length],tip=seen[seen.length-1];
  if(next){const k=(far-tip.at)/(next.at-tip.at);seen.push({x:tip.x+(next.x-tip.x)*k,y:tip.y+(next.y-tip.y)*k,w:0})}
  const shape=(size,down)=>{
   const one=[],two=[];
   seen.forEach((v,i)=>{
    const a=seen[Math.max(0,i-1)],b=seen[Math.min(seen.length-1,i+1)],d=dist(a,b)||1,w=v.w*size*.5;
    const nx=-(b.y-a.y)/d*w,ny=(b.x-a.x)/d*w;
    one.push([v.x+nx,v.y+ny+down]);two.unshift([v.x-nx,v.y-ny+down]);
   });
   return one.concat(two);
  };
  // Near edge catches the light, the far wall shows inside, and the bottom stays dark.
  poly(shape(1.15,1.2),floor[1]);poly(shape(1.1,-.5),floor[2]);poly(shape(.95,0),floor[3]);poly(shape(.8,.6),floor[4]);
 }
 function drawQuake(q){
  const open=1-(1-Math.min(1,q.t/.2))**3,far=15+stompRadius*(.3+.75*open);
  p.save();p.translate(q.x,q.y);p.globalAlpha=clamp((3-q.t)/.7,0,1);
  disk(0,0,34,'#0a040855',24);
  for(const c of q.cracks)drawCrack(c,far);
  const pit=(size,down)=>q.rim.map(([x,y])=>[x*size,y*size+down]);
  poly(pit(1.08,1.5),floor[1]);poly(pit(1.03,0),floor[2]);poly(pit(.9,1.5),floor[3]);poly(pit(.7,3),floor[4]);
  const pop=q.t<.1?.5+q.t*7:1.2-.2*Math.min(1,(q.t-.1)/.12);
  for(const s of q.slabs){
   const up=s.inner.map(([x,y])=>[x,y-s.lift*pop]);
   poly([...s.inner,...s.outer].map(([x,y])=>[x*1.05+1,y*1.05+2]),'#0a040899');
   poly([s.inner[0],s.inner[1],up[1],up[0]],floor[2]);
   poly([up[0],up[1],...s.outer],floor[0]);
   seg(...s.outer[0],...s.outer[1],floor[4],1);seg(...up[1],...s.outer[0],floor[2],1);
   seg(...up[0],...up[1],floor[1],1.5);
  }
  p.restore();
  if(q.t<.4){
   // The shockwave hugs the floor.
   const k=1-(1-q.t/.4)**2,r=24+(stompRadius*1.15-24)*k;
   p.save();p.globalAlpha=1-q.t/.4;
   ring(q.x,q.y+2,r,floor[4],7*(1-k)+3,r*flat);ring(q.x,q.y,r,'#fff0c0',5*(1-k)+1.5,r*flat);ring(q.x,q.y,r*.8,gold,2,r*.8*flat);
   p.restore();
  }
 }
 function drawFallen(b){
  const fade=clamp((1.7-b.t)/.5,0,1);
  p.save();p.globalAlpha=fade;
  if(b.flatten){
   p.translate(b.x,b.y+4);
   for(const [x,y,r] of b.goo)disk(x*b.size,y*b.size,r*b.size,'#5d7a1c',r*b.size*.6);
   for(const [x,y,r] of b.goo)disk(x*b.size-1,y*b.size-1,r*b.size*.6,'#b9d64a',r*b.size*.3);
   p.scale(1.35,.5);
  }else{
   disk(b.x,b.y+4,8*b.size,'#15072073',4*b.size);
   p.translate(b.x,b.y-b.z);if(!b.spin)p.scale(1,-.8);
  }
  crawler({...b,x:0,y:0},b.spin?g.time*2:0);p.restore();
 }
 // A one-colour copy of the hero for afterimages, taken before the room is painted over it.
 function trace(col){
  p.save();p.setTransform(1,0,0,1,0,0);p.clearRect(0,0,64,64);drawGunner(32,34,aim,walk,false);p.restore();
  shadeCtx.globalCompositeOperation='copy';shadeCtx.drawImage(field,0,0,64,64,0,0,64,64);
  shadeCtx.globalCompositeOperation='source-in';shadeCtx.fillStyle=col;shadeCtx.fillRect(0,0,64,64);
 }
 function ghost(x,y,alpha){
  p.globalAlpha=alpha;p.drawImage(shade,Math.round(x-32),Math.round(y-34));p.globalAlpha=1;
 }
 function drawHero(){
  const {x,y}=player,up=lift(),t=stomp?.t,diving=stomp&&!stomp.landed&&t>=dive,since=stomp?.landed?t-stompLand:9;
  disk(x,y+14,13*(1-up/90),'#07071e79',4*(1-up/90));
  if(inv>0&&!stomp){disk(x,y,18,'#43f5ff42');ring(x,y,18,cyan,2)}
  for(const e of ghosts)ghost(e.x,e.y,e.t/.34*.75);
  if(diving){
   for(let j=1;j<4;j++)ghost(x,y-up-j*13,.62-j*.14);
   for(let j=-3;j<=3;j++)seg(x+j*6,y-up-34-Math.abs(j)*5,x+j*6,y-up-4-Math.abs(j)*3,j%2?'#fff4b0':gold,j%2?1:2);
  }
  // Squash and stretch around the feet.
  let sx=1,sy=1;
  if(stomp&&!stomp.landed){
   if(t<windup){const k=Math.sin(t/windup*Math.PI/2);sx=1+.2*k;sy=1-.3*k}
   else if(t<apex){sx=.88;sy=1.14}
   else if(diving){sx=.86;sy=1.16}
  }else if(since<.3){const k=1-since/.3;sx=1+.2*k;sy=1-.24*k}
  p.save();p.translate(x,y+17-up);
  if(dash>0)p.transform(1,0,-dx*.45,1,0,0);
  p.scale(sx,sy);drawGunner(0,-17,aim,walk,flashMuzzle>0);
  if(stomp&&!stomp.landed&&t>=apex){
   // The stomping leg: knee up while hanging, then driven straight down.
   const k=clamp((t-apex)/(dive-apex),0,1),j=Math.cos(aim)<0?-1:1;
   p.lineCap='round';
   limb([2*j,-10],[(9-5*k)*j,-9+7*k],[(7-5*k)*j,-1+7*k],7,'#191738','#3c3a5e');
   p.translate((8-5*k)*j,4+7*k);
   sprite(['..#####....','.#rrwwr#...','.#rrrrrr##.','#rrrrrwwrr#','#wwwwwwwww#','#o#o#o#o#o#','.#########.'],0,0,{'#':'#140e24',r:'#ef3d41',w:white,o:gold},1.7,j<0);
  }
  p.restore();
  if(since<.05)for(let i=0;i<10;i++){
   const a=i*tau/10+.2,r=i%2?46:34;
   seg(x+Math.cos(a)*22,y+sole+Math.sin(a)*15,x+Math.cos(a)*r,y+sole+Math.sin(a)*r*flat,i%2?white:gold,3);
  }
 }
 // Debris behind the hero is painted first so the landing pose stays readable.
 function drawDebris(front){
  const line=player.y+22;
  for(const d of dust){
   if(d.y>line!==front)continue;
   p.globalAlpha=d.t/d.max*.5;disk(d.x,d.y-3,d.r,'#8f7f78',d.r*.75);disk(d.x-1,d.y-5,d.r*.7,'#d9c9b8',d.r*.5);
  }
  for(const b of rubble){
   if(b.y>line!==front)continue;
   p.globalAlpha=Math.min(1,b.t/.4);
   disk(b.x,b.y+1,b.s*.8,'#0a040877',b.s*.4);
   rect(b.x-b.s/2-1,b.y-b.z-b.s/2-1,b.s+2,b.s+2,floor[4]);rect(b.x-b.s/2,b.y-b.z-b.s/2,b.s,b.s,b.col);rect(b.x-b.s/2,b.y-b.z-b.s/2,b.s,1,floor[1]);
  }
  p.globalAlpha=1;
 }
 g.draw=()=>{
  if(dash>0)trace('#43e8ff');else if(stomp&&!stomp.landed&&stomp.t>=dive)trace('#ffc94a');
  // A slightly larger copy behind the room keeps black edges out of a strong shake.
  if(shake>.2){p.save();p.translate(-17,-10);p.scale(1.07,1.07);drawRoom(h);p.restore()}
  drawRoom(h);
  quakes.forEach(drawQuake);
  for(let w of waves){
   const k=Math.min(1,w.t/.35);
   if(w.t<.5)disk(w.x,w.y+4,w.r*k,'rgba(255,40,70,'+((1-w.t/.5)*.25).toFixed(2)+')',w.r*k*.62);
  }
  if(stomp&&!stomp.landed){
   // Show the landing area while the boy is in the air.
   const k=clamp(stomp.t/stompLand,0,1),cy=player.y+sole;
   disk(player.x,cy,stompRadius,'rgba(255,210,90,'+(.07+.13*k).toFixed(2)+')',stompRadius*flat);
   ring(player.x,cy,stompRadius,gold,1+k*2,stompRadius*flat);
   ring(player.x,cy,stompRadius*(1-k),'#fff4b0',1.5,stompRadius*(1-k)*flat);
  }
  if(slam){
   const k=1-slam.t/slam.max,pulse=.5+.5*Math.sin(g.time*(14+k*20));
   disk(queen.x,queen.y,slamRadius,'rgba(255,30,60,'+(.08+.16*k+.06*pulse).toFixed(2)+')');
   ring(queen.x,queen.y,slamRadius,red,2+pulse*2);
   ring(queen.x,queen.y,slamRadius*k,'#ff9aa8',2);
  }
  for(const b of fallen)if(b.flatten)drawFallen(b);
  for(let d of drops){
   const w=d.kind===6?medkit:arms[d.kind],col=w.col,y=d.y-d.alt;
   ring(d.x,d.y,14,black,3,6);ring(d.x,d.y,14,col,1,6);glow(d.x,y,25,col+'88');
   if(d.alt>0){seg(d.x,y,d.x,d.y,col);poly([[d.x-17,y-16],[d.x-10,y-24],[d.x+10,y-24],[d.x+17,y-16]],col);for(let j of [-1,1])seg(d.x+j*16,y-16,d.x,y,white)}
   rect(d.x-10,y-10,21,21,black);rect(d.x-9,y-9,19,19,col);rect(d.x-7,y-7,15,15,black);
   text(w.icon,d.x,y,11,col);
   if(!d.alt)text(w.name+(d.t<5?' '+Math.ceil(d.t)+'s':''),d.x,y-17,8,col);
  }
  for(let a of bullets){
   const w=a.w;
   if(w.flame){
    const s=3+a.age*22,k=a.age/w.life;
    disk(a.x,a.y,s,k<.4?'#fff2a8cc':k<.7?'#ff8a2aaa':'#c0301b66');continue;
   }
   if(w.splash){disk(a.x,a.y,4,black);disk(a.x,a.y,3,w.col);disk(a.x-1,a.y-1,1,white);continue}
   const len=w===arms[3]?.05:.04,th=w.pierce?3:2;
   seg(a.x,a.y,a.x-a.vx*len,a.y-a.vy*len,black,th+2);
   seg(a.x,a.y,a.x-a.vx*len*.85,a.y-a.vy*len*.85,w.col,th);
   disk(a.x,a.y,w.pierce?2.5:1.8,white);
  }
  for(let b of blasts){const k=b.t/.3;disk(b.x,b.y,b.r*(.4+.6*k),'rgba(255,200,255,'+(.5*(1-k)).toFixed(2)+')');ring(b.x,b.y,b.r*(.4+.6*k),b.col,3)}
  for(let b of bugs){
   if(b.gone)continue;
   if(b===queen&&slam){
    const k=1-slam.t/slam.max;
    glow(b.x,b.y,34+26*k,'#ff1e3c'+['66','99','cc'][Math.min(2,Math.floor(k*3))]);
   }
   crawler(b,g.time);
   if(b===queen&&slam)text('!',b.x,b.y-36,16,Math.floor(g.time*10)%2?red:white);
  }
  for(let z of hazards)if(z.mine!==undefined){disk(z.x,z.y,33,'#ff285044');ring(z.x,z.y,z.mine*25,red,2)}
  else{disk(z.x,z.y,4,red);disk(z.x,z.y,2,'#ffd789')}
  drawDebris(false);drawHero();
  for(const b of fallen)if(!b.flatten)drawFallen(b);
  drawDebris(true);
  for(let w of waves){
   const k=Math.min(1,w.t/.35);if(w.t>.6)continue;
   ring(w.x,w.y+4,w.r*k,black,8,w.r*k*.62);ring(w.x,w.y+4,w.r*k,w.col,5,w.r*k*.62);ring(w.x,w.y+4,w.r*k*.86,white,2,w.r*k*.53);
  }
  const seconds=Math.max(0,Math.ceil(waveTime-g.time));
  const countdown=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  const objective=bossActive?'BOSS  蟲王  '+Math.max(0,Math.ceil(queen.hp/queenHP*100))+'%':
   finalWave?'清場　剩餘 '+bugs.length+' 隻':(boss?'距蟲王 ':'距最後一波 ')+countdown+'　擊破 '+kills;
  status(g,objective,green);
  bar(130,20,220,3,bossActive?queen.hp/queenHP:g.time/waveTime,bossActive?red:cyan);
  if(link>0&&chain>1)text(chain+' HIT',466,39,12,gold,'right');
  const w=arms[weapon];
  text(w.icon+' '+w.name,12,41,10,w.col,'left');text(w.tip+(weapon?'　本關有效':''),12,53,8,'#cfc9ef','left');
  ability(g,'天殘腳','閃身步');
 };
 return g;
}
