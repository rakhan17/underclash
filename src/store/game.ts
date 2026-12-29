'use client';

import { create } from 'zustand';

export type AttackKind = 'jab' | 'cross' | 'highKick' | 'lowKick';
export type GameMode = 'bot' | 'online';
export type NetworkStatus = 'offline' | 'creating' | 'waiting' | 'connecting' | 'connected' | 'error';
export type Controls = { forward: boolean; backward: boolean; left: boolean; right: boolean };
export type RemoteSnapshot = {
  x: number; z: number; yaw: number; hp: number; stamina: number;
  action: AttackKind | null; actionSeq: number; guard: boolean; sentAt: number;
};
type GameState = {
  screen: 'menu' | 'game';
  mode: GameMode;
  networkRole: 'host' | 'guest';
  paused: boolean;
  playerHp: number;
  opponentHp: number;
  playerStamina: number;
  opponentStamina: number;
  timeLeft: number;
  combo: number;
  callout: string;
  calloutAt: number;
  controls: Controls;
  attackKind: AttackKind | null;
  attackSeq: number;
  remoteHitSeq: number;
  remoteHitKind: AttackKind | null;
  networkStatus: NetworkStatus;
  peerId: string;
  joinId: string;
  remote: RemoteSnapshot | null;
  networkMessage: string;
  setScreen: (screen: 'menu' | 'game') => void;
  startFight: (mode: GameMode, role?: 'host' | 'guest') => void;
  setPaused: (paused: boolean) => void;
  setControl: (control: keyof Controls, down: boolean) => void;
  clearControls: () => void;
  triggerAttack: (kind: AttackKind) => void;
  setHealth: (side: 'player' | 'opponent', hp: number) => void;
  setStamina: (side: 'player' | 'opponent', value: number) => void;
  tickTimer: (delta: number) => void;
  setCombo: (combo: number) => void;
  showCallout: (text: string) => void;
  registerRemoteHit: (kind: AttackKind) => void;
  setNetwork: (status: NetworkStatus, message?: string, peerId?: string) => void;
  setJoinId: (id: string) => void;
  setRemote: (remote: RemoteSnapshot | null) => void;
  resetMatch: () => void;
};

export const useGameStore = create<GameState>((set, get) => ({
  screen: 'menu', mode: 'bot', networkRole: 'host', paused: false,
  playerHp: 100, opponentHp: 100, playerStamina: 100, opponentStamina: 100,
  timeLeft: 90, combo: 0, callout: 'READY?', calloutAt: 0,
  controls: { forward: false, backward: false, left: false, right: false },
  attackKind: null, attackSeq: 0, remoteHitSeq: 0, remoteHitKind: null,
  networkStatus: 'offline', peerId: '', joinId: '', remote: null, networkMessage: '',
  setScreen: (screen) => set({ screen }),
  startFight: (mode, role) => set((state) => ({
    screen: 'game', mode, networkRole: role ?? state.networkRole, paused: false,
    playerHp: 100, opponentHp: 100, playerStamina: 100, opponentStamina: 100,
    timeLeft: 90, combo: 0, callout: 'FIGHT!', calloutAt: Date.now(),
    controls: { forward: false, backward: false, left: false, right: false },
    attackKind: null, attackSeq: 0, remoteHitSeq: 0, remoteHitKind: null,
  })),
  setPaused: (paused) => set({ paused, controls: paused ? { forward: false, backward: false, left: false, right: false } : get().controls }),
  setControl: (control, down) => set((state) => ({ controls: { ...state.controls, [control]: down } })),
  clearControls: () => set({ controls: { forward: false, backward: false, left: false, right: false } }),
  triggerAttack: (kind) => set((state) => ({ attackKind: kind, attackSeq: state.attackSeq + 1 })),
  setHealth: (side, hp) => set(side === 'player' ? { playerHp: Math.max(0, Math.min(100, hp)) } : { opponentHp: Math.max(0, Math.min(100, hp)) }),
  setStamina: (side, value) => set(side === 'player' ? { playerStamina: Math.max(0, Math.min(100, value)) } : { opponentStamina: Math.max(0, Math.min(100, value)) }),
  tickTimer: (delta) => set((state) => ({ timeLeft: Math.max(0, state.timeLeft - delta) })),
  setCombo: (combo) => set({ combo }),
  showCallout: (callout) => set({ callout, calloutAt: Date.now() }),
  registerRemoteHit: (kind) => set((state) => ({ remoteHitSeq: state.remoteHitSeq + 1, remoteHitKind: kind })),
  setNetwork: (networkStatus, networkMessage = '', peerId) => set((state) => ({
    networkStatus, networkMessage, peerId: peerId ?? state.peerId,
  })),
  setJoinId: (joinId) => set({ joinId }),
  setRemote: (remote) => set({ remote }),
  resetMatch: () => set({
    screen: 'menu', paused: false, playerHp: 100, opponentHp: 100,
    playerStamina: 100, opponentStamina: 100, timeLeft: 90, combo: 0,
    callout: 'READY?', calloutAt: Date.now(), attackKind: null, attackSeq: 0,
    controls: { forward: false, backward: false, left: false, right: false },
  }),
}));
