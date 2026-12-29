import type * as THREE from 'three';
import type { AttackKind } from '@/store/game';

export type FighterRuntime = {
  id: 'player' | 'opponent';
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  hp: number;
  stamina: number;
  action: AttackKind | null;
  actionSeq: number;
  actionStart: number;
  actionHit: boolean;
  guard: boolean;
  stunUntil: number;
  moveStrength: number;
  botThinkAt: number;
  botStrafe: number;
  root?: THREE.Group;
};
