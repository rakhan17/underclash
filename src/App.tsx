import { useCallback, useEffect, useRef, useState, type MouseEvent, type WheelEvent } from 'react';
import { Swords, Play, Pause, RotateCcw, Trash2, Shield, Volume2, VolumeX, Zap, MousePointer2, Users, Coins, Trophy } from 'lucide-react';
import { BattleEngine } from './game/engine';
import { UNITS, type Team, type UnitKind } from './game/units';
import { setMuted } from './game/sounds';

export default function App() {
 const canvasRef=useRef<HTMLCanvasElement>(null), engineRef=useRef<BattleEngine>(new BattleEngine());\n const panRef=useRef<{x:number;y:number;cameraX:number;cameraY:number}|null>(null);
 const [team,setTeam]=useState<Team>('red'),[kind,setKind]=useState<UnitKind>('peasant'),[tool,setTool]=useState<'place'|'erase'>('place');
 const [phase,setPhase]=useState('setup'),[red,setRed]=useState(0),[blue,setBlue]=useState(0),[redCost,setRedCost]=useState(0),[blueCost,setBlueCost]=useState(0);
 const [slow,setSlow]=useState(false),[muted,setMutedState]=useState(false),[zoom,setZoom]=useState(1),[winner,setWinner]=useState<Team|null>(null);
 const [hint,setHint]=useState('Choose a unit, then deploy it on your side of the arena.');
 const refresh=useCallback(()=>{const e=engineRef.current;setPhase(e.phase);setRed(e.counts('red'));setBlue(e.counts('blue'));setRedCost(e.cost('red'));setBlueCost(e.cost('blue'));setWinner(e.winner);},[]);
 useEffect(()=>{const canvas=canvasRef.current;if(!canvas)return;const ctx=canvas.getContext('2d');if(!ctx)return;const e=engineRef.current;let frame=0,last=performance.now(),raf=0;
  const resize=()=>{const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);e.width=rect.width;e.height=rect.height;};resize();window.addEventListener('resize',resize);
  const loop=(now:number)=>{const dt=(now-last)/1000;last=now;e.update(dt);e.draw(ctx,canvas.clientWidth,canvas.clientHeight);if(++frame%8===0)refresh();raf=requestAnimationFrame(loop);};raf=requestAnimationFrame(loop);
  const key=(ev:KeyboardEvent)=>{if(ev.code==='Space'){ev.preventDefault();e.pause();refresh();}};window.addEventListener('keydown',key);
  return()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',resize);window.removeEventListener('keydown',key);};
 },[refresh]);
 const point=(ev:MouseEvent<HTMLCanvasElement>)=>{const c=canvasRef.current!;const r=c.getBoundingClientRect();const e=engineRef.current;const x=(ev.clientX-r.left-r.width/2-e.cameraX)/e.zoom+r.width/2,y=(ev.clientY-r.top-r.height/2-e.cameraY)/e.zoom+r.height/2;if(tool==='erase'||ev.button===2)e.removeAt(x,y);else if(ev.button===0)e.place(team,kind,x,y);refresh();};\n const canvasDown=(ev:MouseEvent<HTMLCanvasElement>)=>{if(ev.button===1){ev.preventDefault();const e=engineRef.current;panRef.current={x:ev.clientX,y:ev.clientY,cameraX:e.cameraX,cameraY:e.cameraY};return;}point(ev);};\n const canvasMove=(ev:MouseEvent<HTMLCanvasElement>)=>{if(!panRef.current)return;const p=panRef.current,e=engineRef.current;e.cameraX=p.cameraX+ev.clientX-p.x;e.cameraY=p.cameraY+ev.clientY-p.y;};\n const canvasUp=()=>{panRef.current=null;};
 const fight=()=>{engineRef.current.start();refresh();};
 const reset=(clear=false)=>{engineRef.current.reset(clear);setHint(clear?'Arena cleared. Build a new army.':'Forces restored to their starting positions.');refresh();};
 const toggleSlow=()=>{const next=!slow;setSlow(next);engineRef.current.speed=next ? 0.3 : 1;};
 const toggleMute=()=>{const next=!muted;setMutedState(next);setMuted(next);};
 const onWheel=(ev:WheelEvent<HTMLCanvasElement>)=>{engineRef.current.zoom=Math.max(.65,Math.min(1.55,engineRef.current.zoom-ev.deltaY*.0007));setZoom(engineRef.current.zoom);};
 const active=UNITS.find(u=>u.id===kind)!;
 return <main className="app-shell">
  <header className="topbar"><a className="brand" href="#"><span className="brand-mark"><Swords size={20}/></span><span>UNDER<span>CLASH</span></span></a><div className="top-meta"><span className="live-dot"/><span>PHYSICS BATTLE SIMULATOR</span><span className="version">EARLY ACCESS</span></div><button className="icon-btn" onClick={toggleMute} title={muted?'Unmute':'Mute'}>{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button></header>
  <section className="battle-layout">
   <div className="arena-panel">
    <div className="arena-head"><div><div className="eyebrow">THE BATTLEFIELD</div><h1>Prepare for <em>impact.</em></h1></div><div className="arena-status"><span className={phase==='fight'?'status-live':'status-dot'}/>{phase==='fight'?'BATTLE IN PROGRESS':phase==='paused'?'SIMULATION PAUSED':phase==='finished'?'BATTLE COMPLETE':'DEPLOYMENT PHASE'}</div></div>
    <div className="canvas-wrap"><canvas ref={canvasRef} onMouseDown={canvasDown} onMouseMove={canvasMove} onMouseUp={canvasUp} onMouseLeave={canvasUp} onAuxClick={e=>e.preventDefault()} onContextMenu={e=>e.preventDefault()} onWheel={onWheel}/><div className="arena-corner top-left">SECTOR 01 <span>•</span> OPEN FIELD</div><div className="arena-corner bottom-right"><MousePointer2 size={12}/> SCROLL TO ZOOM · MIDDLE DRAG TO PAN · RIGHT CLICK TO REMOVE</div>
     {phase==='setup'&&<div className="center-label">DEPLOY YOUR FORCES</div>}
     {phase==='finished'&&winner&&<div className="victory-screen"><div className="trophy"><Trophy size={34}/></div><div className="eyebrow">BATTLE CONCLUDED</div><h2 className={winner}>{winner.toUpperCase()} WINS!</h2><p>The opposing army has been eliminated.</p><button className="primary-btn" onClick={()=>reset(false)}><RotateCcw size={16}/> REMATCH</button></div>}
    </div>
    <div className="battle-controls"><div className="control-left"><button className="primary-btn fight-btn" onClick={phase==='fight'?()=>{engineRef.current.pause();refresh();}:phase==='paused'?()=>{engineRef.current.pause();refresh();}:fight} disabled={phase==='finished'||(phase==='setup'&&(red===0||blue===0))}>{phase==='fight'?<><Pause size={17}/> PAUSE</>:phase==='paused'?<><Play size={17}/> RESUME</>:<><Play size={17} fill="currentColor"/> FIGHT</>}</button><button className={'secondary-btn '+(slow?'selected':'')} onClick={toggleSlow} disabled={phase==='finished'}><Zap size={15}/> SLOW-MO <span>{slow?'0.3×':'1×'}</span></button></div><div className="control-right"><button className="secondary-btn" onClick={()=>reset(false)}><RotateCcw size={15}/> RESET</button><button className="secondary-btn danger" onClick={()=>reset(true)}><Trash2 size={15}/> CLEAR</button></div></div>
   </div>
   <aside className="sidebar"><div className="side-title"><div><div className="eyebrow">ARMY OVERVIEW</div><h2>Battle roster</h2></div><span className="unit-total"><Users size={14}/>{red+blue}</span></div>
    <div className="team-cards"><div className="team-card red-card"><div className="team-top"><span className="team-indicator red-indicator"/>RED FORCES</div><strong>{red.toString().padStart(2,'0')}</strong><div className="team-foot"><span><Coins size={12}/> {redCost.toLocaleString()} gold</span><span>LEFT</span></div></div><div className="team-card blue-card"><div className="team-top"><span className="team-indicator blue-indicator"/>BLUE FORCES</div><strong>{blue.toString().padStart(2,'0')}</strong><div className="team-foot"><span><Coins size={12}/> {blueCost.toLocaleString()} gold</span><span>RIGHT</span></div></div></div>
    <div className="side-section"><div className="section-heading">CHOOSE YOUR FACTION</div><div className="faction-switch"><button className={team==='red'?'active red-active':''} onClick={()=>setTeam('red')}><span className="team-indicator red-indicator"/> RED TEAM</button><button className={team==='blue'?'active blue-active':''} onClick={()=>setTeam('blue')}><span className="team-indicator blue-indicator"/> BLUE TEAM</button></div></div>
    <div className="side-section roster-section"><div className="section-heading">UNIT CLASS <span>SELECT TO DEPLOY</span></div><div className="unit-list">{UNITS.map(u=><button key={u.id} className={'unit-option '+(kind===u.id?'chosen':'')} onClick={()=>{setKind(u.id);setTool('place');}}><span className={'unit-avatar '+u.id} aria-hidden="true">{u.id==='archer'?'➶':u.id==='giant'?'♟':u.id==='knight'?'⚔':u.id==='shield'?'◈':u.id==='spear'?'↗':'✦'}</span><span className="unit-info"><b>{u.name}</b><small>{u.role}</small></span><span className="unit-cost">{u.cost}<small>G</small></span></button>)}</div></div>
    <div className="side-section deploy-section"><div className="selected-unit"><span className="section-heading">SELECTED UNIT</span><b>{active.name}</b><span>{active.hp} HP · {active.damage} DMG · {active.cost} GOLD</span></div><button className={'erase-btn '+(tool==='erase'?'erase-active':'')} onClick={()=>setTool(tool==='erase'?'place':'erase')}><Trash2 size={15}/> {tool==='erase'?'ERASER ACTIVE':'ERASER TOOL'}</button></div>
    <div className="side-note"><Shield size={15}/><span>Units can only be placed on their faction's half. Right-click any unit to remove it.</span></div>
   </aside>
  </section>
  <footer className="footer"><span>UNDERCLASH <i>© 2026</i></span><span>{hint}</span><span>ARENA SCALE {Math.round(zoom*100)}%</span></footer>
 </main>;
}