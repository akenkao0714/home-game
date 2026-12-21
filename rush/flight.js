'use strict';
const drone=[
 '.....ww.........ww.....',
 '....wbbww.....wwbbw....',
 '...wbbpbbwwwwwbbpbbw...',
 '..wbppppbbbbbbbppppbw..',
 '.wbbppwwbrrrrrbwwppbbw.',
 'wbbbbwbbrrgggrrbbwbbbbw',
 'bbbbppbbrrgwgrrbbppbbbb',
 '.bbbpppbbrrrrrbbpppbbb.',
 '..bbrbbppbbbbbppbbrbb..',
 '...rr..bbbpppbbb..rr...',
 '...g....rpprppr....g...',
 '........g..g..g........'];
function flight(level,diff){
 const g=core(level,diff),r=g.rank,h=g.chapter,boss=g.boss;
 g.maxHP=g.hp=[6,4,3][diff];
 const color=[cyan,'#85a0ff','#ff72fc',gold][h];
 const pace=1.91-.51*r-.18*diff, total=13+Math.floor(level*.55);
 const gw=96-17*r-10*diff,gh=61-12*r-5*diff;
 const ship={x:240,y:167}, gates=[],shots=[],rays=[],trails=[];
 let lastX=0,lastY=0,roll=0,inv=0,boost=0,ultra=0,speed=0,spawn=.25,index=0,passed=0,combo=0;
 let bossMax=510+210*h+85*diff,bossHP=bossMax,bx=240,by=80,fireCD=.9,gun=0,salvos=0;
 function harm(){
  if(ultra>0||inv>0||boost>0)return;
  inv=1.35;g.hp--;combo=0;hit(ship.x,ship.y,red);shout('機翼受損',red,240,208,12);
 }
 function gate(){
  let x=240+Math.sin(index*1.92+level)*119,y=139+Math.cos(index*2.38+level)*57;
  if(index===0){x=240;y=154}
  gates.push({x,y,cx:x,cy:y,num:index++,z:2.55});
 }
 function salvo(){
  const pattern=salvos++%3;
  const n=1+h;
  for(let j=0;j<n;j++){
   let x=clamp(ship.x+(j-(n-1)/2)*53,40,440);
   shots.push({x,y:ship.y+Math.sin(j*3+pattern)*18,startX:bx,startY:by,t:0,max:1.48-h*.13-.09*diff});
  }
  if(h>=1&&pattern!==0)shots.push({x:ship.x,y:ship.y,line:h>=2&&pattern===1?2:1,t:0,max:1.45-.08*diff});
  tone(190,75,.28,'square',.03);
 }
 g.press=k=>{
  if(k==='ShiftLeft'&&g.dashTime<=0){
   boost=.31;g.dashTime=2.55;tone(280,1190,.24,'triangle',.1);sparks(ship.x,ship.y,cyan);
  }
  if(k==='KeyE'&&ultra<=0&&g.use()){
   ultra=3.85;shout('光速穿梭',cyan,240,183,17);
   if(boss){bossHP-=bossMax*.17;hit(bx,by,gold,1.6)}
  }
 };
 g.step=(dt,input)=>{
  const [dx,dy]=movement(input.keys,input.stick);g.time+=dt;
  g.dashTime-=dt;boost-=dt;inv-=dt;ultra-=dt;
  const scale=boost>0?1.84:1;
  ship.x=clamp(ship.x+dx*dt*227*scale,41,439);ship.y=clamp(ship.y+dy*dt*176*scale,55,222);
  roll+=(dx*.48-roll)*Math.min(1,dt*13);
  trails.unshift({x:ship.x,y:ship.y,roll});if(trails.length>13)trails.pop();
  let timeScale=ultra>0?1.68:1;
  speed+=dt*(1.36+.65*r+.17*diff)*timeScale;
  spawn-=dt*timeScale;
  if(spawn<=0&&(boss||index<total)){gate();spawn+=pace+(boss?.45:0)}
  for(const a of gates){
   a.z-=dt*timeScale;
   a.cx=a.x+(h>=1?Math.sin(g.time*1.6+a.num)*h*8:0);
   a.cy=a.y+(h>=2?Math.cos(g.time*1.65+a.num)*h*4.5:0);
  }
  while(gates[0]?.z<=0){
   const a=gates.shift();passed++;
   let dx=Math.abs(a.cx-ship.x),dy=Math.abs(a.cy-ship.y);
   if((dx<gw&&dy<gh)||ultra>0||boost>0){
    const perfect=(dx<gw*.47&&dy<gh*.5)||ultra>0;combo++;
    g.score+=(perfect?550:260)+combo*45;g.charge(perfect?18:11);
    if(boss)bossHP-=perfect?35:16;
    tone(635,perfect?1660:870,.12);sparks(ship.x,ship.y,perfect?gold:color);
    shout((perfect?'PERFECT ':'PASS ')+'×'+combo,perfect?gold:color,ship.x,ship.y-26,11,.59);
   }else harm();
  }
  if(boss){
   bx=240+Math.sin(g.time*(.8+.17*h))*106;by=76+Math.sin(g.time*2.1)*16;
   gun-=dt;fireCD-=dt;
   if(fireCD<=0){salvo();fireCD+=2.42-.26*h-.2*diff}
   if((input.keys.has('Space')||input.fire)&&gun<=0){
    gun=.115;rays.push({x:ship.x,y:ship.y,ex:bx,ey:by,t:0});tone(540,147,.07,'triangle',.055);
   }
   for(let ray of rays)ray.t+=dt*4;
   while(rays[0]?.t>=1){let a=rays.shift();bossHP-=4;g.score+=17;sparks(a.ex,a.ey,gold,4,35)}
   for(let a of shots){
    a.t+=dt;
    if(a.t>=a.max&&!a.hit){
     a.hit=true;let close=a.line===1?Math.abs(ship.x-a.x)<24:a.line===2?Math.abs(ship.y-a.y)<20:dist(ship,a)<25;
     if(close)harm();sparks(a.x,a.y,red,15);tone(155,46,.16,'sawtooth');
    }
   }
   for(let i=shots.length-1;i>=0;i--)if(shots[i].t>shots[i].max+.22)shots.splice(i,1);
  }
  if(g.hp<=0)return g.result(false,'通過 '+passed+' 道閘門');
  if(boss?bossHP<=0:passed>=total){
   if(boss){hit(bx,by,gold,2);g.score+=4500}
   g.hp*=100/g.maxHP;g.maxHP=100;
   return g.result(true,boss?'空中要塞已摧毀':'航道突破　'+passed+' 道閘門');
  }
 };
 function city(){
  grad(0,0,480,270,'#060421','#3c1388');glow(240,111,150,'#f832b8cc');
  for(let i=0;i<92;i++)rect((i*73+32)%480,31+i*41%100,i%5===0?2:1,1,'#ffe4ff91');
  for(let i=0;i<50;i++){
   let hh=6+Math.abs(Math.sin(i*i))*34;rect(i*10,139-hh,9,hh,'#251950');
   rect(i*10+3,138-hh,1,3,color);
  }
  grad(0,139,480,140,'#2f156b','#090726');
  const V=[240,134];
  for(let i=-8;i<=8;i++)seg(...V,240+i*66,270,'#5625a6');
  for(let j=0;j<16;j++){
   let v=((j+speed*3)%16)/16;
   rect(0,139+136*v*v*v,480,1,'#7637a8');
  }
  for(let side of [-1,1])for(let j=0;j<16;j++){
   const i=(Math.floor(speed*3)+16-j)%16,z=16-j-speed*3%1;
   const s=1/(.12+z*.31),x=240+side*156*s,y=134+102*s;
   const ht=(64+Math.sin((i+side)*187)*61+74)*s,w=51*s;
   if(Math.abs(x-240)>387)continue;
   const x2=x+side*w;
   rect(side>0?x:x2,y-ht,w,ht,j<10?'#151044':'#0d0c2a');
   rect(x,y-ht,2,ht,i%3===1?color:'#6039be');
   for(let k=0;k<14;k++){
    let yy=y-ht+(k*10+4)*s;if(yy>y)break;
    rect(x+side*6*s-(side<0?28*s:0),yy,28*s,Math.max(1,2*s),k%3===0?'#f836b2':'#266dca');
   }
  }
  for(let i=0;i<83;i++){
   let a=i*1.87,z=((i*37+speed*90)%172)/172,r=40+z*z*287;
   let length=(ultra>0||boost>0?69:12)*z;
   seg(240+Math.cos(a)*r,134+Math.sin(a)*r*.55,240+Math.cos(a)*(r+length),134+Math.sin(a)*(r+length)*.55,i%3?color+'90':white);
  }
 }
 function drawGate(a){
  const s=1/(1+Math.max(0,a.z)*1.13),x=240+(a.cx-240)*s,y=134+(a.cy-134)*s,w=gw*s,hh=gh*s;
  const ok=Math.abs(a.cx-ship.x)<gw&&Math.abs(a.cy-ship.y)<gh;
  p.save();p.globalAlpha=clamp(1.25-a.z*.34,.32,1);
  let border=ok?green:cyan;
  for(let sign of [-1,1]){
   let xx=x+sign*w, yy=y+sign*hh;
   seg(xx,y-hh,xx,y+hh,border,3);seg(x-w,yy,x+w,yy,border,3);
   for(let offset of [-1,1]){
    let edge=x+offset*w;
    seg(edge,yy,edge+offset*420,yy,red+'84',5);seg(edge,yy,edge+offset*420,yy,'#ff8169',1);
    seg(edge,yy,edge,yy+sign*260,red+'b0',4);
    rect(edge-3,yy-3,6,6,white);
   }
   for(let n=1;n<8;n++){
    seg(x-w,yy+sign*n*s*17,x+w,yy+sign*n*s*17,'#fa336768',1.5);
   }
  }
  if(a===gates[0]){ring(x,y,7,gold,2);rect(x-1,y-1,3,3,white)}
  p.restore();
 }
 g.draw=()=>{
  city();
  if(boss){
   glow(bx,by,54,'#ff193299');
   for(let side of [-1,1]){
    if(h>=1){
     const x=bx+side*39;
     rect(x-6,by-9,12,21,black);rect(x-4,by-8,8,15,color);rect(x-3,by-5,6,8,black);rect(x-2,by+8,4,4,red);
    }
    if(h>=2)poly([[bx+side*25,by-6],[bx+side*62,by-20],[bx+side*55,by+5],[bx+side*48,by-8]],color);
    if(h===3)ring(bx,by,31,gold,3,31,g.time*2+side*Math.PI/2,g.time*2+side*Math.PI/2+2.6);
   }
   sprite(drone,bx,by,{w:color,b:'#52588d',p:'#181432',r:red,g:gold},3);
  }
  for(let i=gates.length-1;i>=0;i--)drawGate(gates[i]);
  for(let a of shots){
   let q=a.t/a.max;
   if(a.line)rect(a.line===1?a.x-24:0,a.line===1?0:a.y-20,a.line===1?48:480,a.line===1?270:40,a.hit?'#ffccd7':'#ff16465c');
   else {disk(a.x,a.y,23,'#ff104163');ring(a.x,a.y,24,red,2);disk(a.startX+(a.x-a.startX)*q,a.startY+(a.y-a.startY)*q,4+q*5,'#ff693e')}
   ring(a.x,a.y,Math.max(1,(1-q)*28),gold,2);text('!',a.x,a.y,14,white);
  }
  for(const a of rays)for(let j of [-8,8]){
   let x=a.x+(a.ex-a.x)*a.t+j,y=a.y+(a.ey-a.y)*a.t;seg(x,y,x+(a.ex-a.x)*.14,y+(a.ey-a.y)*.14,gold,3);
  }
  for(let i=trails.length-1;i>0;i--){
   let a=trails[i],b=trails[i-1];
   for(let j of [-1,1]){
    let x=a.x+16*j,y=a.y+6+i*3+a.roll*j*16,x2=b.x+16*j,y2=b.y+2+i*3+b.roll*j*16;
    seg(x,y,x2,y2,ultra>0?gold:cyan,6-i*.4);
    seg(x,y,x2,y2,white,3-i*.2);
   }
  }
  const next=gates[0];
  if(next){
   let vx=next.cx-ship.x,vy=next.cy-ship.y;
   if(Math.abs(vx)>gw||Math.abs(vy)>gh){
    p.save();p.translate(ship.x,ship.y);p.rotate(Math.atan2(vy,vx));
    poly([[34,-8],[46,0],[34,8],[38,0]],black);
    poly([[35,-6],[44,0],[35,6],[39,0]],gold);p.restore();
   }
   ring(ship.x,ship.y,23,Math.abs(vx)<gw&&Math.abs(vy)<gh?green:gold,1.5,23,-Math.PI/2,-Math.PI/2+tau*next.z/2.55);
  }
  p.save();p.translate(ship.x,ship.y);p.rotate(roll);
  if(inv>0&&Math.sin(g.time*38)>0)p.globalAlpha=.45;
  if(boost>0||ultra>0){glow(0,0,46,'#33f6ffbb');ring(0,0,32,white,2)}
  poly([[-34,10],[0,-18],[34,10],[5,8],[0,17],[-5,8]],black);
  for(let j of [-1,1]){
   poly([[0,-16],[j*30,8],[j*3,5]],j===1?'#c6edff':white);
   poly([[0,-16],[j*4,6],[0,15]],j===1?'#4961c8':'#85beff');
   poly([[j*11,-5],[j*25,8],[j*20,7]],'#ff334f');
  }
  rect(-2,-2,4,4,gold);p.restore();
  status(g,boss?'BOSS  '+Math.max(0,Math.ceil(bossHP/bossMax*100))+'%':'閘門  '+passed+' / '+total,color);
  bar(139,20,202,3,boss?bossHP/bossMax:passed/total,boss?red:color);
  ability(g,'光速穿梭');text(Math.floor((510+r*200+diff*45)*(ultra>0?1.9:boost>0?1.5:1))+' KM/H',152,259,9,gold);
 };
 return g;
}
