'use strict';
function spinner(x,y,angle,enemy,level,powered){
 const elite=enemy&&level%5===0;
 const col=enemy?(elite?['#ff7e24','#af7aff','#ff3728','#ffb43c'][level/5-1]:'#ff5228'):cyan;
 const main=enemy?'#fa2826':'#2485ff',low=enemy?'#9f122c':'#2039a3';
 disk(x,y+9,24,'#030314aa',7);
 if(powered){glow(x,y,43,col+'99');ring(x,y,31,col,2,20,angle,angle+4.4)}
 p.save();p.translate(x,y);
 poly([[-12,6],[12,6],[2,14],[-2,14]],'#a9b7df');disk(0,4,21,black,10);disk(0,3,19,low,9);
 disk(0,0,24,'#040720',11);disk(0,-1,23,'#808eb3',10);
 p.translate(0,-4);p.scale(1,.57);p.rotate(angle);
 const blades=elite?level/5+3:6;
 for(let i=0;i<blades;i++){
  p.rotate(tau/blades);
  poly([[8,-15],[24,-9],[27,1],[20,14],[12,11],[10,1]],black);
  poly([[8,-12],[23,-7],[25,1],[17,12],[11,9]],'#e1f1ff');
  poly([[6,-10],[23,1],[8,15]],main);
  poly([[8,-5],[22,2],[7,4]],gold);
  if(elite)poly([[11,0],[27+level/4,9],[14,11]],col);
 }
 disk(0,0,14,low);ring(0,0,12,col,3);disk(0,0,8,elite?black:main);
 poly([[0,-8],[3,-2],[8,0],[3,2],[0,8],[-3,2],[-8,0],[-3,-2]],white);
 p.restore();
 for(let k=0;k<3;k++)ring(x,y-1,27+3*k,k===1?white:col,1,13+k*2,angle+k*2,angle+k*2+1.65);
}
function spin(level,diff){
 const g=core(level,diff),b=g.boss,h=g.chapter,r=g.rank;
 const max=108+Math.round(r*60)+(b?16:0),Y=.534,sy=y=>137+y*Y;
 let enemyHP=max,shield=b?2+h:0;
 const a={x:115,y:88,vx:0,vy:0,trail:[],angle:0},e={x:365,y:-88,vx:0,vy:0,trail:[],angle:0};
 let mode='ready',power=0,quality=0,launchT=0,flightTime=0,round=0;
 let surge=0,boost=0,clashX=0,clashY=0,impact=0,rage=0,finish=0,ripples=[];
 const letters='ABCDEFGHIJKLMNOQRSTUVWXYZ',grades=['PERFECT','GOOD','NICE','MISS'],colors=[gold,cyan,green,red];
 const pick=pool=>pool.splice(Math.floor(Math.random()*pool.length),1)[0];
 let sequence=[],results=[],choices=[],age=0,lock=0,pause=0,index=0,damage=0,taken=0,bonus=0;
 const tier=()=>age<=1+1e-9?0:age<=2+1e-9?1:2;
 g.read=()=>({mode,prompt:choices.length?sequence[index]:null,choices:choices.slice(),index,age,enemyHP,
  results:results.map(n=>grades[n]),lock,shield});
 const vmax=345+level*4+diff*40;
 function fly(t,s,angle){t.vx=s*Math.cos(angle);t.vy=s*Math.sin(angle)}
 function launch(){
  if(mode!=='charge')return;
  quality=power;mode='race';
  fly(a,vmax*(.87+.76*quality),-1.21);fly(e,vmax*(1.08+.09*diff),1.98);
  if(quality>.86){g.charge(28);g.score+=600}
  hit(a.x,sy(a.y),cyan,.7);tone(125,1150,.43,'sawtooth',.042);
 }
 g.release=k=>{if(k==='Space')launch()};
 g.press=k=>{
  if(mode==='clash'){
   if(pause||lock||!/^Key[A-OQ-Z]$/.test(k))return;
   if(k==='Key'+sequence[index])judge(tier());
   else{lock=.3;tone(170,60,.16,'sawtooth')}
   return;
  }
  if(k==='Space'&&mode==='ready')mode='charge';
  if(mode!=='race')return;
  if(k==='KeyE'&&!surge&&g.use()){
   surge=1;
   fly(a,vmax*2,Math.atan2(e.y-a.y,e.x-a.x));
  }
  if(k==='ShiftLeft'&&g.dashTime<=0){
   boost=.37;g.dashTime=2.7;
   fly(a,vmax*1.95,Math.atan2(e.y-a.y,e.x-a.x));tone(169,860,.22);sparks(a.x,sy(a.y),cyan);
  }
 };
 function prompt(){
  age=lock=pause=0;
  const letter=sequence[index],pool=[...letters.replace(letter,'')];
  choices=[pick(pool),pick(pool),pick(pool)];
  choices.splice(Math.floor(Math.random()*4),0,letter);
  tone(523+index*130,880,.08,'triangle',.08);
 }
 function clash(){
  mode='clash';round++;clashX=clamp((a.x+e.x)*.5,75,405);clashY=clamp(sy((a.y+e.y)*.5),76,188);
  const pool=[...letters];
  sequence=[pick(pool),pick(pool),pick(pool)];results=[];index=damage=taken=0;
  bonus=(quality>.86?1:0)+(boost>0?1:0)+(surge?4:0);
  if(surge)shield=0;
  quality=0;boost=0;ripples=[];a.trail=[];e.trail=[];
  hit(240,199,gold,1.2);prompt();
 }
 function judge(n){
  results.push(n);pause=.35;lock=0;choices=[];
  if(n===3){
   taken+=6+Math.round(r*4)+(b?1:0)+rage;
   tone(180,46,.28,'sawtooth',.06);
  }else{
   damage+=15-3*n+bonus-(shield?4:0);
   if(shield)shield--;
   g.charge(6);
   tone(550-110*n,1560-300*n,.19,'square',.04);
  }
  sparks(240,199,colors[n],36,211);shake=3;
 }
 function resolve(){
  const perfect=results.every(n=>n===0);
  if(perfect){
   damage+=6;g.score+=1000;g.charge(10);
   for(let i=0;i<3;i++)tone(660+i*220,1100+i*220,.22,'triangle',.1,.09*i);
  }
  enemyHP=Math.max(0,enemyHP-damage);g.hp=Math.max(0,g.hp-taken);
  g.score+=damage*33;g.charge(5);
  hit(clashX,clashY,perfect?gold:damage?cyan:red,perfect?2.4:surge?2:1.4);
  let angle=Math.atan2(a.y-e.y,a.x-e.x)+.44;
  fly(a,vmax*1.25,angle);fly(e,vmax*1.3,angle+Math.PI);
  surge=0;flightTime=0;impact=.9;mode='race';age=0;
  if(!enemyHP||!g.hp){mode='finish';finish=.68}
  else if(b&&!rage&&enemyHP<max*.55){
   rage=1;shield=1+Math.floor(h/2);
  }
 }
 function move(t,dt,ax,ay,limit){
  t.trail.unshift([t.x,sy(t.y)]);if(t.trail.length>20)t.trail.pop();
  t.vx+=ax*dt;t.vy+=ay*dt;
  const v=Math.hypot(t.vx,t.vy)||1,speed=clamp(v,limit*.68,limit);
  t.vx*=speed/v;t.vy*=speed/v;t.x+=t.vx*dt;t.y+=t.vy*dt;
  let dx=t.x-240,dy=t.y,radius=Math.hypot(dx,dy);
  if(radius>183){
   const x=dx/radius,y=dy/radius;t.x=240+x*182;t.y=y*182;
   const outward=t.vx*x+t.vy*y;
   if(outward>0){
    t.vx-=2*x*outward;t.vy-=2*y*outward;sparks(t.x,sy(t.y),t===a?cyan:red,6);
    tone(190,70,.08,'triangle',.04);
   }
  }
 }
 g.step=(dt,input)=>{
  g.time+=dt;impact-=dt;
  a.angle+=dt*(mode==='charge'?11+power*14:mode==='ready'?2:28);e.angle-=dt*(mode==='ready'?2:25);
  if(mode==='ready')return;
  if(mode==='charge'){launchT+=dt;power=1-Math.abs(1-(launchT*(1.06+.26*r+.1*diff)%2));return}
  if(mode==='finish'){
   if((finish-=dt)<=0)return g.result(!enemyHP&&g.hp>0,'碰撞 '+round+' 次　剩餘體力 '+g.hp+'%');
   return;
  }
  if(mode==='clash'){
   if(pause){
    pause-=dt;
    if(pause<=1e-9){pause=0;if(++index===3)resolve();else prompt()}
   }else{
    lock=lock>dt+1e-9?lock-dt:0;
    age+=dt;
    if(age>=3-1e-9){age=3;judge(3)}
   }
   if(Math.floor(g.time*18)!==Math.floor((g.time-dt)*18))sparks(240,199,gold,4,149);
   return;
  }
  g.dashTime-=dt;boost-=dt;flightTime+=dt;
  const [dx,dy]=movement(input.keys,input.stick);
  const ang=Math.atan2(e.y-a.y,e.x-a.x);
  const pull=Math.min(1,Math.max(0,flightTime-1.03)*1.32);
  const pursue=(t,target,speed,factor)=>{
   t.vx+=(Math.cos(target)*speed-t.vx)*factor;
   t.vy+=(Math.sin(target)*speed-t.vy)*factor;
  };
  if(pull>0){
   // Ramp up steering to break circular pursuit at high speeds.
   const turn=Math.min(1,dt*pull*(8+Math.max(0,flightTime-1.8)*8));
   pursue(e,ang+Math.PI,vmax*1.2,turn);pursue(a,ang,vmax*1.2,turn);
  }
  let k=1-pull;
  move(a,dt,dx*935*k,dy*935*k,vmax*(surge||boost>0?1.94:1+.23*quality));
  move(e,dt,Math.sin(g.time*7)*530*k,Math.cos(g.time*8)*530*k,vmax*(1+r*.16+rage*.26));
  if(b&&h>0&&flightTime>.65&&flightTime<.65+dt)ripples.push({x:e.x,y:e.y,rad:0});
  for(let wave of ripples){
   wave.rad+=dt*(170+h*41);
   if(Math.abs(dist(a,wave)-wave.rad)<11&&!wave.hit){
    wave.hit=true;
    if(boost<=0&&!surge){g.hp=Math.max(1,g.hp-(3+h));sparks(a.x,sy(a.y),red);wave.hurt=g.time}
   }
  }
  ripples=ripples.filter(w=>w.rad<355);
  if(dist(a,e)<47&&flightTime>.26)clash();
 };
 function drawClash(){
  rect(0,25,480,224,'#060522cd');
  glow(130,205,148,'#0069ff99');glow(350,205,148,'#ff234c99');
  for(let i=0;i<66;i++){
   const t=i*2.38,x=Math.cos(t),y=Math.sin(t)*.46,d=82+(i*13+g.time*190)%193;
   seg(240+x*d,199+y*d,240+x*(d+48),199+y*(d+48),x<0?'#30dfff77':'#ff517577',i%5?1:3);
  }
  for(let j of [-1,1]){
   p.save();p.translate(240+j*(60+Math.sin(g.time*34)*5),202);p.scale(2.45,2.45);p.rotate(-j*.19);
   spinner(0,0,j===1?e.angle:a.angle,j===1,level,true);p.restore();
  }
  glow(240,199,43,'#fff173cf');
  const n=pause?results[index]:tier(),col=lock?red:colors[n];
  // The three arcs drain clockwise, one second apiece.
  glow(240,101,91,col+'66');disk(240,101,69,black);
  for(let i=0;i<3;i++){
   const start=-tau/4+tau*i/3,end=start+tau/3-.034,now=start+Math.max(.034,(age-i)*tau/3);
   ring(240,101,63,colors[i]+'47',7,63,start+.034,end);
   if(now<end)ring(240,101,63,colors[i],7,63,now,end);
   const y=70+i*31,active=i===index,rank=results[i],ink=colors[rank]||(active?white:'#77739e');
   rect(337,y-13,106,26,active?col:'#45466c');rect(339,y-11,102,22,active?'#241941':'#0c0d2c');
   rect(339,y-11,22,22,ink);text(String(i+1),350,y,11,white);
   text(grades[rank]||(active?'攻擊中':'—'),401,y,12,ink);
  }
  text(pause?'累計傷害':'剩餘時間',89,69,11,'#b0b8df');
  text(pause?String(damage):(3-age).toFixed(2)+'s',89,100,28,white);
  text(pause?(taken?'反擊 −'+taken:'命中 × '+results.length):lock?'按錯了':grades[n],89,131,16,pause&&taken?red:col);
  if(pause){
   const pop=Math.exp(-(.35-pause)*13);
   for(let i=0;i<12;i++){
    const t=i*tau/12,d=51-pop*25;
    seg(240+d*Math.cos(t),101+d*Math.sin(t),240+56*Math.cos(t),101+56*Math.sin(t),col,2);
   }
   text(grades[n],240,101+pop*8,(n?31:25)+pop*8,col);
  }else{
   const scale=1-Math.exp(-age*15)*Math.cos(age*28)*.45,x=240+Math.sin(lock*78)*lock*14;
   p.save();p.translate(x,101);p.scale(scale,scale);
   for(let [w,y,c] of [[43,-41,col],[40,-39,'#4c5281'],[37,-39,white]]){
    rect(-w+5,y,2*w-10,2*w,c);rect(-w,y+5,2*w,2*w-10,c);
   }
   grad(-34,-34,68,64,'#ffffff',lock?'#ff8096':'#c1d2f4');
   p.restore();
   text(sequence[index],x,101,72*scale,lock?red:'#171538');
  }
  rect(0,249,480,21,black);text('按下畫面上的字母',240,259,12,white);
 }
 g.draw=()=>{
  grad(0,0,480,270,'#261136','#07061d');
  for(let i=0;i<72;i++)rect(i*53%480,28+(i%7)*3,3,2,i%3?'#f9674e':'#72c9ff');
  disk(240,142,234,'#0b0a24',118);
  disk(240,137,227,'#2a2347',113);
  for(let i=0;i<4;i++)ring(240,137,218-i*6,i===0?'#fa5732':i===2?'#ffb638':'#5a4468',2,110-i*3);
  for(let i=0;i<38;i++){
   const t=i*tau/38+g.time*.16;seg(240+205*Math.cos(t),137+104*Math.sin(t),240+220*Math.cos(t),137+110*Math.sin(t),i%2?'#d31639':'#fe9736',3);
  }
  disk(240,137,199,'#100f32',99);
  for(let i=0;i<12;i++)ring(240,137,21+i*15,i%4?'#252655':'#454a91',1,10+i*7.5);
  for(let i=0;i<12;i++){
   let q=tau*i/12;seg(240+Math.cos(q)*42,137+Math.sin(q)*21,240+Math.cos(q)*198,137+Math.sin(q)*99,'#35346e',2)
  }
  if(mode==='clash')drawClash();
  else drawRace();
  rect(0,0,480,25,'#0a081cee');text('P1',9,12,11,cyan,'left');
  bar(30,9,130,7,g.hp/100,cyan);bar(320,9,126,7,enemyHP/max,red);
  text(g.hp,166,12,10,cyan,'left');text(enemyHP,314,12,10,red,'right');
  text(b?'BOSS':'CPU',476,12,10,red,'right');
  const status=shield?'護甲 × '+shield:rage?'':'VS';
  text(surge?'雷霆裂擊':(rage?'狂暴 ':'')+status,240,12,11,rage&&!surge?red:gold);
 };
 function drawRace(){
  glow(96,137,130,'#126cff50');glow(384,137,130,'#ff305340');
  for(let j of [-1,1])for(let i=0;i<3;i++){
   const x=240+j*(135+14*i),color=j<0?'#4ad9ff88':'#ff708888';
   for(let s of [-1,1])seg(x,137,x+8*j,137+9*s,color,4);
  }
  for(let w of ripples){
   ring(w.x,sy(w.y),w.rad,red,3,w.rad*Y);
   if(w.hurt&&g.time-w.hurt<.4)text('震波 −'+(3+h),240,210,12,red);
  }
  for(let t of [a,e]){
   let col=t===a?cyan:red;
   for(let j=t.trail.length-1;j>0;j--){
    p.globalAlpha=.86-j*.041;
    seg(...t.trail[j],...t.trail[j-1],col,14-j*.65);
    seg(...t.trail[j],...t.trail[j-1],white,4-j*.16);
   }
   p.globalAlpha=1;
   spinner(t.x,sy(t.y),t.angle,t===e,level,t===e?rage:surge||boost>0);
   if(t===e&&shield)ring(t.x,sy(t.y),33,gold,2,18);
  }
  if(impact>0){
   const perfect=results.every(n=>n===0),d=(.9-impact)*180;
   ring(clashX,clashY,d,gold,2,d*Y);
   if(perfect)for(let j=1;j<=3;j++)ring(clashX,clashY,d+j*10,gold,2,(d+j*10)*Y);
   text((perfect?'三連 PERFECT  ':damage?'重擊  ':'')+(damage?'−'+damage:'')+(taken?'  反擊 −'+taken:''),
    240,64+impact*12,perfect?19:16,damage?gold:red);
  }
  if(mode==='race'){
   if(!round&&flightTime<.52)text(quality>.86?'PERFECT LAUNCH':'發射  '+Math.round(power*100)+'%',240,76-flightTime*24,14,quality>.86?gold:cyan);
   ability(g,'雷霆裂擊','衝撞');text('WASD 走位',157,259,10);
  }
  if(mode==='ready'||mode==='charge'){
   rect(95,91,290,84,'#090724ef');rect(95,91,290,2,cyan);
   text(mode==='ready'?'按住空白鍵或滑鼠蓄力':'進入金色區域時放開！',240,112,14);
   bar(117,130,246,11,power,cyan);rect(329,130,34,11,'#ffc326');rect(116+power*246,126,3,19,white);
   text(mode==='ready'?'LAUNCH  /  放開發射':'POWER  '+Math.round(power*100)+'%',240,159,10,gold);
   rect(0,249,480,21,black);text('碰撞時依序按下 3 個字母，越快傷害越高',240,259,10);
  }
 }
 g.mode=()=>mode;
 return g;
}
