'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { FighterRuntime } from './types';

type Props = { runtime: FighterRuntime; color: string; accent: string; name: string };

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => { const t = clamp01(value); return t * t * (3 - 2 * t); };
const strike = (elapsed: number, start: number, peak: number, end: number) =>
  smooth((elapsed - start) / (peak - start)) * (1 - smooth((elapsed - peak) / (end - peak)));

function Glove({ color, scale = 1 }: { color: string; scale?: number }) {
  return <group scale={scale}>
    <mesh castShadow position={[0, -0.08, -0.02]} scale={[1, 1.06, 0.88]}>
      <sphereGeometry args={[0.145, 28, 22]} />
      <meshPhysicalMaterial color={color} roughness={0.3} metalness={0.08} clearcoat={0.7} clearcoatRoughness={0.24} />
    </mesh>
    <mesh castShadow position={[0, -0.19, 0.005]} scale={[0.72, 0.5, 0.76]}>
      <sphereGeometry args={[0.115, 20, 16]} />
      <meshPhysicalMaterial color="#f2e9dc" roughness={0.55} />
    </mesh>
    <mesh position={[0, -0.13, 0.095]} rotation={[0.25, 0, 0]} scale={[0.085, 0.045, 0.014]}>
      <sphereGeometry args={[1, 20, 12]} />
      <meshStandardMaterial color="#ffffff" roughness={0.42} />
    </mesh>
  </group>;
}

function Boot({ color }: { color: string }) {
  return <group>
    <mesh castShadow position={[0, -0.02, -0.075]} scale={[0.145, 0.105, 0.235]}>
      <sphereGeometry args={[1, 24, 18]} />
      <meshStandardMaterial color={color} roughness={0.48} />
    </mesh>
    <mesh position={[0, -0.085, -0.06]} scale={[0.148, 0.035, 0.24]}>
      <sphereGeometry args={[1, 20, 12]} />
      <meshStandardMaterial color="#151921" roughness={0.8} />
    </mesh>
    <mesh position={[0, 0.02, -0.08]} scale={[0.095, 0.016, 0.013]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#d8d8d2" metalness={0.25} roughness={0.35} />
    </mesh>
  </group>;
}

export function FighterModel({ runtime, color, accent, name }: Props) {
  const root = useRef<THREE.Group>(null);
  const pelvis = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const lShoulder = useRef<THREE.Group>(null);
  const rShoulder = useRef<THREE.Group>(null);
  const lForearm = useRef<THREE.Group>(null);
  const rForearm = useRef<THREE.Group>(null);
  const lHip = useRef<THREE.Group>(null);
  const rHip = useRef<THREE.Group>(null);
  const lShin = useRef<THREE.Group>(null);
  const rShin = useRef<THREE.Group>(null);
  const aura = useRef<THREE.Mesh>(null);
  const skin = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: name === 'NIGHTFALL' ? '#a97763' : '#c58d70',
    roughness: 0.58, metalness: 0, clearcoat: 0.12,
  }), [name]);
  const suit = useMemo(() => new THREE.MeshStandardMaterial({ color: name === 'NIGHTFALL' ? '#141b2b' : '#171d26', roughness: 0.74 }), [name]);

  useFrame(({ clock }) => {
    if (!root.current) return;
    const now = clock.elapsedTime;
    const t = runtime.action ? Math.max(0, now - runtime.actionStart) : 0;
    const active = runtime.action ? 1 - smooth((t - (runtime.action === 'jab' ? 0.34 : runtime.action === 'cross' ? 0.44 : 0.72)) / 0.16) : 0;
    const bob = Math.sin(now * (runtime.moveStrength > 0.1 ? 12 : 3.2) + (runtime.id === 'opponent' ? 1 : 0)) * (runtime.moveStrength > 0.1 ? 0.035 : 0.014);
    root.current.position.set(runtime.x, 0.15 + bob, runtime.z);
    root.current.rotation.y = runtime.yaw;
    const jab = runtime.action === 'jab' ? strike(t, 0.02, 0.14, 0.36) : 0;
    const cross = runtime.action === 'cross' ? strike(t, 0.05, 0.22, 0.48) : 0;
    const high = runtime.action === 'highKick' ? strike(t, 0.08, 0.37, 0.78) : 0;
    const low = runtime.action === 'lowKick' ? strike(t, 0.06, 0.3, 0.7) : 0;
    const gait = runtime.moveStrength * Math.sin(now * 12) * 0.42;
    const recoil = now < runtime.stunUntil ? Math.sin((runtime.stunUntil - now) * 32) * 0.18 : 0;
    if (pelvis.current) {
      pelvis.current.rotation.y = Math.sin(now * 3.1) * 0.025 + cross * 0.18 - recoil * 0.3;
      pelvis.current.rotation.x = -0.045 - high * 0.12;
    }
    if (torso.current) {
      torso.current.rotation.x = 0.035 + cross * 0.16 + jab * 0.04 - high * 0.2 + recoil;
      torso.current.rotation.y = cross * (runtime.id === 'player' ? -0.55 : 0.55) + Math.sin(now * 2) * 0.025;
      torso.current.rotation.z = Math.sin(now * 2.7) * 0.018;
    }
    if (head.current) {
      head.current.rotation.x = -0.08 + high * 0.12 + recoil * 0.7;
      head.current.rotation.y = Math.sin(now * 1.7) * 0.04 - cross * 0.16;
      head.current.rotation.z = recoil * 0.45;
    }
    if (lShoulder.current) {
      lShoulder.current.rotation.set(0.86 + jab * 0.62 - gait * 0.4, 0.05, 0.1 + gait * 0.22);
    }
    if (rShoulder.current) {
      rShoulder.current.rotation.set(0.82 + cross * 0.65 - gait * 0.42, 0.06 - cross * 0.22, -0.1 - gait * 0.22);
    }
    if (lForearm.current) lForearm.current.rotation.x = 0.58 - jab * 0.42;
    if (rForearm.current) rForearm.current.rotation.x = 0.56 - cross * 0.45;
    if (lHip.current) lHip.current.rotation.set(gait * 0.8 + low * 0.22, 0, -0.025 + gait * 0.06);
    if (rHip.current) rHip.current.rotation.set(-gait * 0.8 + high * 1.38 + low * 0.94, 0, 0.025 - gait * 0.06);
    if (lShin.current) lShin.current.rotation.x = Math.max(0, gait * -0.7) + low * 0.45;
    if (rShin.current) rShin.current.rotation.x = -high * 1.18 - low * 0.65;
    if (aura.current) {
      const opacity = 0.08 + active * 0.14;
      const material = aura.current.material as THREE.MeshBasicMaterial;
      material.opacity = opacity;
      aura.current.visible = active > 0.06;
    }
  });

  return <group ref={root} scale={0.92}>
    <mesh ref={aura} position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.48, 0.54, 48]} />
      <meshBasicMaterial color={accent} transparent opacity={0.12} depthWrite={false} />
    </mesh>

    {/* R15 lower torso and compression shorts */}
    <group ref={pelvis} position={[0, 0.92, 0]}>
      <mesh castShadow receiveShadow scale={[1.05, 0.72, 0.78]}>
        <capsuleGeometry args={[0.245, 0.16, 8, 24]} />
        <primitive object={skin} attach="material" />
      </mesh>
      <mesh castShadow position={[0, -0.11, 0]} scale={[1.05, 0.58, 0.92]}>
        <capsuleGeometry args={[0.245, 0.18, 6, 20]} />
        <primitive object={suit} attach="material" />
      </mesh>
      <mesh position={[0, -0.015, 0.006]} scale={[0.25, 0.025, 0.205]}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial color={accent} metalness={0.3} roughness={0.45} />
      </mesh>
    </group>

    {/* Sculpted upper torso, clavicles and neck */}
    <group ref={torso} position={[0, 1.18, 0]}>
      <mesh castShadow receiveShadow position={[0, 0.23, 0]} scale={[1.0, 1.13, 0.76]}>
        <capsuleGeometry args={[0.285, 0.34, 8, 28]} />
        <primitive object={skin} attach="material" />
      </mesh>
      <mesh castShadow position={[0, 0.22, -0.008]} scale={[0.96, 0.77, 0.82]}>
        <sphereGeometry args={[0.29, 28, 20]} />
        <meshStandardMaterial color={name === 'NIGHTFALL' ? '#1c2637' : '#202833'} roughness={0.82} />
      </mesh>
      <mesh castShadow position={[0, 0.5, 0.01]} scale={[0.25, 0.25, 0.23]}>
        <sphereGeometry args={[1, 22, 18]} /><primitive object={skin} attach="material" />
      </mesh>
      <group position={[0, 0.56, 0]}>
        <mesh castShadow scale={[0.105, 0.16, 0.105]}>
          <capsuleGeometry args={[0.7, 0.12, 5, 16]} /><primitive object={skin} attach="material" />
        </mesh>
      </group>
      <mesh castShadow position={[0, 0.7, 0]} scale={[0.82, 0.82, 0.76]}>
        <sphereGeometry args={[0.205, 32, 24]} />
        <meshPhysicalMaterial color={name === 'NIGHTFALL' ? '#b9876f' : '#d19b7b'} roughness={0.57} clearcoat={0.18} />
      </mesh>
      <mesh position={[0, 0.74, -0.135]} scale={[0.12, 0.035, 0.025]}>
        <sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial color="#342a2c" roughness={0.6} />
      </mesh>
      <mesh castShadow position={[0, 0.85, 0]} scale={[0.217, 0.055, 0.205]}>
        <sphereGeometry args={[1, 28, 16]} /><meshStandardMaterial color={accent} metalness={0.32} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.82, -0.18]} scale={[0.12, 0.018, 0.014]}>
        <sphereGeometry args={[1, 18, 10]} /><meshStandardMaterial color="#e8e5d8" roughness={0.32} />
      </mesh>
      <mesh castShadow position={[-0.19, 0.82, -0.01]} scale={[0.047, 0.072, 0.058]}>
        <sphereGeometry args={[1, 20, 16]} /><primitive object={skin} attach="material" />
      </mesh>
      <mesh castShadow position={[0.19, 0.82, -0.01]} scale={[0.047, 0.072, 0.058]}>
        <sphereGeometry args={[1, 20, 16]} /><primitive object={skin} attach="material" />
      </mesh>

      {/* Shoulder caps and R15 arms */}
      <group position={[-0.345, 0.4, 0]}>
        <mesh castShadow scale={[0.155, 0.17, 0.16]}><sphereGeometry args={[1, 24, 20]} /><primitive object={skin} attach="material" /></mesh>
        <group ref={lShoulder}>
          <mesh castShadow position={[0, -0.23, 0]} scale={[0.88, 1.03, 0.9]}>
            <capsuleGeometry args={[0.105, 0.3, 7, 20]} /><primitive object={skin} attach="material" />
          </mesh>
          <group ref={lForearm} position={[0, -0.43, 0]}>
            <mesh castShadow position={[0, -0.19, 0]} scale={[0.85, 1.05, 0.86]}>
              <capsuleGeometry args={[0.092, 0.28, 7, 20]} /><primitive object={skin} attach="material" />
            </mesh>
            <group position={[0, -0.43, -0.015]}><Glove color={color} /></group>
          </group>
        </group>
      </group>
      <group position={[0.345, 0.4, 0]}>
        <mesh castShadow scale={[0.155, 0.17, 0.16]}><sphereGeometry args={[1, 24, 20]} /><primitive object={skin} attach="material" /></mesh>
        <group ref={rShoulder}>
          <mesh castShadow position={[0, -0.23, 0]} scale={[0.88, 1.03, 0.9]}>
            <capsuleGeometry args={[0.105, 0.3, 7, 20]} /><primitive object={skin} attach="material" />
          </mesh>
          <group ref={rForearm} position={[0, -0.43, 0]}>
            <mesh castShadow position={[0, -0.19, 0]} scale={[0.85, 1.05, 0.86]}>
              <capsuleGeometry args={[0.092, 0.28, 7, 20]} /><primitive object={skin} attach="material" />
            </mesh>
            <group position={[0, -0.43, -0.015]}><Glove color={color} /></group>
          </group>
        </group>
      </group>
    </group>

    {/* Sculpted legs, knees, shin pads and boxing boots */}
    <group position={[-0.17, 0.84, 0]}>
      <group ref={lHip}>
        <mesh castShadow position={[0, -0.26, 0]} scale={[1, 1.12, 0.9]}>
          <capsuleGeometry args={[0.13, 0.34, 8, 22]} /><primitive object={skin} attach="material" />
        </mesh>
        <group ref={lShin} position={[0, -0.45, 0]}>
          <mesh castShadow position={[0, -0.18, 0]} scale={[0.82, 1.15, 0.84]}>
            <capsuleGeometry args={[0.105, 0.22, 8, 20]} /><primitive object={skin} attach="material" />
          </mesh>
          <mesh position={[0, -0.18, 0.075]} scale={[0.095, 0.16, 0.045]}><sphereGeometry args={[1, 20, 16]} /><meshStandardMaterial color={accent} roughness={0.55} /></mesh>
          <group position={[0, -0.25, 0]}><Boot color={color} /></group>
        </group>
      </group>
    </group>
    <group position={[0.17, 0.84, 0]}>
      <group ref={rHip}>
        <mesh castShadow position={[0, -0.26, 0]} scale={[1, 1.12, 0.9]}>
          <capsuleGeometry args={[0.13, 0.34, 8, 22]} /><primitive object={skin} attach="material" />
        </mesh>
        <group ref={rShin} position={[0, -0.51, 0]}>
          <mesh castShadow position={[0, -0.23, 0]} scale={[0.82, 1.15, 0.84]}>
            <capsuleGeometry args={[0.105, 0.34, 8, 20]} /><primitive object={skin} attach="material" />
          </mesh>
          <mesh position={[0, -0.24, 0.075]} scale={[0.095, 0.16, 0.045]}><sphereGeometry args={[1, 20, 16]} /><meshStandardMaterial color={accent} roughness={0.55} /></mesh>
          <group position={[0, -0.47, 0]}><Boot color={color} /></group>
        </group>
      </group>
    </group>

    <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[0.43, 32]} /><meshBasicMaterial color={accent} transparent opacity={0.06} depthWrite={false} />
    </mesh>
  </group>;
}
