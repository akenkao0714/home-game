'use strict';
// The room sheet has a shared seam at the midpoint. Inset each source by two pixels.
const roomArt=$('#rooms'),skyArt=$('#valley');
const roomNames=['居家客廳','餐廳廚房','學校洗手間','學校教室'];
function drawRoom(chapter){
 if(!roomArt.naturalWidth){rect(0,0,480,270,'#334359');return}
 const w=Math.floor(roomArt.naturalWidth/2),h=Math.floor(roomArt.naturalHeight/2);
 p.drawImage(roomArt,(chapter%2)*w+2,Math.floor(chapter/2)*h+2,w-4,h-4,0,0,480,270);
 grad(0,62,480,185,'#1713270a','#150b2333');
}
function drawValley(t,x=240,y=165){
 if(!skyArt.naturalWidth){grad(0,0,480,270,'#087dea','#a7f9fa');return}
 const offset=(x-240)*.04;
 p.drawImage(skyArt,-11-offset,-6-(y-165)*.025,502,282);
 // White water highlights and little tufts on the near banks move away from the horizon.
 for(let i=0;i<47;i++){
  const q=(i*.137+t*.48)%1;
  const distance=14+q*q*75;
  const xx=240-offset+distance*Math.sin(i*12.73)*.91;
  rect(xx,185+distance,1+q*5,1,'#d7ffffaf');
 }
 for(let s of [-1,1])for(let i=0;i<22;i++){
  let q=(t*.63+i*.203)%1, z=q*q;
  const x0=240-offset+s*(30+z*217),y0=192+z*(57+Math.sin(i*2)*15);
  seg(x0,y0,x0+s*z*9,y0+3*z,i%2?'#eeff7cbf':'#8ee952ae',1+z);
 }
}
const boyPalette={'#':'#140e24',h:'#302741',l:'#51425b',o:'#ff8b0c',a:'#ffca38',t:'#c25219',s:'#ffbf79',d:'#db784d',f:'#ffe0a8',w:'#fff',b:'#245af4',j:'#192b8a',c:'#54caff'};
const boyHead=[
 '.........##..........',
 '...####..#h##...#....',
 '....#ll####lh###h#...',
 '..###hlllhhhlhhh#h#..',
 '.#llhhhhhhhhhhhhh#...',
 '..#hhhhhh###ooooo###.',
 '###hh###ooaaaaoooo#..',
 '.#h##ooaaoottt##hh##.',
 '..#oooot##h##ff#h##..',
 '..#tthh#sh#fsfss#h#..',
 '...##hh#dsff#sfs#s#..',
 '...#dss#dsss#wss#w#..',
 '...#dsshddss##ss###..',
 '....##dhdsdsssssss#..',
 '......##ddsssw##s#...',
 '........#ddssss##....',
 '.........######......'];
const hoodie=[
 '...####...###...',
 '..#cbbc###sb#...',
 '.#cbbjbssssjb#..',
 '.#bbjbbbaajbb#..',
 '..#jbbbbobjbb#..',
 '..#bjbbcobcbb#..',
 '..#bjbbboobbb#..',
 '..#jbjbbobbbj#..',
 '..#jjbbbobjjj#..',
 '..#oooooaoooo#..',
 '...##########...'];
function limb(a,b,c,width,base,light){
 for(const [n,color] of [[width+2,boyPalette['#']],[width,base],[width-2,light]]){
  seg(...a,...b,color,n);seg(...b,...c,color,n);
 }
}
function boyBody(step,lean,flag){
 const k=boyPalette;
 p.save();p.lineCap='round';
 for(let j of [-1,1]){
  const d=j*(4+step),foot=[d,-3+(j<0?Math.min(0,step/2):0)],knee=[d*.75+1,-8];
  limb([j*2,-12],knee,foot,4,k.d,k.s);
  limb([j*2,-12],[j*3,-11],knee,5,'#191738','#3c3a5e');
  rect(foot[0]-2,foot[1]-3,4,2,k.w);
  sprite(['.#####...','#rwrbr#..','#rrwrr##.','#trrrrwr#','#wwwwwww#','.#######.'],foot[0]+1,foot[1]+1,
   {'#':k['#'],r:'#ef3d41',t:'#a41b31',w:k.w,b:'#ffb583'},1,j<0);
 }
 p.translate(lean,0);
 rect(-11,-20,8,10,k['#']);rect(-10,-19,6,8,k.t);rect(-10,-18,4,5,k.o);rect(-9,-18,3,1,k.a);
 rect(-10,-15,5,1,k['#']);rect(-9,-15,1,2,k.a);
 sprite(hoodie,0,-17,k);
 for(let i=0;i<2;i++){
  const end=[-18+2*i,-32+flag+7*i];
  limb([-6,-31],[-12,-33+4*i],end,2.3,k.o,k.a);
 }
 sprite(boyHead,1,-30,k);p.restore();
}
function drawGunner(x,y,aim,walk,fire){
 const side=Math.cos(aim)<0?-1:1,run=walk?Math.sin(walk*15):0;
 p.save();p.translate(Math.round(x),Math.round(y));p.scale(side*.82,.82);
 p.save();p.translate(0,17-Math.abs(run)*1.5);
 boyBody(run*3,0,run*2);p.restore();
 // The tank, supporting hand and muzzle pivot together.
 p.rotate(Math.atan2(Math.sin(aim),Math.abs(Math.cos(aim))));
 p.translate(fire?-1:0,0);
 rect(1,-4,22,9,black);rect(4,-8,13,6,black);
 rect(5,-7,11,4,'#0eb5e7');rect(6,-7,8,1,'#c4ffff');
 rect(2,-2,19,5,'#ed580d');rect(2,-3,19,3,'#ffa91e');rect(6,-2,11,1,'#fff477');
 rect(19,-4,6,8,black);rect(20,-3,4,6,'#1545cb');rect(20,-3,3,2,'#6ef4ff');
 rect(13,2,6,4,black);rect(14,2,4,3,boyPalette.s);
 limb([-5,-2],[-3,4],[6,2],4,boyPalette.d,boyPalette.s);
 rect(-7,-4,6,6,'#152875');rect(-7,-4,5,4,'#306fff');
 if(fire){glow(26,0,10,'#6ff9ffc9');poly([[24,-2],[28,-4],[33,0],[28,4],[24,2]],'#ceffff')}
 p.restore();
}
function drawThrower(x,y,scale,phase){
 const a=clamp((phase-.22)/.5,0,1),s=a*a*(3-2*a),follow=clamp((phase-.72)/.28,0,1);
 const lean=4*s-2,armX=-15+33*s,armY=-28-4*s-9*Math.sin(s*Math.PI)+9*follow;
 p.save();p.translate(x,y);p.scale(scale,scale);p.lineCap='round';
 disk(0,0,16,'#03223666',2.5);
 limb([lean+3,-19],[9-s*17,-16],[13-s*29,-19+6*s],3.5,boyPalette.d,boyPalette.s);
 boyBody(5+2*s,lean,Math.sin(phase*14));
 limb([lean-3,-20],[(lean+armX)*.5-3,-18-10*s],[armX,armY],4,boyPalette.d,boyPalette.s);
 rect(lean-7,-22,6,6,'#182470');rect(lean-6,-22,5,4,'#266cfb');
 rect(lean-6,-22,4,1,'#73bfff');rect(lean-7,-17,5,1,'#ffac27');
 if(phase>=.72){
  for(let i=0;i<3;i++)seg(armX,armY,armX+3,armY+(i-1)*1.6,boyPalette.s,1);
 }
 if(phase<.72){
  p.translate(armX,armY-1);
  poly([[-9,-1],[13,-5],[-6,6],[-5,2]],black);
  poly([[-7,-1],[10,-4],[-4,1]],white);
  poly([[-4,1],[10,-4],[-5,4]],'#aacafb');
  seg(-5,0,6,-3,'#fa3437',.8);
 }
 p.restore();
}
