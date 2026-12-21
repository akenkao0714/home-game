'use strict';
const trooper=[
 '.....######.....',
 '....#xbbbbw#....',
 '...#xbswwssb#...',
 '..#xbbbbbbbbb#..',
 '..#b########b#..',
 '..#x#cwwwwgc##..',
 '..#x#ggggggg##..',
 '...#x######x#...',
 '.###xbsssbxx###.',
 '#sbx#xxxxxx#bsb#',
 '#bbx#scggcs#bbx#',
 '.#x##bbbbbb##x#.',
 '.#xx#xssssx#xx#.',
 '..###xxxxxx###..',
 '...#xbb##bbx#...',
 '...#bsb##bsb#...',
 '...#xxx##xxx#...',
 '...####..####...'];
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
 p.save();p.translate(Math.round(t.x),Math.round(t.y));p.rotate(t.a+Math.PI/2);
 p.scale(t.size,t.size);
 for(let i=0;i<3;i++)for(let j of [-1,1]){
  const v=Math.sin(time*22+i*2)*1.7;
  seg(4*j,i*4-4,9*j,i*4-6+v,'#10051b',1.9);
  seg(9*j,i*4-6+v,10*j,i*4-2+v,'#dd7928',.9);
 }
 seg(-3,-5,-9,-11,'#dc8943');seg(3,-5,9,-11,'#dc8943');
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
 const player={x:240,y:142},bugs=[],bullets=[],drops=[],hazards=[],waves=[];
 let aim=0,gun=0,inv=0,dash=0,dx=1,dy=0,kills=0,chain=0,link=0,drop=2.6,dropIndex=0;
 let spawn=.38,spawnNo=0,buff=[0,0,0],bossFire=2.5,flashMuzzle=0;
 const quota=19+level*2+diff*5;
 const queenHP=425+168*h+diff*68;
 const queen={x:240,y:65,a:Math.PI/2,hp:queenHP,kind:3,size:2.65+h*.2,radius:23,speed:11+4*h,blink:0,
  phase:h,armor:['#ff764b','#9bff26','#50cafa','#ef46ad'][h]};
 let enraged=false;
 const items=[['三向散射',gold,'Ⅲ'],['超頻速射',cyan,'»'],['穿甲重砲','#ff69d2','◆'],['修復裝甲',green,'+']];
 if(boss)bugs.push(queen);
 function enemy(){
  const edge=(spawnNo++*3+level)%4,s=rand(0,1);
  const kind=s<.10+.14*r?2:s<.37+.19*r?1:0;
  const z={x:[-13,rand(8,472),493,rand(8,472)][edge],y:[rand(37,236),13,rand(37,236),264][edge],
   kind,hp:[14+h*2,9+h,32+4*h][kind],size:[1,.84,1.42][kind],radius:[8,7,11][kind],
   speed:(27+r*21+diff*6)*[1,1.48,.68][kind]*rand(.86,1.14),a:0,blink:0};
  bugs.push(z);
 }
 function damage(n){
  if(inv>0)return;inv=.88;g.hp-=n;chain=0;hit(player.x,player.y,red,.77);shout('−'+n,red,player.x,player.y-17,12,.58);
 }
 function crate(){
  let kind=dropIndex++%3;
  if(g.hp<54&&dropIndex%2===0)kind=3;
  drops.push({x:clamp(player.x+rand(-104,104),48,432),y:clamp(player.y+rand(-67,67),60,219),alt:128,kind,t:10});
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
  let count=buff[0]>0?3:1,pierce=buff[2]>0;
  for(let i=0;i<count;i++){
   const a=aim+(i-(count-1)/2)*.19;
   bullets.push({x:player.x+Math.cos(a)*10,y:player.y+Math.sin(a)*10,vx:Math.cos(a)*371,vy:Math.sin(a)*371,pierce,seen:new Set(),t:1.45});
  }
  tone(pierce?220:450,57,.075,'sawtooth',.047);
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
  dash-=dt;inv-=dt;drop-=dt;spawn-=dt;gun-=dt;flashMuzzle-=dt;link-=dt;buff=buff.map(n=>Math.max(0,n-dt));
  player.x=clamp(player.x+dt*(dash>0?dx*413:mx*99),13,467);
  player.y=clamp(player.y+dt*(dash>0?dy*413:my*99),39,236);
  if(dash>0)sparks(player.x,player.y,cyan,2,45);
  if(spawn<=0){
   if(bugs.length<45)enemy();
   spawn=(boss?1.04:.76)-r*.31-diff*.088-Math.min(.12,g.time*.002);
  }
  if(drop<=0){crate();drop=5.7}
  for(let i=drops.length-1;i>=0;i--){
   const d=drops[i];d.alt=Math.max(0,d.alt-dt*102);d.t-=dt;
   if(!d.alt&&dist(d,player)<24){
    if(d.kind===3)g.hp=Math.min(100,g.hp+34);else buff[d.kind]=11;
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
   const a=bullets[i];a.x+=a.vx*dt;a.y+=a.vy*dt;a.t-=dt;
   for(let b of bugs){
    if(b.hp>0&&!a.seen.has(b)&&dist(b,a)<b.radius+(a.pierce?5:3)){
     hurt(b,a.pierce?26:10);a.seen.add(b);sparks(a.x,a.y,green,3,44);
     if(!a.pierce){a.t=0;break}
    }
   }
   if(a.t<=0||a.x<0||a.x>480||a.y<14||a.y>260)bullets.splice(i,1);
  }
  if(boss&&!enraged&&queen.hp>0&&queen.hp<=queenHP*.5){
   enraged=true;bossFire=.32;shout('蟲王狂暴',red,240,73,16);sparks(queen.x,queen.y,queen.armor,36);
   queen.speed*=1.6;
  }
  if(boss&&(bossFire-=dt)<=0){
   const rage=queen.hp<queenHP*.48,count=6+h*2+(rage?3:0);
   bossFire=2.9-h*.3-(rage?.43:0);
   for(let j=0;j<count;j++){
    let a=queen.a+j*tau/count;
    hazards.push({x:queen.x,y:queen.y,vx:Math.cos(a)*(51+9*h),vy:Math.sin(a)*(51+9*h)});
   }
   if(h>=1)enemy();
   if(h>=2)enemy();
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
    b.y=clamp(b.y+dt*b.speed*(Math.sin(b.a)*step+Math.cos(b.a)*strafe),58,215);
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
   if(gap<b.radius+7){damage([11,10,17,22][b.kind]+diff*2);if(b.kind!==3){b.x-=Math.cos(b.a)*26;b.y-=Math.sin(b.a)*26}}
  }
  for(let w of waves)w.t+=dt;
  if(waves[0]?.t>.7)waves.shift();
  const done=boss?queen.hp<=0:kills>=quota;
  if(g.hp<=0||done)return g.result(done&&g.hp>0,'擊破 '+kills+' 隻'+(boss&&done?'　蟲王殲滅':''));
 };
 g.draw=()=>{
  rect(0,0,480,270,'#0f1327');
  for(let i=0;i<10;i++)for(let j=0;j<6;j++){
   let x=i*48,y=j*44+5;
   rect(x+1,y+1,46,42,(i+j)%2?'#1c2633':'#1b2331');rect(x+2,y+1,44,1,'#364359');
   for(let k of [4,42])rect(x+k,y+4,2,2,'#0c1122');
   if((i+4*j)%7===0)for(let k=0;k<6;k++)rect(x+12,y+12+k*3,23,2,'#0c1421');
  }
  for(let y of [26,244])for(let x=0;x<480;x+=12)poly([[x,y],[x+6,y],[x+3,y+4],[x-3,y+4]],'#977f25');
  for(let x of [1,475])for(let y of [68,188]){glow(x,y,55,'#50fa5344');rect(x,y-17,4,34,green)}
  for(let d of drops){
   let col=items[d.kind][1],y=d.y-d.alt;
   ring(d.x,d.y,14,col,1,6);glow(d.x,y,25,col+'88');
   if(d.alt>0){seg(d.x,y,d.x,d.y,col);poly([[d.x-17,y-16],[d.x-10,y-24],[d.x+10,y-24],[d.x+17,y-16]],col);for(let j of [-1,1])seg(d.x+j*16,y-16,d.x,y,white)}
   rect(d.x-10,y-10,21,21,black);rect(d.x-9,y-9,19,19,col);rect(d.x-7,y-7,15,15,black);
   text(items[d.kind][2],d.x,y,11,col);
   if(!d.alt)text(items[d.kind][0],d.x,y-17,8,col);
  }
  for(let a of bullets){
   seg(a.x,a.y,a.x-a.vx*.036,a.y-a.vy*.036,a.pierce?'#ff54ce':green,a.pierce?5:3);
   seg(a.x,a.y,a.x-a.vx*.028,a.y-a.vy*.028,white,1);
  }
  for(let b of bugs)crawler(b,g.time);
  for(let z of hazards)if(z.mine!==undefined){disk(z.x,z.y,33,'#ff285044');ring(z.x,z.y,z.mine*25,red,2)}
  else{disk(z.x,z.y,4,red);disk(z.x,z.y,2,'#ffd789')}
  const {x,y}=player;
  disk(x,y+10,13,'#07071e94',4);
  if(inv>0)ring(x,y,15,cyan,2);
  sprite(trooper,x,y+Math.round(Math.sin(g.time*14)),{'#':'#070620',x:'#263450',b:'#536b8c',s:'#b1d7df',w:white,c:cyan,g:green},1.4,Math.cos(aim)<0);
  p.save();p.translate(x,y+3);p.rotate(aim);rect(3,-4,17,8,black);rect(5,-3,12,4,'#7e9bb2');rect(6,-1,12,2,green);
  if(flashMuzzle>0)poly([[19,0],[23,-5],[31,0],[22,5]],gold);p.restore();
  for(let w of waves){ring(w.x,w.y,710*w.t,green,6);ring(w.x,w.y,630*w.t,white,2)}
  status(g,boss?'BOSS  蟲王':'擊破  '+kills+' / '+quota,green);
  if(boss)bar(130,20,220,4,queen.hp/queenHP,red);
  if(link>0&&chain>1)text(chain+' HIT',466,39,12,gold,'right');
  buff.forEach((t,i)=>{if(t>0)text(items[i][0]+' '+Math.ceil(t)+'s',12,41+i*12,9,items[i][1],'left')});
  ability(g,'電磁殲滅波');
 };
 return g;
}
