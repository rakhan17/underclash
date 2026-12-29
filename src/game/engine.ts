import { getSpec, type Team, type UnitKind } from './units';
import { playSound } from './sounds';
export interface Fighter {
 id:number; team:Team; kind:UnitKind; x:number; y:number; spawnX:number; spawnY:number; vx:number; vy:number; hp:number; maxHp:number;
 radius:number; angle:number; cooldown:number; attack:number; alive:boolean; wobble:number; hit:number;
}
interface Projectile { x:number;y:number;vx:number;vy:number;team:Team;damage:number;life:number; }
interface Spark { x:number;y:number;vx:number;vy:number;life:number;color:string; }
export type Phase = 'setup'|'fight'|'paused'|'finished';
export class BattleEngine {
 units:Fighter[]=[]; phase:Phase='setup'; winner:Team|null=null; speed=1; zoom=1; cameraX=0; cameraY=0;
 width=1200; height=680; private nextId=1; private projectiles:Projectile[]=[]; private sparks:Spark[]=[]; private elapsed=0; private hitstop=0;
 place(team:Team,kind:UnitKind,x:number,y:number) {
  if(this.phase!=='setup') return;
  const spec=getSpec(kind); const side=team==='red'?x<this.width/2-8:x>this.width/2+8;
  if(!side || this.units.filter(u=>u.team===team).length>=48) return;
  this.units.push({id:this.nextId++,team,kind,x,y,spawnX:x,spawnY:y,vx:0,vy:0,hp:spec.hp,maxHp:spec.hp,radius:spec.radius,angle:team==='red'?0:Math.PI,cooldown:Math.random()*.3,attack:0,alive:true,wobble:Math.random()*8,hit:0});
  playSound('click');
 }
 removeAt(x:number,y:number) { if(this.phase!=='setup') return; let best=-1,dist=26; this.units.forEach((u,i)=>{const d=Math.hypot(u.x-x,u.y-y);if(d<dist){best=i;dist=d;}}); if(best>=0)this.units.splice(best,1); }
 start(){if(this.units.length<2)return;this.phase='fight';this.winner=null;this.elapsed=0;}
 pause(){if(this.phase==='fight')this.phase='paused';else if(this.phase==='paused')this.phase='fight';}
 reset(clear=false){this.phase='setup';this.winner=null;this.projectiles=[];this.sparks=[];this.elapsed=0;this.hitstop=0;if(clear)this.units=[];else this.units=this.units.map(u=>({...u,x:u.spawnX,y:u.spawnY,vx:0,vy:0,hp:u.maxHp,alive:true,cooldown:0,attack:0,hit:0}));}
 counts(team:Team){return this.units.filter(u=>u.team===team&&u.alive).length;}
 cost(team:Team){return this.units.filter(u=>u.team===team).reduce((n,u)=>n+getSpec(u.kind).cost,0);}
 update(dt:number) {
  if(this.phase!=='fight')return; dt=Math.min(dt,.04)*this.speed; if(this.hitstop>0){this.hitstop=Math.max(0,this.hitstop-dt);return;} this.elapsed+=dt;
  for(const u of this.units){if(!u.alive)continue;const spec=getSpec(u.kind);u.cooldown-=dt;u.attack=Math.max(0,u.attack-dt*3);u.hit=Math.max(0,u.hit-dt*3);u.wobble+=dt*8;
   let target:Fighter|null=null,best=Infinity;
   for(const e of this.units){if(!e.alive||e.team===u.team)continue;const d=Math.hypot(e.x-u.x,e.y-u.y);if(d<best){best=d;target=e;}}
   if(!target)continue;
   const dx=target.x-u.x,dy=target.y-u.y,dist=Math.max(1,Math.hypot(dx,dy));u.angle=Math.atan2(dy,dx);
   if(spec.id==='archer'){
    if(dist>spec.range*.78){u.vx+=(dx/dist)*spec.speed*dt*2;u.vy+=(dy/dist)*spec.speed*dt*2;}
    else {u.vx*=Math.pow(.08,dt);u.vy*=Math.pow(.08,dt);if(u.cooldown<=0){const v=270;this.projectiles.push({x:u.x+dx/dist*12,y:u.y+dy/dist*12,vx:dx/dist*v,vy:dy/dist*v-35,team:u.team,damage:spec.damage,life:2.2});u.cooldown=spec.cooldown;playSound('arrow');}}
   } else if(dist>spec.range+u.radius+target.radius-4){u.vx+=(dx/dist)*spec.speed*dt*2.6;u.vy+=(dy/dist)*spec.speed*dt*2.6;}
   else if(u.cooldown<=0){u.cooldown=spec.cooldown;u.attack=.28;const aoe=spec.id==='giant';for(const e of this.units){if(!e.alive||e.team===u.team)continue;const ex=e.x-u.x,ey=e.y-u.y,ed=Math.hypot(ex,ey);if(ed<=spec.range+(aoe?34:8)){const amount=spec.damage*(aoe?Math.max(.48,1-ed/110):1);e.hp-=amount;e.hit=1;this.hitstop=.025;const force=(spec.id==='giant'?260:spec.id==='knight'?155:105)*(aoe?1.35:1);e.vx+=(ex/Math.max(1,ed))*force;e.vy+=(ey/Math.max(1,ed))*force-35;this.burst(e.x,e.y,e.team==='red'?'#ff796e':'#7db8ff',aoe?10:5);playSound('hit');if(e.hp<=0){e.alive=false;this.burst(e.x,e.y,'#e8d5aa',12);}}}}
   u.vx*=Math.pow(.12,dt);u.vy*=Math.pow(.12,dt);u.x+=u.vx*dt;u.y+=u.vy*dt;
   u.x=Math.max(35,Math.min(this.width-35,u.x));u.y=Math.max(75,Math.min(this.height-45,u.y));
  }
  for(let i=this.projectiles.length-1;i>=0;i--){const p=this.projectiles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=210*dt;p.life-=dt;let hit=false;for(const u of this.units){if(!u.alive||u.team===p.team)continue;if(Math.hypot(u.x-p.x,u.y-p.y)<u.radius+5){u.hp-=p.damage;u.hit=1;this.hitstop=.025;u.vx+=p.vx*.18;u.vy+=p.vy*.18;this.burst(p.x,p.y,'#f5d58b',5);if(u.hp<=0)u.alive=false;hit=true;playSound('hit');break;}}if(hit||p.life<=0||p.y>this.height)this.projectiles.splice(i,1);}
  for(let i=this.sparks.length-1;i>=0;i--){const s=this.sparks[i];s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=130*dt;s.life-=dt;if(s.life<=0)this.sparks.splice(i,1);}
  const red=this.counts('red'),blue=this.counts('blue');if(red===0||blue===0){this.phase='finished';this.winner=red===0?'blue':'red';playSound('win');}
 }
 private burst(x:number,y:number,color:string,n:number){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=35+Math.random()*125;this.sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-30,life:.25+Math.random()*.35,color});}}
 draw(ctx:CanvasRenderingContext2D,w:number,h:number) {
  this.width=w;this.height=h;ctx.clearRect(0,0,w,h);const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'#22272b');g.addColorStop(1,'#171b1e');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.save();ctx.translate(w/2+this.cameraX,h/2+this.cameraY);ctx.scale(this.zoom,this.zoom);ctx.translate(-w/2,-h/2);
  ctx.fillStyle='#252c2e';ctx.fillRect(20,58,w-40,h-82);
  for(let y=75;y<h-30;y+=38)for(let x=35;x<w-30;x+=38){ctx.fillStyle=((x/38+y/38)%2<1)?'rgba(255,255,255,.018)':'rgba(0,0,0,.035)';ctx.fillRect(x,y,36,36);}
  ctx.fillStyle='rgba(236,83,73,.09)';ctx.fillRect(20,58,w/2-20,h-82);ctx.fillStyle='rgba(74,145,235,.09)';ctx.fillRect(w/2,58,w/2-20,h-82);
  ctx.strokeStyle='rgba(255,255,255,.4)';ctx.setLineDash([7,9]);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w/2,58);ctx.lineTo(w/2,h-24);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='rgba(255,255,255,.16)';ctx.font='700 10px sans-serif';ctx.letterSpacing='3px';ctx.textAlign='center';ctx.fillText('RED TERRITORY',w*.25,42);ctx.fillText('BLUE TERRITORY',w*.75,42);
  for(const p of this.projectiles){ctx.strokeStyle='#e7d19b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.035,p.y-p.vy*.035);ctx.stroke();}
  for(const u of this.units){if(!u.alive)continue;const spec=getSpec(u.kind),c=u.team==='red'?'#e65f55':'#5797e8';ctx.save();ctx.translate(u.x,u.y);ctx.rotate(u.angle*.16+Math.sin(u.wobble)*.06);const r=spec.radius;
   ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(2,r*.75,r*1.25,r*.55,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
   ctx.fillStyle=spec.color;ctx.beginPath();ctx.arc(-r*.08,-r*.12,r*.63,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='#25282a';ctx.lineWidth=2.8;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(r*.25,0);ctx.lineTo(r+8,Math.sin(u.wobble)*3);ctx.stroke();
   if(u.attack>0){ctx.strokeStyle='rgba(255,239,190,.85)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,r+10,-.9,.8);ctx.stroke();}
   if(u.hit>0){ctx.fillStyle='rgba(255,255,255,'+u.hit*.55+')';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();}
   const bw=r*2.3;ctx.fillStyle='#151719';ctx.fillRect(-bw/2,-r-10,bw,3);ctx.fillStyle=u.team==='red'?'#fa8278':'#86baff';ctx.fillRect(-bw/2,-r-10,bw*Math.max(0,u.hp/u.maxHp),3);ctx.restore();
  }
  for(const s of this.sparks){ctx.globalAlpha=Math.max(0,s.life*2);ctx.fillStyle=s.color;ctx.beginPath();ctx.arc(s.x,s.y,2.3,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;ctx.restore();
 }
}