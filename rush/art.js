'use strict';
const $=q=>document.querySelector(q), canvas=$('#game'), screenCtx=canvas.getContext('2d');
const field=document.createElement('canvas');field.width=480;field.height=270;
const p=field.getContext('2d'), tau=Math.PI*2;
const cyan='#40f4ff',red='#ff3464',gold='#ffde49',green='#acff43',black='#06051b',white='#fff';
const rand=(a,b)=>a+Math.random()*(b-a), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
let fx=[],alerts=[],hud=[],shake=0,flash=0,beat=0,beatNo=0,ac;
function tone(f,to=f,t=.09,type='square',vol=.033,delay=0){
 if(!ac||mute)return;
 const o=ac.createOscillator(),g=ac.createGain(),a=ac.currentTime+delay;
 o.type=type;o.frequency.setValueAtTime(f,a);o.frequency.exponentialRampToValueAtTime(to,a+t);
 g.gain.setValueAtTime(.0001,a);g.gain.linearRampToValueAtTime(vol,a+.005);g.gain.exponentialRampToValueAtTime(.0001,a+t);
 o.connect(g);g.connect(ac.destination);o.start(a);o.stop(a+t+.01);
}
function music(dt,k){
 beat-=dt;if(beat>0)return;beat+=60/[148,166,156][k]/2;
 const j=beatNo++%32,base=[[110,87.31,130.81,98],[98,98,116.54,87.31],[82.41,98,110,73.42]][k][j>>3];
 if(j%2===0)tone(170,39,.16,'sine',.065);
 if(j%4===2)tone(300,63,.11,'triangle',.046);
 if(j%8!==6)tone(base*(j%4===3?1:.5),base*.5,.14,'sawtooth',.02);
 let note=base*[2,3,4,6,3,4,3,2][(j+4*k)%8];if(j%2||j>23)tone(note,note,.11,'square',.009);
}
function rect(x,y,w,h,col){p.fillStyle=col;p.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function grad(x,y,w,h,a,b){let g=p.createLinearGradient(x,y,x,y+h);g.addColorStop(0,a);g.addColorStop(1,b);rect(x,y,w,h,g)}
function seg(x,y,a,b,col,w=1){
 p.strokeStyle=col;p.lineWidth=w;p.beginPath();p.moveTo(x,y);p.lineTo(a,b);p.stroke();
}
function ring(x,y,r,col,w=1,ry=r,a=0,b=tau){
 p.beginPath();p.ellipse(x,y,Math.max(.1,r),Math.max(.1,ry),0,a,b);p.strokeStyle=col;p.lineWidth=w;p.stroke();
}
function disk(x,y,r,col,ry=r){
 p.beginPath();p.ellipse(x,y,r,ry,0,0,tau);p.fillStyle=col;p.fill();
}
function poly(pts,col){
 p.beginPath();p.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)p.lineTo(...pts[i]);p.closePath();p.fillStyle=col;p.fill();
}
function glow(x,y,r,col){
 const a=p.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,col);a.addColorStop(1,col.slice(0,7)+'00');rect(x-r,y-r,r*2,r*2,a);
}
function sprite(rows,x,y,palette,size=1,flip=false){
 p.save();p.translate(Math.round(x),Math.round(y));p.scale(flip?-size:size,size);
 rows.forEach((row,i)=>[...row].forEach((ch,j)=>{if(palette[ch])rect(j-(row.length>>1),i-(rows.length>>1),1,1,palette[ch])}));
 p.restore();
}
function text(s,x,y,n=10,col=white,align='center'){
 hud.push([s,x,y,n,col,align]);
}
function bar(x,y,w,h,t,col,bg='#332d50'){
 rect(x-1,y-1,w+2,h+2,black);rect(x,y,w,h,bg);const size=w*clamp(t,0,1);rect(x,y,size,h,col);rect(x,y,size,1,'#ffffff88');
}
function shout(s,col=white,x=240,y=78,n=14,life=.95){
 alerts.push({s,col,x,y,n,life,max:life});
}
function sparks(x,y,col,n=15,speed=93){
 for(let i=0;i<n;i++){let a=rand(0,tau),v=rand(.2,1)*speed;
  fx.push({x,y,dx:Math.cos(a)*v,dy:Math.sin(a)*v,col:i%3?col:white,t:rand(.13,.48)});
 }
}
function hit(x,y,col,power=1){
 sparks(x,y,col,Math.ceil(28*power),145*power);shake=Math.max(shake,3*power);
 flash=Math.max(flash,.085*power);tone(145,26,.24,'sawtooth',.07);
}
function tickFx(dt){
 shake*=Math.exp(-10*dt);flash=Math.max(0,flash-dt);
 fx=fx.filter(f=>{f.x+=f.dx*dt;f.y+=f.dy*dt;f.dx*=.955;f.dy*=.955;return (f.t-=dt)>0});
 alerts=alerts.filter(a=>(a.life-=dt)>0);
}
function paint(game,count){
 hud=[];p.save();rect(0,0,480,270,black);
 if(shake>.2)p.translate(rand(-shake,shake),rand(-shake,shake));
 game.draw();
 for(const f of fx)seg(f.x,f.y,f.x+f.dx*.035+1,f.y+f.dy*.035,f.col,1.5);
 p.restore();
 if(flash>0)rect(0,0,480,270,'rgba(255,244,222,'+Math.min(.25,flash)+')');
 for(const a of alerts)text(a.s,a.x,a.y-14*(1-a.life/a.max),a.n,a.col);
 if(count>0){rect(0,0,480,270,'#04052268');text(count>1.35?'READY':count>.85?'2':count>.37?'1':'GO!',240,134,32,gold)}
 screenCtx.imageSmoothingEnabled=false;screenCtx.drawImage(field,0,0,960,540);
 screenCtx.textBaseline='middle';screenCtx.lineJoin='round';
 for(let [s,x,y,n,col,align] of hud){
  screenCtx.font='900 '+Math.round(n*2)+'px Consolas,"Noto Sans TC","Microsoft JhengHei",sans-serif';screenCtx.textAlign=align;
  screenCtx.strokeStyle='#06051c';screenCtx.lineWidth=4;screenCtx.strokeText(s,x*2,y*2);
  screenCtx.fillStyle=col;screenCtx.fillText(s,x*2,y*2);
 }
}
function movement(keys,stick){
 let x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
 let y=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
 if(stick){x+=stick.x;y+=stick.y}
 let size=Math.max(1,Math.hypot(x,y));return [x/size,y/size];
}
function status(g,title,col){
 rect(0,0,480,25,'#07061dda');text('HP',10,12,10,white,'left');
 bar(29,9,77,7,g.hp/g.maxHP,g.hp<=g.maxHP*.25?red:col);
 text(title,240,12,10);text(String(Math.round(g.score)).padStart(7,'0'),470,12,12,gold,'right');
}
function ability(g,name,dash='衝刺'){
 rect(0,249,480,21,'#080521ec');
 text(g.dashTime>0?'SHIFT  '+g.dashTime.toFixed(1)+'s':'SHIFT  '+dash,10,259,9,g.dashTime>0?'#aba6cf':cyan,'left');
 text('E  '+name,324,259,9,g.energy>=100?gold:white,'right');
 bar(331,256,100,6,g.energy/100,g.energy>=100?gold:'#b061ff');
 text(g.energy>=100?'MAX':Math.floor(g.energy)+'%',469,259,10,g.energy>=100?gold:white,'right');
}
function core(level,diff){
 return {level,diff,rank:(level-1)/19,chapter:Math.floor((level-1)/5),boss:level%5===0,
  hp:100,maxHP:100,score:0,energy:35,dashTime:0,time:0,
  charge(n){this.energy=clamp(this.energy+n,0,100)},
  use(){if(this.energy<100){shout('能量不足',gold,240,217,10,.42);return false}
   this.energy=0;flash=.13;shake=3;tone(180,1600,.5,'sawtooth',.05);return true},
  result(won,info){return {won,info,score:Math.round(this.score+(won?this.hp*24+level*150:0)),grade:!won?'F':this.hp>=this.maxHP*.73?'S':this.hp>=this.maxHP*.42?'A':'B'}}
 };
}
