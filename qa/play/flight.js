// Change course only when the next group would hit or graze us.
module.exports={attempts:1,player(g,{play}){
 const data={keys:new Set(),aim:{x:240,y:165},fire:false,stick:null};
 const points=[52,116,180,244,308,372,436].flatMap(x=>[58,98,138,178,218].map(y=>({x,y})));
 return {data,before(frame){
  if(!play||frame%5)return;
  const {ship,obstacles}=g.read();
  if(!obstacles.length||obstacles[0].eta>.83)return;
  const next=obstacles.filter(o=>o.eta<obstacles[0].eta+.05);
  const safe=q=>next.every(o=>Math.hypot((o.x-q.x)/o.rx,(o.y-q.y)/o.ry)>1.32);
  if(safe(data.aim))return;
  const cost=q=>Math.hypot(ship.x-q.x,ship.y-q.y)+.23*Math.hypot(240-q.x,148-q.y);
  data.aim=points.filter(safe).sort((a,b)=>cost(a)-cost(b))[0];
 }};
}};
