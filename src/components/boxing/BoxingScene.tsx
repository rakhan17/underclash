'use client';

import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore, type AttackKind } from '@/store/game';
import { playImpact, playKnockout, playWhoosh } from '@/lib/audio';
import { sendOnline } from '@/lib/online';
import { FighterModel } from './FighterModel';
import type { FighterRuntime } from './types';

const PLAYER_START = { x: 0.65, z: 2.25, yaw: 0 };
const OPPONENT_START = { x: -0.55, z: -2.1, yaw: Math.PI };
const ATTACKS: Record<AttackKind, { damage: number; stamina: number; reach: number; duration: number; window: [number, number]; label: string }> = {
  jab: { damage: 7, stamina: 7, reach: 1.62, duration: 0.38, window: [0.13, 0.24], label: 'JAB' },
  cross: { damage: 12, stamina: 12, reach: 1.8, duration: 0.5, window: [0.2, 0.34], label: 'CROSS' },
  highKick: { damage: 17, stamina: 20, reach: 2.1, duration: 0.86, window: [0.35, 0.53], label: 'HIGH KICK' },
  lowKick: { damage: 14, stamina: 16, reach: 2.0, duration: 0.78, window: [0.28, 0.47], label: 'LOW KICK' },
};
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const makeFighter = (id: 'player' | 'opponent', position: typeof PLAYER_START): FighterRuntime => ({
  id, x: position.x, z: position.z, yaw: position.yaw, vx: 0, vz: 0, hp: 100, stamina: 100,
  action: null, actionSeq: 0, actionStart: 0, actionHit: false, guard: true,
  stunUntil: 0, moveStrength: 0, botThinkAt: 1.2, botStrafe: 1,
});

function direction(from: FighterRuntime, to: FighterRuntime) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.max(0.0001, Math.hypot(dx, dz));
  return { x: dx / length, z: dz / length, distance: length };
}
function facingAngle(from: FighterRuntime, to: FighterRuntime) {
  return Math.atan2(to.x - from.x, -(to.z - from.z));
}
function angleLerp(current: number, target: number, amount: number) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + delta * amount;
}
function isFacing(attacker: FighterRuntime, target: FighterRuntime) {
  const targetDirection = direction(attacker, target);
  const frontX = Math.sin(attacker.yaw);
  const frontZ = -Math.cos(attacker.yaw);
  return frontX * targetDirection.x + frontZ * targetDirection.z > 0.42;
}

function applyHit(attacker: FighterRuntime, target: FighterRuntime, kind: AttackKind, elapsed: number) {
  const data = ATTACKS[kind];
  const vector = direction(attacker, target);
  const damage = data.damage;
  target.hp = Math.max(0, target.hp - damage);
  target.stunUntil = elapsed + (kind.includes('Kick') ? 0.28 : 0.2);
  target.vx += vector.x * (kind === 'cross' ? 3.1 : kind.includes('Kick') ? 3.8 : 2.1);
  target.vz += vector.z * (kind === 'cross' ? 3.1 : kind.includes('Kick') ? 3.8 : 2.1);
  attacker.vx -= vector.x * 0.5;
  attacker.vz -= vector.z * 0.5;
  playImpact(kind === 'highKick' || kind === 'lowKick' ? 'kick' : kind);
  const state = useGameStore.getState();
  if (target.id === 'player') {
    state.setHealth('player', target.hp);
    state.showCallout(kind.includes('Kick') ? 'BODY SHOT!' : 'COUNTERED!');
  } else {
    state.setHealth('opponent', target.hp);
    if (attacker.id === 'player') {
      const combo = state.combo + 1;
      state.setCombo(combo);
      state.showCallout(combo > 1 ? `${combo} HIT COMBO` : data.label + '!');
      if (state.mode === 'online') sendOnline({ type: 'hit', kind, damage, combo });
    } else {
      state.setCombo(0);
      state.showCallout(kind.includes('Kick') ? 'HEAVY KICK!' : 'GUARD BREAK!');
    }
  }
  if (target.hp <= 0) {
    useGameStore.getState().setPaused(true);
    useGameStore.getState().showCallout('KNOCKOUT');
    playKnockout();
  }
}

function startAttack(fighter: FighterRuntime, kind: AttackKind, elapsed: number, sequence?: number) {
  const data = ATTACKS[kind];
  if (fighter.stamina < data.stamina || (fighter.action && elapsed - fighter.actionStart < ATTACKS[fighter.action].duration * 0.82)) return false;
  fighter.stamina = Math.max(0, fighter.stamina - data.stamina);
  fighter.action = kind;
  fighter.actionStart = elapsed;
  fighter.actionHit = false;
  fighter.actionSeq = sequence ?? fighter.actionSeq + 1;
  fighter.guard = false;
  playWhoosh();
  return true;
}

function simulateHit(attacker: FighterRuntime, target: FighterRuntime, elapsed: number) {
  const kind = attacker.action;
  if (!kind || attacker.actionHit) return;
  const data = ATTACKS[kind];
  const age = elapsed - attacker.actionStart;
  if (age < data.window[0] || age > data.window[1]) return;
  if (!isFacing(attacker, target)) return;
  const vector = direction(attacker, target);
  const reach = data.reach + (kind.includes('Kick') ? 0.12 : 0);
  if (vector.distance > reach) return;
  attacker.actionHit = true;
  applyHit(attacker, target, kind, elapsed);
}

function ArenaRopes() {
  const levels = [0.82, 1.23, 1.64];
  return <group>
    {levels.map((height, index) => <group key={height}>
      <mesh position={[0, height, -4.35]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.026, 0.026, 8.7, 10]} /><meshStandardMaterial color={index === 2 ? '#d7e0e6' : '#c7d0d7'} metalness={0.2} roughness={0.46} /></mesh>
      <mesh position={[0, height, 4.35]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.026, 0.026, 8.7, 10]} /><meshStandardMaterial color={index === 2 ? '#d7e0e6' : '#c7d0d7'} metalness={0.2} roughness={0.46} /></mesh>
      <mesh position={[-4.35, height, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.026, 0.026, 8.7, 10]} /><meshStandardMaterial color={index === 2 ? '#d7e0e6' : '#c7d0d7'} metalness={0.2} roughness={0.46} /></mesh>
      <mesh position={[4.35, height, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.026, 0.026, 8.7, 10]} /><meshStandardMaterial color={index === 2 ? '#d7e0e6' : '#c7d0d7'} metalness={0.2} roughness={0.46} /></mesh>
    </group>)}
    {[-1, 1].map((x) => [-1, 1].map((z) => <group key={`${x}-${z}`} position={[x * 4.35, 0, z * 4.35]}>
      <mesh position={[0, 1.05, 0]} castShadow><cylinderGeometry args={[0.115, 0.115, 2.1, 16]} /><meshStandardMaterial color="#101722" metalness={0.48} roughness={0.38} /></mesh>
      <mesh position={[0, 1.42, 0]} scale={[1.15, 0.22, 1.15]}><sphereGeometry args={[0.14, 18, 12]} /><meshStandardMaterial color={x === z ? '#d21e3d' : '#236bc9'} roughness={0.4} /></mesh>
      <mesh position={[0, 0.33, 0]}><boxGeometry args={[0.38, 0.54, 0.38]} /><meshStandardMaterial color={x === z ? '#c92743' : '#2869bc'} roughness={0.55} /></mesh>
    </group>))}
  </group>;
}

function Crowd() {
  const crowd = useRef<THREE.InstancedMesh>(null);
  const geometry = new THREE.SphereGeometry(0.075, 7, 6);
  const material = new THREE.MeshStandardMaterial({ color: '#84909c', roughness: 0.94, vertexColors: true });
  useEffect(() => {
    if (!crowd.current) return;
    const dummy = new THREE.Object3D();
    let index = 0;
    const colors = ['#5c6573', '#7a8492', '#343f4c', '#9b776a', '#687f87', '#4b5669'];
    const put = (x: number, z: number, y: number) => {
      dummy.position.set(x, y, z);
      dummy.scale.setScalar(0.75 + Math.random() * 0.55);
      dummy.updateMatrix();
      crowd.current?.setMatrixAt(index, dummy.matrix);
      crowd.current?.setColorAt(index, new THREE.Color(colors[index % colors.length]));
      index += 1;
    };
    for (let row = 0; row < 4; row += 1) {
      const radius = 6 + row * 1.05;
      for (let i = 0; i < 34; i += 1) {
        const angle = (i / 34) * Math.PI * 2;
        put(Math.sin(angle) * radius, Math.cos(angle) * radius, 0.95 + row * 0.22);
      }
    }
    crowd.current.count = index;
    crowd.current.instanceMatrix.needsUpdate = true;
    if (crowd.current.instanceColor) crowd.current.instanceColor.needsUpdate = true;
  }, []);
  return <instancedMesh ref={crowd} args={[geometry, material, 136]} />;
}

function RingEnvironment() {
  return <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.17, 0]} receiveShadow>
      <planeGeometry args={[100, 100]} /><meshStandardMaterial color="#090d14" roughness={0.96} metalness={0.03} />
    </mesh>
    <mesh position={[0, -0.035, 0]} receiveShadow castShadow>
      <boxGeometry args={[9.5, 0.3, 9.5]} /><meshStandardMaterial color="#171e29" roughness={0.72} />
    </mesh>
    <mesh position={[0, 0.125, 0]} receiveShadow>
      <boxGeometry args={[9.1, 0.04, 9.1]} /><meshStandardMaterial color="#202832" roughness={0.92} />
    </mesh>
    <mesh position={[0, 0.149, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[8.88, 8.88]} /><meshStandardMaterial color="#252e38" roughness={0.94} />
    </mesh>
    <mesh position={[0, 0.153, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[1.14, 1.19, 64]} /><meshBasicMaterial color="#6f2638" />
    </mesh>
    <mesh position={[0, 0.154, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.14, 40]} /><meshBasicMaterial color="#6f2638" />
    </mesh>
    <mesh position={[0, 0.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[8.7, 0.018]} /><meshBasicMaterial color="#65727e" transparent opacity={0.32} />
    </mesh>
    <ArenaRopes />
    <Crowd />
    <mesh position={[0, 6.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[8.6, 0.07, 8, 80]} /><meshStandardMaterial color="#252e39" metalness={0.7} roughness={0.35} />
    </mesh>
    {[-1, 1].map((x) => [-1, 1].map((z) => <group key={`${x}${z}`} position={[x * 6, 5.6, z * 5.5]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><boxGeometry args={[1.6, 0.18, 0.28]} /><meshStandardMaterial color="#303b49" emissive="#111c2a" /></mesh>
      <pointLight color={x === z ? '#ffb27b' : '#a7cbff'} intensity={26} distance={11} decay={2} />
    </group>))}
    <mesh position={[0, 8.2, -10]} rotation={[0, 0, 0]}><planeGeometry args={[34, 10]} /><meshBasicMaterial color="#111b29" transparent opacity={0.34} /></mesh>
    <Sparkles count={70} scale={[15, 7, 15]} size={1.4} speed={0.12} opacity={0.28} color="#b3c4df" />
  </group>;
}

function CameraFollow({ player, opponent }: { player: FighterRuntime; opponent: FighterRuntime }) {
  const { camera } = useThree();
  const target = useRef(new THREE.Vector3());
  const desired = useRef(new THREE.Vector3());
  useFrame((_, delta) => {
    const dx = opponent.x - player.x;
    const dz = opponent.z - player.z;
    const separation = Math.hypot(dx, dz);
    const forwardX = Math.sin(player.yaw);
    const forwardZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = Math.sin(player.yaw);
    const followDistance = THREE.MathUtils.clamp(4.15 + separation * 0.2, 4.2, 5.35);
    target.current.set(
      THREE.MathUtils.lerp(player.x, opponent.x, 0.48),
      1.12,
      THREE.MathUtils.lerp(player.z, opponent.z, 0.48),
    );
    desired.current.set(
      player.x - forwardX * followDistance + rightX * 1.12,
      2.3 + Math.min(0.28, separation * 0.035),
      player.z - forwardZ * followDistance + rightZ * 1.12,
    );
    camera.position.lerp(desired.current, 1 - Math.exp(-delta * 4.2));
    camera.lookAt(target.current);
  });
  return null;
}

function BoxingWorld({ mode }: { mode: 'bot' | 'online' }) {
  const role = useGameStore((state) => state.networkRole);
  const player = useRef<FighterRuntime>(makeFighter('player', PLAYER_START));
  const opponent = useRef<FighterRuntime>(makeFighter('opponent', OPPONENT_START));
  const lastAttackSeq = useRef(0);
  const lastRemoteActionSeq = useRef(-1);
  const lastRemoteHitSeq = useRef(0);
  const networkSendAccumulator = useRef(0);
  const hudAccumulator = useRef(0);
  const timerAccumulator = useRef(0);
  const started = useRef(false);

  useEffect(() => {
    const localStart = mode === 'online' && role === 'guest' ? OPPONENT_START : PLAYER_START;
    const remoteStart = mode === 'online' && role === 'guest' ? PLAYER_START : OPPONENT_START;
    player.current = makeFighter('player', localStart);
    opponent.current = makeFighter('opponent', remoteStart);
    lastAttackSeq.current = 0;
    lastRemoteActionSeq.current = -1;
    lastRemoteHitSeq.current = 0;
    started.current = false;
  }, [mode, role]);

  useFrame((frame, rawDelta) => {
    const state = useGameStore.getState();
    if (state.screen !== 'game' || state.paused) return;
    const delta = Math.min(rawDelta, 0.04);
    const elapsed = frame.clock.elapsedTime;
    const p = player.current;
    const o = opponent.current;
    if (!started.current) {
      p.botThinkAt = elapsed + 0.8;
      o.botThinkAt = elapsed + 1.1;
      started.current = true;
    }

    p.hp = state.playerHp;
    p.stamina = Math.min(p.stamina, state.playerStamina);
    if (mode === 'online') {
      const remote = state.remote;
      if (remote) {
        o.x = THREE.MathUtils.damp(o.x, remote.x, 14, delta);
        o.z = THREE.MathUtils.damp(o.z, remote.z, 14, delta);
        o.yaw = angleLerp(o.yaw, remote.yaw, 1 - Math.exp(-delta * 13));
        o.hp = remote.hp;
        o.stamina = remote.stamina;
        if (remote.actionSeq !== lastRemoteActionSeq.current) {
          lastRemoteActionSeq.current = remote.actionSeq;
          if (remote.action) {
            o.action = remote.action; o.actionStart = elapsed; o.actionHit = false; o.actionSeq = remote.actionSeq;
            o.guard = false;
          }
        }
      }
      if (state.remoteHitSeq !== lastRemoteHitSeq.current) {
        lastRemoteHitSeq.current = state.remoteHitSeq;
        p.stunUntil = elapsed + 0.2;
        p.vz += 0.55;
      }
    }

    const controls = state.controls;
    const forward = Number(controls.forward) - Number(controls.backward);
    const strafe = Number(controls.right) - Number(controls.left);
    const inputLength = Math.hypot(forward, strafe);
    const normalizedForward = inputLength > 1 ? forward / inputLength : forward;
    const normalizedStrafe = inputLength > 1 ? strafe / inputLength : strafe;
    const moveX = Math.sin(p.yaw) * normalizedForward + Math.cos(p.yaw) * normalizedStrafe;
    const moveZ = -Math.cos(p.yaw) * normalizedForward + Math.sin(p.yaw) * normalizedStrafe;
    const speed = p.stamina < 12 ? 2.0 : 3.15;
    p.vx = THREE.MathUtils.damp(p.vx, moveX * speed, 9.5, delta);
    p.vz = THREE.MathUtils.damp(p.vz, moveZ * speed, 9.5, delta);
    p.x += p.vx * delta;
    p.z += p.vz * delta;
    p.x = clamp(p.x, -3.15, 3.15);
    p.z = clamp(p.z, -3.15, 3.25);
    p.moveStrength = Math.min(1, inputLength);
    p.guard = inputLength < 0.1 && !p.action;
    p.yaw = angleLerp(p.yaw, facingAngle(p, o), 1 - Math.exp(-delta * 16));

    if (state.attackSeq !== lastAttackSeq.current) {
      lastAttackSeq.current = state.attackSeq;
      if (state.attackKind && startAttack(p, state.attackKind, elapsed, state.attackSeq)) {
        p.stamina = Math.max(0, p.stamina);
      }
    }

    if (mode === 'bot') {
      const toPlayer = direction(o, p);
      const preferred = 1.42;
      let botMove = 0;
      if (toPlayer.distance > preferred + 0.18) botMove = 1;
      else if (toPlayer.distance < 1.12) botMove = -0.45;
      const strafeDir = o.botStrafe;
      if (elapsed > o.botThinkAt) {
        o.botThinkAt = elapsed + 0.8 + Math.random() * 0.85;
        o.botStrafe = Math.random() > 0.5 ? 1 : -1;
        if (toPlayer.distance < 2.15 && o.stamina > 24 && Math.random() > 0.16) {
          const roll = Math.random();
          const attack: AttackKind = toPlayer.distance > 1.7 ? (roll > 0.55 ? 'highKick' : 'cross') :
            roll > 0.78 ? 'lowKick' : roll > 0.42 ? 'cross' : 'jab';
          startAttack(o, attack, elapsed);
        }
      }
      const sideX = -Math.cos(o.yaw) * strafeDir * 0.22;
      const sideZ = -Math.sin(o.yaw) * strafeDir * 0.22;
      const forwardX = Math.sin(o.yaw) * botMove;
      const forwardZ = -Math.cos(o.yaw) * botMove;
      o.vx = THREE.MathUtils.damp(o.vx, (forwardX + sideX) * 1.65, 4.5, delta);
      o.vz = THREE.MathUtils.damp(o.vz, (forwardZ + sideZ) * 1.65, 4.5, delta);
      o.x = clamp(o.x + o.vx * delta, -3.15, 3.15);
      o.z = clamp(o.z + o.vz * delta, -3.15, 3.15);
      o.moveStrength = Math.abs(botMove) + 0.18;
      o.guard = !o.action && Math.abs(botMove) < 0.3;
      o.yaw = angleLerp(o.yaw, facingAngle(o, p), 1 - Math.exp(-delta * 10));
      o.stamina = Math.min(100, o.stamina + delta * 8.5);
    }

    // A committed attack has a narrow impact window. This keeps punches readable and prevents spam hits.
    if (p.action) {
      simulateHit(p, o, elapsed);
      if (elapsed - p.actionStart > ATTACKS[p.action].duration) { p.action = null; p.guard = true; }
    }
    if (mode === 'bot' && o.action) {
      simulateHit(o, p, elapsed);
      if (elapsed - o.actionStart > ATTACKS[o.action].duration) { o.action = null; o.guard = true; }
    }
    if (mode === 'online' && o.action) {
      if (elapsed - o.actionStart > (ATTACKS[o.action]?.duration ?? 0.5)) { o.action = null; o.guard = true; }
    }

    const recoveringP = !p.action && inputLength < 0.2 ? 13 : 6;
    p.stamina = Math.min(100, p.stamina + delta * recoveringP);
    networkSendAccumulator.current += delta;
    if (mode === 'online' && networkSendAccumulator.current >= 1 / 16) {
      networkSendAccumulator.current = 0;
      sendOnline({
        type: 'state',
        state: { x: p.x, z: p.z, yaw: p.yaw, hp: p.hp, stamina: p.stamina, action: p.action, actionSeq: p.actionSeq, guard: p.guard, sentAt: Date.now() },
      });
    }

    hudAccumulator.current += delta;
    if (hudAccumulator.current >= 0.12) {
      hudAccumulator.current = 0;
      state.setStamina('player', p.stamina);
      if (mode === 'bot') { state.setStamina('opponent', o.stamina); state.setHealth('opponent', o.hp); }
      if (mode === 'online') state.setHealth('opponent', state.remote?.hp ?? 100);
      state.setCombo(Date.now() - state.calloutAt > 1600 && p.action === null && state.combo > 0 ? 0 : state.combo);
    }
    timerAccumulator.current += delta;
    if (timerAccumulator.current >= 0.25) {
      state.tickTimer(timerAccumulator.current);
      timerAccumulator.current = 0;
      if (useGameStore.getState().timeLeft <= 0) {
        useGameStore.getState().setPaused(true);
        useGameStore.getState().showCallout(p.hp > o.hp ? 'DECISION: YOU WIN' : 'TIME!');
      }
    }
  });

  const localIsBlue = mode === 'online' && role === 'guest';
  return <group>
    <FighterModel runtime={player.current} color={localIsBlue ? '#185cb8' : '#bd183d'} accent={localIsBlue ? '#64b4ff' : '#ff5b70'} name={localIsBlue ? 'BLUE CORNER' : 'RED CORNER'} />
    <FighterModel runtime={opponent.current} color={localIsBlue ? '#bd183d' : '#185cb8'} accent={localIsBlue ? '#ff5b70' : '#64b4ff'} name={localIsBlue ? 'RED CORNER' : 'NIGHTFALL'} />
    <CameraFollow player={player.current} opponent={opponent.current} />
  </group>;
}

export function BoxingScene({ mode }: { mode: 'bot' | 'online' }) {
  return <Canvas
    shadows
    dpr={[1, 1.55]}
    camera={{ position: [2.1, 2.45, 6.2], fov: 48, near: 0.1, far: 90 }}
    gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
    onCreated={({ gl, scene }) => {
      gl.setClearColor('#080d15', 1);
      gl.shadowMap.type = THREE.PCFSoftShadowMap;
      scene.fog = new THREE.Fog('#090f19', 12, 34);
    }}
  >
    <color attach="background" args={['#080d15']} />
    <ambientLight intensity={0.46} color="#a8bad4" />
    <hemisphereLight args={['#dbe5ff', '#1b1b24', 0.8]} />
    <directionalLight position={[3, 9, 5]} intensity={2.1} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} />
    <spotLight position={[-5, 9, -2]} angle={0.5} penumbra={0.78} intensity={155} color="#d8e7ff" castShadow distance={28} decay={2} />
    <spotLight position={[5, 9, 2]} angle={0.52} penumbra={0.8} intensity={115} color="#ffc49a" distance={28} decay={2} />
    <pointLight position={[0, 5, -7]} intensity={28} color="#d24a63" distance={17} />
    <pointLight position={[0, 4.4, 7]} intensity={20} color="#426fbe" distance={13} />
    <Environment preset="warehouse" environmentIntensity={0.3} />
    <RingEnvironment />
    <ContactShadows position={[0, 0.17, 0]} opacity={0.48} scale={14} blur={2.6} far={7} resolution={512} color="#04070c" />
<group position={[0, 0, 0]}><BoxingWorld mode={mode} /></group>
  </Canvas>;
}
