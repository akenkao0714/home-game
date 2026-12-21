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
 const max=90+Math.floor(r*48)+12*diff+(b?40+h*12:0),Y=.534,sy=y=>137+y*Y;
 let enemyHP=max,shield=b?1+Math.floor(h/2):0;
 const a={x:115,y:88,vx:0,vy:0,trail:[],angle:0},e={x:365,y:-88,vx:0,vy:0,trail:[],angle:0};
 let mode='ready',power=0,quality=0,launchT=0,flightTime=0,round=0,taps=0,required=0,windowT=0,length=0;
 let surge=0,boost=0,clashX=0,clashY=0,impact=0,pulse=0,rage=0,finish=0,ripples=[];
 const vmax=345+level*4+diff*40;
 function fly(t,s,angle){t.vx=s*Math.cos(angle);t.vy=s*Math.sin(angle)}
 function launch(){
  if(mode!=='charge')return;
  quality=power;mode='race';
  fly(a,vmax*(.87+.76*quality),-1.21);fly(e,vmax*(1.08+.09*diff),1.98);
  if(quality>.86){shout('PERFECT LAUNCH',gold,240,76);g.charge(28);g.score+=600}
  else shout('發射  '+Math.round(power*100)+'%',cyan,240,82);
  hit(a.x,sy(a.y),cyan,.7);tone(125,1150,.43,'sawtooth',.042);
 }
 g.release=k=>{if(k==='Space')launch()};
 g.press=k=>{
  if(k==='Space'){
   if(mode==='ready'){mode='charge';return}
   if(mode!=='clash')return;
   taps++;g.charge(2);pulse=.09;g.score+=55;
   sparks(clashX,clashY,gold,7,115);tone(180+Math.min(taps,15)*28,117,.06,'square',.056);
  }
  if(k==='KeyE'&&(mode==='race'||mode==='clash')&&!surge&&g.use()){
   surge=1;shout('雷霆裂擊',gold,240,65,18);taps+=4;
   if(mode==='race')fly(a,vmax*2,Math.atan2(e.y-a.y,e.x-a.x));
  }
  if(k==='ShiftLeft'&&mode==='race'&&g.dashTime<=0){
   boost=.37;g.dashTime=2.7;
   fly(a,vmax*1.95,Math.atan2(e.y-a.y,e.x-a.x));tone(169,860,.22);sparks(a.x,sy(a.y),cyan);
  }
 };
 function clash(){
  mode='clash';round++;clashX=clamp((a.x+e.x)*.5,75,405);clashY=clamp(sy((a.y+e.y)*.5),76,188);
  length=1.95-r*.33-diff*.13;windowT=length;
  taps=(surge?4:0)+(boost>0?2:0)+(quality>.86?2:0);
  required=Math.round(4+r*2.3+diff*1.5+(b?1:0)+(rage?1:0));
  hit(clashX,clashY,gold,1.4);g.charge(14);quality=0;
 }
 function resolve(){
  const success=taps>=required,excellent=taps>=required+3;
  let damage=success?(excellent?36:27)+Math.min(10,taps-required):Math.floor(12*taps/required);
  if(shield>0){
   if(success||surge)shield--;
   damage=shield>0?3:damage;
  }
  if(surge){damage+=42;shield=0}
  let taken=surge?0:success?(excellent?1:4):Math.floor(14+diff*4+r*6+(b?5:0));
  enemyHP=Math.max(0,enemyHP-damage);g.hp=Math.max(0,g.hp-taken);
  if(!enemyHP&&!g.hp&&success)g.hp=1;
  g.score+=damage*33;g.charge(success?12:7);
  shout(surge?'雷霆裂擊  −'+damage:success?(shield?'破甲！':'重擊  −'+damage):'被反擊  −'+taken,success||surge?gold:red,240,81,17);
  hit(clashX,clashY,success?cyan:red,surge?2.3:1.65);
  let angle=Math.atan2(a.y-e.y,a.x-e.x)+.44;
  fly(a,vmax*1.25,angle);fly(e,vmax*1.3,angle+Math.PI);
  surge=0;boost=0;flightTime=0;impact=.55;mode='race';
  if(!enemyHP||!g.hp){mode='finish';finish=.68}
  else if(b&&!rage&&enemyHP<max*.55){
   rage=1;shield=h>=2?1:0;
   shout('BOSS  狂暴反擊',red,240,207,14,1.3);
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
  g.time+=dt;pulse-=dt;impact-=dt;
  a.angle+=dt*(mode==='charge'?11+power*14:mode==='ready'?2:28);e.angle-=dt*(mode==='ready'?2:25);
  if(mode==='ready')return;
  if(mode==='charge'){launchT+=dt;power=1-Math.abs(1-(launchT*(1.06+.26*r+.1*diff)%2));return}
  if(mode==='finish'){
   if((finish-=dt)<=0)return g.result(!enemyHP&&g.hp>0,'碰撞 '+round+' 次　剩餘體力 '+g.hp+'%');
   return;
  }
  if(mode==='clash'){
   if((windowT-=dt)<=0)resolve();return;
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
   const lock=clamp(dt*pull*8,0,1);
   pursue(e,ang+Math.PI,vmax*1.2,lock);pursue(a,ang,vmax*1.2,lock);
  }
  let k=1-pull;
  move(a,dt,dx*935*k,dy*935*k,vmax*(surge||boost>0?1.94:1+.23*quality));
  move(e,dt,Math.sin(g.time*7)*530*k,Math.cos(g.time*8)*530*k,vmax*(1+r*.16+rage*.26));
  if(b&&h>0&&flightTime>.65&&flightTime<.65+dt)ripples.push({x:e.x,y:e.y,rad:0});
  for(let wave of ripples){
   wave.rad+=dt*(170+h*41);
   if(Math.abs(dist(a,wave)-wave.rad)<11&&!wave.hit){
    wave.hit=true;
    if(boost<=0&&!surge){g.hp=Math.max(1,g.hp-(3+h));sparks(a.x,sy(a.y),red);shout('震波  −'+(3+h),red,240,206,11)}
   }
  }
  ripples=ripples.filter(w=>w.rad<355);
  if(dist(a,e)<47&&flightTime>.26)clash();
 };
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
  for(let w of ripples)ring(w.x,sy(w.y),w.rad,red,3,w.rad*Y);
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
  if(impact>0)ring(clashX,clashY,(.56-impact)*196,gold,2,(.56-impact)*108);
  rect(0,0,480,25,'#0a081cee');text('P1',9,12,11,cyan,'left');
  bar(30,9,127,7,g.hp/100,cyan);bar(324,9,122,7,enemyHP/max,red);
  text((b?'BOSS':'CPU'),476,12,10,red,'right');text(shield?'護甲 × '+shield:'VS',240,12,11,gold);
  ability(g,'雷霆裂擊');
  if(mode==='ready'||mode==='charge'){
   rect(95,91,290,84,'#090724ef');rect(95,91,290,2,cyan);
   text(mode==='ready'?'按住空白鍵或滑鼠蓄力':'進入金色區域時放開！',240,112,14);
   bar(117,130,246,11,power,cyan);rect(329,130,34,11,'#ffc326');rect(116+power*246,126,3,19,white);
   text(mode==='ready'?'LAUNCH  /  放開發射':'POWER  '+Math.round(power*100)+'%',240,159,10,gold);
  }
  if(mode==='clash'){
   rect(0,25,480,224,'#060522cc');
   for(let i=0;i<55;i++){
    let a=i*2.38,r=107+(i*13+windowT*220)%128;
    seg(240+Math.cos(a)*r,138+Math.sin(a)*r*.42,240+Math.cos(a)*(r+44),138+Math.sin(a)*(r+44)*.42,i%2?red:cyan,1.5);
   }
   for(let j of [-1,1]){
    p.save();p.translate(240+j*(48+Math.sin(windowT*40)*4),135);p.scale(2.14,2.14);p.rotate(j*-.23);spinner(0,0,j*a.angle,j===1,level,true);p.restore();
   }
   glow(240,132,52,pulse>0?'#ffffffee':'#ffd047bd');
   text('碰撞！  空白鍵 / 滑鼠連打',240,54,16,gold);
   text(taps+' / '+required,240,186,pulse>0?22:18,taps>=required?green:white);
   bar(110,205,260,8,windowT/length,windowT<.5?red:gold);
   text(taps>=required?'破防成功！繼續連打加傷害':'CLASH   '+windowT.toFixed(2)+'s',240,230,11);
  }
 };
 g.mode=()=>mode;
 return g;
}
