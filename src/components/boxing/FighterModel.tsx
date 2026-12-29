'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { FighterRuntime } from './types';

type Props = { runtime: FighterRuntime; color: string; accent: string; name: string };

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

function track(progress: number, points: [number, number][]) {
  const p = clamp01(progress);
  for (let i = 1; i < points.length; i += 1) {
    const [end, value] = points[i];
    const [start, previous] = points[i - 1];
    if (p <= end) {
      const local = smooth((p - start) / Math.max(0.0001, end - start));
      return THREE.MathUtils.lerp(previous, value, local);
    }
  }
  return points[points.length - 1][1];
}

function Glove({ color }: { color: string }) {
  return <group>
    <mesh castShadow position={[0, -0.035, -0.025]} scale={[1, 1.08, 0.9]}>
      <sphereGeometry args={[0.125, 28, 22]} />
      <meshPhysicalMaterial color={color} roughness={0.28} metalness={0.06} clearcoat={0.8} clearcoatRoughness={0.2} />
    </mesh>
    <mesh castShadow position={[0, -0.125, 0.005]} scale={[0.78, 0.43, 0.78]}>
      <sphereGeometry args={[0.105, 22, 16]} />
      <meshStandardMaterial color="#eee7df" roughness={0.52} />
    </mesh>
    <mesh position={[0, -0.06, 0.088]} scale={[0.068, 0.026, 0.012]}>
      <sphereGeometry args={[1, 20, 12]} />
      <meshStandardMaterial color="#ffffff" roughness={0.35} />
    </mesh>
  </group>;
}

function Boot({ color }: { color: string }) {
  return <group>
    <mesh castShadow position={[0, -0.025, -0.075]} scale={[0.115, 0.085, 0.19]}>
      <sphereGeometry args={[1, 24, 18]} />
      <meshStandardMaterial color={color} roughness={0.44} />
    </mesh>
    <mesh position={[0, -0.085, -0.065]} scale={[0.12, 0.025, 0.195]}>
      <sphereGeometry args={[1, 20, 12]} />
      <meshStandardMaterial color="#10151d" roughness={0.8} />
    </mesh>
    <mesh position={[0, 0.015, -0.08]} scale={[0.075, 0.012, 0.012]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#d7d9dc" metalness={0.2} roughness={0.4} />
    </mesh>
  </group>;
}

export function FighterModel({ runtime, color, accent, name }: Props) {
  const root = useRef<THREE.Group>(null);
  const pelvis = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftShoulder = useRef<THREE.Group>(null);
  const rightShoulder = useRef<THREE.Group>(null);
  const leftElbow = useRef<THREE.Group>(null);
  const rightElbow = useRef<THREE.Group>(null);
  const leftHip = useRef<THREE.Group>(null);
  const rightHip = useRef<THREE.Group>(null);
  const leftKnee = useRef<THREE.Group>(null);
  const rightKnee = useRef<THREE.Group>(null);
  const leftFoot = useRef<THREE.Group>(null);
  const rightFoot = useRef<THREE.Group>(null);
  const aura = useRef<THREE.Mesh>(null);

  const skinColor = name === 'NIGHTFALL' ? '#986d5d' : '#bd896e';
  const skin = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: skinColor,
    roughness: 0.62,
    metalness: 0,
    clearcoat: 0.08,
  }), [skinColor]);
  const skinLight = useMemo(() => new THREE.MeshStandardMaterial({
    color: name === 'NIGHTFALL' ? '#a77b68' : '#ca9679',
    roughness: 0.6,
  }), [name]);
  const shorts = useMemo(() => new THREE.MeshStandardMaterial({
    color: name === 'NIGHTFALL' ? '#111a27' : '#171c27',
    roughness: 0.78,
  }), [name]);

  useFrame(({ clock }) => {
    if (!root.current) return;
    const now = clock.elapsedTime;
    const actionDuration = runtime.action === 'jab' ? 0.38
      : runtime.action === 'cross' ? 0.5
      : runtime.action === 'highKick' ? 0.86 : 0.78;
    const progress = runtime.action ? clamp01((now - runtime.actionStart) / actionDuration) : 0;
    const jab = runtime.action === 'jab' ? track(progress, [[0, 0], [0.16, -0.18], [0.4, 1], [0.59, 0.9], [0.84, 0.12], [1, 0]]) : 0;
    const cross = runtime.action === 'cross' ? track(progress, [[0, 0], [0.18, -0.2], [0.43, 1], [0.62, 0.92], [0.86, 0.08], [1, 0]]) : 0;
    const highKick = runtime.action === 'highKick' ? track(progress, [[0, 0], [0.2, 0.18], [0.39, 1], [0.59, 0.94], [0.82, 0.28], [1, 0]]) : 0;
    const lowKick = runtime.action === 'lowKick' ? track(progress, [[0, 0], [0.18, 0.16], [0.42, 1], [0.62, 0.9], [0.84, 0.18], [1, 0]]) : 0;

    const moving = clamp01(runtime.moveStrength);
    const gaitPhase = now * 8.8;
    const leftStep = Math.sin(gaitPhase) * moving;
    const rightStep = Math.sin(gaitPhase + Math.PI) * moving;
    const bounce = moving * (0.025 + Math.abs(Math.sin(gaitPhase * 2)) * 0.035);
    const hitReact = now < runtime.stunUntil
      ? Math.sin((runtime.stunUntil - now) * 29) * 0.22
      : 0;

    root.current.position.set(runtime.x, 0.035 + bounce, runtime.z);
    root.current.rotation.y = -runtime.yaw;
    root.current.rotation.z = moving * Math.sin(gaitPhase) * 0.012;

    if (pelvis.current) {
      pelvis.current.rotation.y = cross * 0.32 - jab * 0.12 + Math.sin(gaitPhase) * moving * 0.035;
      pelvis.current.rotation.z = (leftStep - rightStep) * 0.035;
      pelvis.current.position.y = 0.91 + bounce * 0.25;
    }
    if (torso.current) {
      torso.current.rotation.x = -0.035 - moving * 0.075 + highKick * 0.34 + lowKick * 0.22 + hitReact;
      torso.current.rotation.y = cross * 0.48 - jab * 0.13;
      torso.current.rotation.z = (leftStep - rightStep) * moving * 0.025 - highKick * 0.12;
    }
    if (head.current) {
      head.current.rotation.x = -0.035 + hitReact * 0.65 - highKick * 0.08;
      head.current.rotation.y = Math.sin(now * 1.8) * 0.025 - cross * 0.1;
      head.current.rotation.z = -hitReact * 0.28;
    }

    const leftPunch = jab;
    const rightPunch = cross;
    if (leftShoulder.current) {
      leftShoulder.current.rotation.set(
        0.72 + leftStep * 0.43 + leftPunch * 0.82 - rightStep * 0.12,
        0.02,
        0.12 + leftStep * 0.08,
      );
    }
    if (rightShoulder.current) {
      rightShoulder.current.rotation.set(
        0.72 + rightStep * 0.43 + rightPunch * 0.86 - leftStep * 0.12 + highKick * 0.12,
        0.02 - rightPunch * 0.12,
        -0.12 - rightStep * 0.08,
      );
    }
    if (leftElbow.current) leftElbow.current.rotation.x = 0.58 - leftPunch * 0.48 + Math.max(0, -leftStep) * 0.16;
    if (rightElbow.current) rightElbow.current.rotation.x = 0.58 - rightPunch * 0.5 + Math.max(0, -rightStep) * 0.16;

    if (leftHip.current) {
      leftHip.current.rotation.set(leftStep * 0.62 + lowKick * 1.08, 0, -0.025 + leftStep * 0.045);
    }
    if (rightHip.current) {
      rightHip.current.rotation.set(rightStep * 0.62 + highKick * 1.72 + lowKick * 0.18, 0, 0.025 - rightStep * 0.045);
    }
    if (leftKnee.current) {
      leftKnee.current.rotation.x = Math.max(0, -leftStep) * 0.62 - lowKick * 0.42;
    }
    if (rightKnee.current) {
      rightKnee.current.rotation.x = Math.max(0, -rightStep) * 0.62 + highKick * 0.38 - lowKick * 0.12;
    }
    if (leftFoot.current) leftFoot.current.rotation.x = Math.max(0, leftStep) * -0.22 + lowKick * 0.22;
    if (rightFoot.current) rightFoot.current.rotation.x = Math.max(0, rightStep) * -0.22 - highKick * 0.18;

    if (aura.current) {
      const active = Math.max(jab, cross, highKick, lowKick);
      const material = aura.current.material as THREE.MeshBasicMaterial;
      material.opacity = 0.055 + active * 0.12;
      aura.current.visible = active > 0.05;
    }
  });

  return <group ref={root}>
    <mesh ref={aura} position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.43, 0.48, 48]} />
      <meshBasicMaterial color={accent} transparent opacity={0.1} depthWrite={false} />
    </mesh>

    {/* Compact hips and fitted boxing trunks. */}
    <group ref={pelvis} position={[0, 0.91, 0]}>
      <mesh castShadow receiveShadow scale={[1.04, 0.84, 0.88]}>
        <sphereGeometry args={[0.205, 28, 20]} />
        <primitive object={skin} attach="material" />
      </mesh>
      <mesh castShadow position={[0, -0.045, 0]} scale={[1.12, 0.78, 0.96]}>
        <sphereGeometry args={[0.205, 28, 20]} />
        <primitive object={shorts} attach="material" />
      </mesh>
      <mesh position={[0, 0.095, 0]} scale={[0.218, 0.027, 0.17]}>
        <cylinderGeometry args={[1, 1, 1, 28]} />
        <meshStandardMaterial color={accent} metalness={0.18} roughness={0.48} />
      </mesh>
      <mesh position={[0, -0.02, -0.17]} scale={[0.08, 0.025, 0.012]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#e5e4df" roughness={0.45} />
      </mesh>
    </group>

    {/* Lean chest, tapered waist and defined shoulders. */}
    <group ref={torso} position={[0, 1.02, 0]}>
      <mesh castShadow receiveShadow position={[0, 0.27, 0]} scale={[1.28, 1.02, 0.84]}>
        <capsuleGeometry args={[0.205, 0.34, 10, 26]} />
        <primitive object={skin} attach="material" />
      </mesh>
      <mesh castShadow position={[-0.125, 0.34, -0.105]} scale={[0.145, 0.13, 0.075]}>
        <sphereGeometry args={[1, 24, 18]} />
        <primitive object={skinLight} attach="material" />
      </mesh>
      <mesh castShadow position={[0.125, 0.34, -0.105]} scale={[0.145, 0.13, 0.075]}>
        <sphereGeometry args={[1, 24, 18]} />
        <primitive object={skinLight} attach="material" />
      </mesh>
      <mesh castShadow position={[0, 0.02, -0.085]} scale={[0.19, 0.19, 0.105]}>
        <sphereGeometry args={[1, 24, 18]} />
        <primitive object={skin} attach="material" />
      </mesh>

      <mesh castShadow position={[0, 0.61, 0]}>
        <capsuleGeometry args={[0.075, 0.11, 6, 16]} />
        <primitive object={skin} attach="material" />
      </mesh>
      <group ref={head} position={[0, 0.82, -0.005]}>
        <mesh castShadow scale={[0.145, 0.18, 0.145]}>
          <sphereGeometry args={[1, 32, 24]} />
          <meshPhysicalMaterial color={name === 'NIGHTFALL' ? '#a77a67' : '#c79276'} roughness={0.58} clearcoat={0.12} />
        </mesh>
        <mesh castShadow position={[0, 0.105, 0.015]} scale={[0.15, 0.09, 0.15]}>
          <sphereGeometry args={[1, 24, 18]} />
          <meshStandardMaterial color={name === 'NIGHTFALL' ? '#16191f' : '#201d20'} roughness={0.88} />
        </mesh>
        <mesh position={[-0.052, 0.018, -0.132]} scale={[0.024, 0.012, 0.012]}>
          <sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color="#171a20" roughness={0.5} />
        </mesh>
        <mesh position={[0.052, 0.018, -0.132]} scale={[0.024, 0.012, 0.012]}>
          <sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color="#171a20" roughness={0.5} />
        </mesh>
        <mesh position={[-0.052, 0.042, -0.13]} rotation={[0, 0, -0.16]} scale={[0.031, 0.009, 0.01]}>
          <boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#30251f" roughness={0.7} />
        </mesh>
        <mesh position={[0.052, 0.042, -0.13]} rotation={[0, 0, 0.16]} scale={[0.031, 0.009, 0.01]}>
          <boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#30251f" roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.018, -0.147]} scale={[0.018, 0.032, 0.018]}>
          <sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#a97762" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.073, -0.134]} scale={[0.045, 0.009, 0.008]}>
          <sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color="#523632" roughness={0.68} />
        </mesh>
        <mesh position={[-0.148, -0.005, 0.005]} scale={[0.035, 0.052, 0.035]}>
          <sphereGeometry args={[1, 18, 14]} /><primitive object={skin} attach="material" />
        </mesh>
        <mesh position={[0.148, -0.005, 0.005]} scale={[0.035, 0.052, 0.035]}>
          <sphereGeometry args={[1, 18, 14]} /><primitive object={skin} attach="material" />
        </mesh>
      </group>

      {/* Separate shoulder, upper-arm and forearm joints. */}
      <group position={[-0.305, 0.52, 0]}>
        <mesh castShadow scale={[0.125, 0.13, 0.125]}>
          <sphereGeometry args={[1, 24, 18]} /><primitive object={skinLight} attach="material" />
        </mesh>
        <group ref={leftShoulder}>
          <mesh castShadow position={[0, -0.135, 0]}>
            <capsuleGeometry args={[0.073, 0.16, 7, 18]} /><primitive object={skin} attach="material" />
          </mesh>
          <group ref={leftElbow} position={[0, -0.2, 0]}>
            <mesh castShadow position={[0, 0.055, -0.06]} scale={[0.92, 1, 0.9]}>
              <capsuleGeometry args={[0.066, 0.15, 7, 18]} /><primitive object={skin} attach="material" />
            </mesh>
            <mesh position={[0, 0.14, -0.09]}>
              <cylinderGeometry args={[0.068, 0.068, 0.045, 20]} />
              <meshStandardMaterial color="#e9e7e2" roughness={0.5} />
            </mesh>
            <group position={[0, 0.19, -0.12]}><Glove color={color} /></group>
          </group>
        </group>
      </group>

      <group position={[0.305, 0.52, 0]}>
        <mesh castShadow scale={[0.125, 0.13, 0.125]}>
          <sphereGeometry args={[1, 24, 18]} /><primitive object={skinLight} attach="material" />
        </mesh>
        <group ref={rightShoulder}>
          <mesh castShadow position={[0, -0.135, 0]}>
            <capsuleGeometry args={[0.073, 0.16, 7, 18]} /><primitive object={skin} attach="material" />
          </mesh>
          <group ref={rightElbow} position={[0, -0.265, 0]}>
            <mesh castShadow position={[0, -0.12, 0]} scale={[0.92, 1, 0.9]}>
              <capsuleGeometry args={[0.066, 0.15, 7, 18]} /><primitive object={skin} attach="material" />
            </mesh>
            <mesh position={[0, -0.235, 0]}>
              <cylinderGeometry args={[0.068, 0.068, 0.045, 20]} />
              <meshStandardMaterial color="#e9e7e2" roughness={0.5} />
            </mesh>
            <group position={[0, -0.32, -0.015]}><Glove color={color} /></group>
          </group>
        </group>
      </group>
    </group>

    {/* Long, lean legs with separate knees and ankle pivots. */}
    <group position={[-0.145, 0.87, 0]}>
      <group ref={leftHip}>
        <mesh castShadow position={[0, -0.215, 0]} scale={[1, 1.08, 0.92]}>
          <capsuleGeometry args={[0.092, 0.21, 8, 20]} /><primitive object={skin} attach="material" />
        </mesh>
        <group ref={leftKnee} position={[0, -0.43, 0]}>
          <mesh castShadow position={[0, -0.165, 0]} scale={[0.82, 1.1, 0.86]}>
            <capsuleGeometry args={[0.073, 0.19, 8, 20]} /><primitive object={skin} attach="material" />
          </mesh>
          <mesh position={[0, -0.16, -0.068]} scale={[0.068, 0.15, 0.026]}>
            <sphereGeometry args={[1, 20, 16]} /><meshStandardMaterial color={accent} roughness={0.56} />
          </mesh>
          <group ref={leftFoot} position={[0, -0.34, 0]}><Boot color={color} /></group>
        </group>
      </group>
    </group>

    <group position={[0.145, 0.87, 0]}>
      <group ref={rightHip}>
        <mesh castShadow position={[0, -0.215, 0]} scale={[1, 1.08, 0.92]}>
          <capsuleGeometry args={[0.092, 0.21, 8, 20]} /><primitive object={skin} attach="material" />
        </mesh>
        <group ref={rightKnee} position={[0, -0.43, 0]}>
          <mesh castShadow position={[0, -0.165, 0]} scale={[0.82, 1.1, 0.86]}>
            <capsuleGeometry args={[0.073, 0.19, 8, 20]} /><primitive object={skin} attach="material" />
          </mesh>
          <mesh position={[0, -0.16, -0.068]} scale={[0.068, 0.15, 0.026]}>
            <sphereGeometry args={[1, 20, 16]} /><meshStandardMaterial color={accent} roughness={0.56} />
          </mesh>
          <group ref={rightFoot} position={[0, -0.34, 0]}><Boot color={color} /></group>
        </group>
      </group>
    </group>

    <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[0.39, 32]} />
      <meshBasicMaterial color={accent} transparent opacity={0.045} depthWrite={false} />
    </mesh>
  </group>;
}
