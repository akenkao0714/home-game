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
function crawler(t,time){
 const big=t.kind===3, heavy=t.kind===2,fast=t.kind===1;
 disk(t.x,t.y+t.size*3,8*t.size,'#15072073',5*t.size);
 p.save();p.translate(Math.round(t.x),Math.round(t.y));p.rotate(t.a+Math.PI/2);
 p.scale(t.size,t.size);
 for(let i=0;i<3;i++)for(let j of [-1,1]){
  const v=Math.sin(time*22+i*2)*1.7;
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
 sprite(chitin,0,0,{'#':'#0b0711',r:red,x:'#401627',b:big?'#432656':heavy?'#38608d':'#8e351b',o:big?t.armor:heavy?'#79abd1':fast?gold:'#e4791e',w:t.blink>0?white:big?'#ffefc4':'#ffd35b'});
 if(t.blink>0)disk(0,0,5,'#ffffffb3');p.restore();
}
function swarm(level,diff){
 const g=core(level,diff),r=g.rank,h=g.chapter,boss=g.boss;
 const player={x:240,y:158},bugs=[],bullets=[],drops=[],hazards=[],waves=[];
 let aim=0,gun=0,inv=0,dash=0,dx=1,dy=0,kills=0,chain=0,link=0,drop=6,dropIndex=0;
 let spawn=.38,spawnNo=0,buff=[0,0,0],bossFire=2.5,flashMuzzle=0;
 const waveTime=boss?60:59+level;
 let finalWave=false,bossActive=false,walk=0,reinforcements=0,rushAt=14;
 const queenHP=875+275*h+diff*96;
 const jetSpeed=371;
 const queen={x:240,y:65,a:Math.PI/2,hp:queenHP,kind:3,size:2.65+h*.2,radius:23,speed:11+4*h,blink:0,
  phase:h,armor:['#ff764b','#9bff26','#50cafa','#ef46ad'][h]};
 let enraged=false;
 const items=[['三向散射',gold,'Ⅲ'],['超頻速射',cyan,'»'],['穿甲重砲','#ff69d2','◆'],['體力恢復',green,'+']];
 g.read=()=>({player,drops,bugs,queen,buff,spawnNo,kills,finalWave,bossActive});
 function enemy(){
  const edge=(spawnNo++*3+level)%4,s=rand(0,1);
  const kind=s<.10+.14*r?2:s<.37+.19*r?1:0;
  const z={x:[-13,rand(30,450),493,rand(30,450)][edge],y:[rand(91,230),17,rand(91,230),264][edge],
   kind,hp:[14+h*2,9+h,32+4*h][kind],size:[1,.84,1.42][kind],radius:[8,7,11][kind],
   speed:(26+r*18+diff*5)*[1,1.42,.75][kind]*rand(.86,1.14),a:0,blink:0};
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
   spawn=.95-r*.26-diff*.115-progress*.14;
  }
 }
 function damage(n){
  if(inv>0)return;inv=1.05;g.hp=Math.max(0,g.hp-n);chain=0;hit(player.x,player.y,red,.77);shout('−'+n,red,player.x,player.y-17,12,.58);
 }
 function crate(){
  let kind=dropIndex++%3;
  if(g.hp<60&&dropIndex%2===0)kind=3;
  const x=clamp(player.x+rand(-122,122),56,424),y=clamp(player.y+rand(-66,66),109,217);
  drops.push({x,y,alt:y-53,kind,t:16});
 }
 function hurt(b,n){
  if(b.hp<=0)return;
  b.hp-=n;b.blink=.07;
  if(b.hp<=0){
   sparks(b.x,b.y,b.kind===3?'#ff67d4':gold,b.kind===3?72:12);chain=link>0?chain+1:1;link=1.65;
   kills++;g.charge(5);g.score+=b.kind===3?5500:120+Math.min(20,chain)*18;
   tone(153,51,.09,'sawtooth',.03);
  }
 }
 function shoot(){
  gun=buff[1]>0?.061:.125;flashMuzzle=.05;
  const count=buff[0]>0?3:1,pierce=buff[2]>0;
  const volley={hitQueen:false};
  for(let i=0;i<count;i++){
   const a=aim+(i-(count-1)/2)*.19;
   const ux=Math.cos(a),uy=Math.sin(a);
   bullets.push({x:player.x+ux*18,y:player.y+uy*18,vx:ux*jetSpeed,vy:uy*jetSpeed,pierce,volley,seen:new Set(),newShot:true});
  }
  tone(pierce?530:780,114,.09,'triangle',.055);
 }
 g.press=(k,input)=>{
  if(k==='KeyE'&&g.use()){
   waves.push({x:player.x,y:player.y,t:0});hazards.length=0;inv=1.35;
   for(const b of bugs)hurt(b,b.kind===3?queenHP*.24:999);
   g.energy=0;shout('電磁殲滅波',green,240,78,18);hit(player.x,player.y,green,1.75);
  }
  if(k==='ShiftLeft'&&g.dashTime<=0){
   [dx,dy]=movement(input.keys,input.stick);
   if(!dx&&!dy){dx=Math.cos(aim);dy=Math.sin(aim)}
   dash=.19;g.dashTime=1.7;inv=Math.max(inv,.34);tone(115,830,.21,'triangle',.065);
  }
 };
 g.step=(dt,input)=>{
  const [mx,my]=movement(input.keys,input.stick);g.time+=dt;g.dashTime-=dt;
  dash-=dt;inv-=dt;drop-=dt;gun-=dt;flashMuzzle-=dt;link-=dt;buff=buff.map(n=>Math.max(0,n-dt));
  player.x=clamp(player.x+dt*(dash>0?dx*413:mx*99),38,442);
  player.y=clamp(player.y+dt*(dash>0?dy*413:my*99),91,231);
  walk=mx||my||dash>0?walk+dt:0;
  if(dash>0)sparks(player.x,player.y,cyan,2,45);
  advanceWave(dt);
  if(drop<=0){crate();drop+=11.5}
  for(let i=drops.length-1;i>=0;i--){
   const d=drops[i];
   if(d.alt>0)d.alt=Math.max(0,d.alt-dt*(d.y-53)/3);
   else d.t-=dt;
   if(!d.alt&&dist(d,player)<24){
    if(d.kind===3)g.hp=Math.min(100,g.hp+34);else buff[d.kind]=26;
    g.charge(11);sparks(d.x,d.y,items[d.kind][1]);shout(items[d.kind][0],items[d.kind][1],240,85);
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
  if((input.fire||input.auto||input.keys.has('Space'))&&gun<=0)shoot();
  for(let i=bullets.length-1;i>=0;i--){
   const a=bullets[i];
   // Sweep from the grip to the muzzle on the first frame, so close targets count.
   const back=a.newShot?14/jetSpeed:0;
   const x0=a.x-a.vx*back,y0=a.y-a.vy*back;
   a.x+=a.vx*dt;a.y+=a.vy*dt;a.newShot=false;
   for(let b of bugs){
    if(b.hp<=0||a.seen.has(b))continue;
    const u=clamp(((b.x-x0)*a.vx+(b.y-y0)*a.vy)/(jetSpeed*jetSpeed),0,dt+back);
    const ix=x0+a.vx*u,iy=y0+a.vy*u;
    if(Math.hypot(b.x-ix,b.y-iy)<b.radius+(a.pierce?5:3)){
     // The queen's armor absorbs most of the extra pellets from a single volley.
     if(b===queen){
      hurt(b,a.volley.hitQueen?2:(a.pierce?15:10));
      a.volley.hitQueen=true;
     }else hurt(b,a.pierce?22:10);
     a.seen.add(b);sparks(ix,iy,cyan,5,58);
     if(!a.pierce)break;
    }
   }
   if((!a.pierce&&a.seen.size)||a.x<0||a.x>480||a.y<14||a.y>260)bullets.splice(i,1);
  }
  if(bossActive&&queen.hp<=0)return g.result(true,'擊破 '+kills+' 隻　蟲王殲滅');
  if(bossActive&&!enraged&&queen.hp<=queenHP*.5){
   enraged=true;bossFire=.32;shout('蟲王狂暴',red,240,73,16);sparks(queen.x,queen.y,queen.armor,36);
   queen.speed*=1.6;
  }
  if(bossActive&&(bossFire-=dt)<=0){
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
    const step=gap>102?1:gap<61?-.68:0,strafe=.75*Math.sin(g.time*1.66);
    b.x=clamp(b.x+dt*b.speed*(Math.cos(b.a)*step-Math.sin(b.a)*strafe),36,444);
    b.y=clamp(b.y+dt*b.speed*(Math.sin(b.a)*step+Math.cos(b.a)*strafe),102,204);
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
   if(gap<b.radius+7){damage([8,7,13,18][b.kind]+diff*2);if(b.kind!==3){b.x-=Math.cos(b.a)*26;b.y-=Math.sin(b.a)*26}}
  }
  for(let w of waves)w.t+=dt;
  if(waves[0]?.t>.7)waves.shift();
  const done=finalWave&&!boss&&bugs.length===0;
  if(g.hp<=0||done)return g.result(done&&g.hp>0,'擊破 '+kills+' 隻');
 };
 g.draw=()=>{
  drawRoom(h);
  for(let d of drops){
   let col=items[d.kind][1],y=d.y-d.alt;
   ring(d.x,d.y,14,black,3,6);ring(d.x,d.y,14,col,1,6);glow(d.x,y,25,col+'88');
   if(d.alt>0){seg(d.x,y,d.x,d.y,col);poly([[d.x-17,y-16],[d.x-10,y-24],[d.x+10,y-24],[d.x+17,y-16]],col);for(let j of [-1,1])seg(d.x+j*16,y-16,d.x,y,white)}
   rect(d.x-10,y-10,21,21,black);rect(d.x-9,y-9,19,19,col);rect(d.x-7,y-7,15,15,black);
   text(items[d.kind][2],d.x,y,11,col);
   if(!d.alt)text(items[d.kind][0]+(d.t<5?' '+Math.ceil(d.t)+'s':''),d.x,y-17,8,col);
  }
  for(let a of bullets){
   seg(a.x,a.y,a.x-a.vx*.042,a.y-a.vy*.042,a.pierce?'#5a28be':'#06439c',a.pierce?6:4);
   seg(a.x,a.y,a.x-a.vx*.036,a.y-a.vy*.036,cyan,a.pierce?4:2);
   disk(a.x,a.y,a.pierce?3:2,white);
   disk(a.x-a.vx*.055,a.y-a.vy*.055,1.3,'#7bdcff');
  }
  for(let b of bugs)crawler(b,g.time);
  for(let z of hazards)if(z.mine!==undefined){disk(z.x,z.y,33,'#ff285044');ring(z.x,z.y,z.mine*25,red,2)}
  else{disk(z.x,z.y,4,red);disk(z.x,z.y,2,'#ffd789')}
  const {x,y}=player;
  disk(x,y+14,13,'#07071e79',4);
  if(inv>0){disk(x,y,18,'#43f5ff42');ring(x,y,18,cyan,2)}
  drawGunner(x,y,aim,walk,flashMuzzle>0);
  for(let w of waves){ring(w.x,w.y,710*w.t,green,6);ring(w.x,w.y,630*w.t,white,2)}
  const seconds=Math.max(0,Math.ceil(waveTime-g.time));
  const countdown=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  const objective=bossActive?'BOSS  蟲王  '+Math.max(0,Math.ceil(queen.hp/queenHP*100))+'%':
   finalWave?'清場　剩餘 '+bugs.length+' 隻':(boss?'距蟲王 ':'距最後一波 ')+countdown+'　擊破 '+kills;
  status(g,objective,green);
  bar(130,20,220,3,bossActive?queen.hp/queenHP:g.time/waveTime,bossActive?red:cyan);
  if(link>0&&chain>1)text(chain+' HIT',466,39,12,gold,'right');
  buff.forEach((t,i)=>{if(t>0)text(items[i][0]+' '+Math.ceil(t)+'s',12,41+i*12,9,items[i][1],'left')});
  ability(g,'電磁殲滅波');
 };
 return g;
}
