'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import {
  ArrowUpRight, Copy, Crosshair, Gamepad2, Keyboard, Link2, Pause, Play,
  Shield, Swords, Users, X,
} from 'lucide-react';
import { useGameStore, type AttackKind } from '@/store/game';
import { closeOnline, createOnlineRoom, joinOnlineRoom, sendOnline, type NetPacket } from '@/lib/online';
import { playImpact } from '@/lib/audio';

const Scene = dynamic(() => import('@/components/boxing/BoxingScene').then((module) => module.BoxingScene), {
  ssr: false,
  loading: () => <div className="scene-loading"><div className="loader-ring" /><span>BUILDING THE ARENA</span></div>,
});

const attackLabels: Record<AttackKind, string> = {
  jab: 'JAB', cross: 'CROSS', highKick: 'HIGH KICK', lowKick: 'LOW KICK',
};
const timeLabel = (seconds: number) => {
  const value = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(value / 60).toString().padStart(2, '0')}:${(value % 60).toString().padStart(2, '0')}`;
};

function HealthPanel({ side, name, hp, stamina }: { side: 'left' | 'right'; name: string; hp: number; stamina: number }) {
  return <div className={`fighter-panel ${side}`}>
    <div className="fighter-meta"><span className="corner-mark">{side === 'left' ? 'R' : 'B'}</span><div><strong>{name}</strong><small>{side === 'left' ? 'RED CORNER · PLAYER 01' : 'BLUE CORNER · CHALLENGER'}</small></div><b>{Math.round(hp)}</b></div>
    <div className="health-track"><i style={{ width: hp + '%' }} /></div>
    <div className="stamina-track"><i style={{ width: stamina + '%' }} /></div>
  </div>;
}

function ControlKey({ children }: { children: ReactNode }) {
  return <kbd className="control-key">{children}</kbd>;
}

export function GameShell() {
  const screen = useGameStore((state) => state.screen);
  const mode = useGameStore((state) => state.mode);
  const networkRole = useGameStore((state) => state.networkRole);
  const paused = useGameStore((state) => state.paused);
  const playerHp = useGameStore((state) => state.playerHp);
  const opponentHp = useGameStore((state) => state.opponentHp);
  const playerStamina = useGameStore((state) => state.playerStamina);
  const opponentStamina = useGameStore((state) => state.opponentStamina);
  const timeLeft = useGameStore((state) => state.timeLeft);
  const combo = useGameStore((state) => state.combo);
  const callout = useGameStore((state) => state.callout);
  const calloutAt = useGameStore((state) => state.calloutAt);
  const networkStatus = useGameStore((state) => state.networkStatus);
  const peerId = useGameStore((state) => state.peerId);
  const joinId = useGameStore((state) => state.joinId);
  const networkMessage = useGameStore((state) => state.networkMessage);
  const startFight = useGameStore((state) => state.startFight);
  const setControl = useGameStore((state) => state.setControl);
  const clearControls = useGameStore((state) => state.clearControls);
  const setPaused = useGameStore((state) => state.setPaused);
  const triggerAttack = useGameStore((state) => state.triggerAttack);
  const [joinError, setJoinError] = useState('');
  const [copied, setCopied] = useState(false);
  const [menuTab, setMenuTab] = useState<'play' | 'online'>('play');

  const finishOrPause = playerHp <= 0 || opponentHp <= 0 || timeLeft <= 0;
  const calloutVisible = Date.now() - calloutAt < 1500;
  const localSide = mode === 'online' && networkRole === 'guest' ? 'right' : 'left';
  const remoteSide = localSide === 'left' ? 'right' : 'left';
  const opponentName = mode === 'online' ? (networkRole === 'guest' ? 'RIVAL / RED CORNER' : 'RIVAL / BLUE CORNER') : 'NIGHTFALL / BLUE';

  const handlePacket = useCallback((packet: NetPacket) => {
    const state = useGameStore.getState();
    if (packet.type === 'state') {
      state.setRemote(packet.state);
      state.setHealth('opponent', packet.state.hp);
      state.setStamina('opponent', packet.state.stamina);
    }
    if (packet.type === 'hit') {
      state.setHealth('player', state.playerHp - packet.damage);
      state.registerRemoteHit(packet.kind);
      state.showCallout(packet.kind.includes('Kick') ? 'BODY SHOT!' : 'COUNTERED!');
      playImpact(packet.kind === 'highKick' || packet.kind === 'lowKick' ? 'kick' : packet.kind);
      if (state.playerHp - packet.damage <= 0) {
        state.setPaused(true);
        state.showCallout('KNOCKOUT');
      }
    }
  }, []);

  const handleNetworkStatus = useCallback((status: 'waiting' | 'connected' | 'error', message: string, id?: string, role: 'host' | 'guest' = 'host') => {
    useGameStore.getState().setNetwork(status, message, id);
    if (status === 'connected') {
      useGameStore.getState().startFight('online', role);
      useGameStore.getState().setNetwork('connected', 'WebRTC peer-to-peer connected.', id);
      sendOnline({ type: 'ready', nickname: 'UNDERCLASH FIGHTER' });
    }
  }, []);

  const createRoom = () => {
    setJoinError('');
    useGameStore.getState().setNetwork('creating', 'Creating your private room…', '');
    createOnlineRoom((status, message, id) => handleNetworkStatus(status, message, id, 'host'), handlePacket);
  };
  const joinRoom = () => {
    if (joinId.trim().length < 5) { setJoinError('Enter a valid room code from your opponent.'); return; }
    setJoinError('');
    useGameStore.getState().setNetwork('connecting', 'Connecting to challenger…', '');
    joinOnlineRoom(joinId.trim(), (status, message, id) => handleNetworkStatus(status, message, id, 'guest'), handlePacket);
  };
  const exitMatch = () => {
    closeOnline();
    clearControls();
    useGameStore.getState().resetMatch();
    useGameStore.getState().setRemote(null);
    useGameStore.getState().setNetwork('offline', '');
  };
  const copyRoom = async () => {
    if (!peerId) return;
    try {
      await navigator.clipboard.writeText(peerId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch { setJoinError('Clipboard permission was blocked. Copy the code manually.'); }
  };

  useEffect(() => {
    if (screen !== 'game') return;
    const keyMap: Record<string, 'forward' | 'backward' | 'left' | 'right'> = {
      KeyW: 'forward', KeyS: 'backward', KeyA: 'left', KeyD: 'right',
    };
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(event.target.tagName)) return;
      const movement = keyMap[event.code];
      if (movement) { event.preventDefault(); setControl(movement, true); }
      if (event.repeat) return;
      if (event.code === 'KeyE') { event.preventDefault(); triggerAttack('highKick'); }
      if (event.code === 'Space') { event.preventDefault(); triggerAttack('lowKick'); }
      if (event.code === 'Escape') { event.preventDefault(); setPaused(!useGameStore.getState().paused); }
    };
    const up = (event: KeyboardEvent) => {
      const movement = keyMap[event.code];
      if (movement) { event.preventDefault(); setControl(movement, false); }
    };
    const releaseAll = () => clearControls();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', releaseAll);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', releaseAll);
      releaseAll();
    };
  }, [screen, setControl, clearControls, triggerAttack, setPaused]);

  useEffect(() => () => closeOnline(), []);

  const handlePointerDown = (event: MouseEvent<HTMLDivElement>) => {
    if (screen !== 'game' || paused) return;
    const target = event.target as HTMLElement;
    if (target.closest('button, input')) return;
    if (event.button === 0) triggerAttack('cross');
    if (event.button === 2) triggerAttack('jab');
  };

  const startBot = () => {
    closeOnline();
    useGameStore.getState().setNetwork('offline', '');
    useGameStore.getState().startFight('bot', 'host');
  };

  return <main className="boxing-app" onContextMenu={(event) => event.preventDefault()} onMouseDown={handlePointerDown}>
    <div className="scene-layer"><Scene mode={mode} /></div>
    <div className="arena-vignette" />
    {screen === 'menu' ? (
      <div className="menu-screen hud-ui">
        <div className="menu-topline"><div className="brand"><span className="brand-emblem"><i /><i /><i /></span><span>UNDERCLASH<small>COMBAT SYSTEMS / 01</small></span></div><div className="menu-version"><span className="online-dot" /> WEBGL FIGHT ENGINE <b>V2.0</b></div></div>
        <div className="menu-copy">
          <div className="eyebrow"><span /> THE FIGHT IS YOURS</div>
          <h1>UNDER<span>CLASH</span></h1>
          <p className="menu-subtitle">STEP INTO THE RING.</p>
          <p className="menu-description">Read the stance. Find the opening. Make every hit count. A real-time 3D boxing game built for clean movement and brutal timing.</p>
          <div className="menu-tabs">
            <button className={menuTab === 'play' ? 'selected' : ''} onClick={() => setMenuTab('play')}><Swords size={15} /> QUICK FIGHT</button>
            <button className={menuTab === 'online' ? 'selected' : ''} onClick={() => setMenuTab('online')}><Users size={15} /> ONLINE PVP</button>
          </div>
          {menuTab === 'play' ? <div className="menu-options">
            <button className="mode-card primary-mode" onClick={startBot}>
              <span className="mode-icon"><Crosshair size={22} /></span><span><strong>Fight the AI</strong><small>Take on Nightfall · 90 second round</small></span><ArrowUpRight size={18} />
            </button>
            <div className="menu-feature-row"><span><Shield size={13} /> Responsive combat</span><span><Gamepad2 size={13} /> Keyboard + mouse</span></div>
          </div> : <div className="online-panel">
            <div className="online-actions">
              <button className="mode-card primary-mode" onClick={createRoom} disabled={networkStatus === 'creating' || networkStatus === 'connecting'}>
                <span className="mode-icon"><Link2 size={20} /></span><span><strong>Create private room</strong><small>Generate an invite code for a friend</small></span><ArrowUpRight size={18} />
              </button>
              <div className="room-divider"><span /> OR JOIN A ROOM <span /></div>
              <div className="join-row"><input value={joinId} onChange={(event) => useGameStore.getState().setJoinId(event.target.value)} placeholder="Paste opponent room code" maxLength={80} /><button onClick={joinRoom} disabled={networkStatus === 'creating' || networkStatus === 'connecting'}>JOIN <ArrowUpRight size={14} /></button></div>
            </div>
            {(networkStatus === 'waiting' || networkStatus === 'connected' || networkStatus === 'creating' || networkStatus === 'connecting') && <div className="network-status-card">
              <span className={networkStatus === 'connected' ? 'online-dot' : 'waiting-dot'} />
              <div><strong>{networkStatus === 'waiting' && peerId ? 'ROOM READY' : networkStatus.toUpperCase()}</strong><small>{networkMessage}</small></div>
              {peerId && <button onClick={copyRoom}><Copy size={13} /> {copied ? 'COPIED' : 'COPY ID'}</button>}
            </div>}
            <p className="online-note">Peer-to-peer connection. Share your room code with one opponent. No account required.</p>
            {joinError && <p className="menu-error">{joinError}</p>}
          </div>}
          <div className="menu-footer"><span>R15-STYLE HUMANOID RIG</span><span>LOW-LATENCY P2P</span><span>BUILT FOR THE RING</span></div>
        </div>
        <div className="menu-scene-caption"><span>LIVE ARENA PREVIEW</span><span>01 / NIGHTFALL VS RED CORNER</span></div>
      </div>
    ) : (
      <div className="game-hud hud-ui">
        <header className="fight-topbar">
          <div className="brand compact"><span className="brand-emblem"><i /><i /><i /></span><span>UNDERCLASH<small>RING 01 · MAIN EVENT</small></span></div>
          <div className="fight-score">
            <HealthPanel side={localSide} name={localSide === "left" ? "YOU / RED CORNER" : "YOU / BLUE CORNER"} hp={playerHp} stamina={playerStamina} />
            <div className="round-clock"><span>ROUND 01</span><strong>{timeLabel(timeLeft)}</strong><small>{mode === 'online' ? <><span className="online-dot" /> LIVE P2P</> : 'EXHIBITION'}</small></div>
            <HealthPanel side={remoteSide} name={opponentName} hp={opponentHp} stamina={opponentStamina} />
          </div>
          <div className="topbar-actions"><span className="connection-pill"><i /> {mode === 'online' ? 'CONNECTED' : 'VS CPU'}</span><button className="pause-button" onClick={() => setPaused(true)}><Pause size={15} /> <span>PAUSE</span></button></div>
        </header>
        <div className="fight-callout-wrap">
          {calloutVisible && <div key={calloutAt} className="fight-callout">{callout}<span /></div>}
          {combo > 1 && <div className="combo-badge"><strong>{combo}×</strong><small>COMBO</small></div>}
        </div>
        <div className="fight-bottom">
          <div className="control-guide">
            <div className="guide-title"><Keyboard size={13} /> FIGHT CONTROLS <span>·</span> <small>CLICK THE ARENA TO STRIKE</small></div>
            <div className="guide-grid">
              <div><span className="guide-action">MOVE</span><span className="key-cluster"><ControlKey>W</ControlKey><span><ControlKey>A</ControlKey><ControlKey>S</ControlKey><ControlKey>D</ControlKey></span></span></div>
              <div><span className="guide-action">JAB</span><ControlKey>RMB</ControlKey></div>
              <div><span className="guide-action">CROSS</span><ControlKey>LMB</ControlKey></div>
              <div><span className="guide-action">HIGH KICK</span><ControlKey>E</ControlKey></div>
              <div><span className="guide-action">LOW KICK</span><ControlKey>SPACE</ControlKey></div>
            </div>
          </div>
          <div className="fight-actions">
            <div className="mouse-hint"><span className="mouse-glyph"><i /><b /></span><span>LEFT / RIGHT<br /><small>POWER HANDS</small></span></div>
            <button className="exit-fight" onClick={exitMatch}><X size={14} /> LEAVE FIGHT</button>
          </div>
        </div>
        {paused && <div className="pause-overlay"><div className="pause-card">
          <div className="eyebrow"><span /> {finishOrPause ? 'MATCH COMPLETE' : 'ROUND 01'}</div>
          <h2>{playerHp <= 0 ? 'KNOCKED OUT' : opponentHp <= 0 ? 'VICTORY' : timeLeft <= 0 ? 'TIME' : 'FIGHT PAUSED'}</h2>
          <p>{playerHp <= 0 ? 'Nightfall found the opening.' : opponentHp <= 0 ? 'Clean work. You own this ring.' : timeLeft <= 0 ? 'The round has ended.' : 'Take a breath. The ring is waiting.'}</p>
          {!finishOrPause && <button className="resume-button" onClick={() => setPaused(false)}><Play size={16} fill="currentColor" /> RESUME FIGHT</button>}
          <button className="menu-back-button" onClick={exitMatch}>BACK TO MAIN MENU</button>
        </div></div>}
      </div>
    )}
  </main>;
}
