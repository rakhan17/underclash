'use client';

import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CHILDREN, JOINT_BY_ID, JOINTS, type JointId } from '@/utils/rig/rig';
import { evaluateJoint } from '@/utils/animation/interpolate';
import { useStudioStore } from '@/store/useStudioStore';

export const jointObjects = new Map<JointId, THREE.Group>();

const materials: Record<string, { metalness: number; roughness: number; color: string }> = {
  titanium: { color: '#bbc5d2', metalness: 0.82, roughness: 0.28 },
  ceramic: { color: '#e7e8ed', metalness: 0.2, roughness: 0.22 },
  obsidian: { color: '#222a37', metalness: 0.75, roughness: 0.2 },
  copper: { color: '#b87951', metalness: 0.76, roughness: 0.31 },
};

function JointGeometry({ id, segment, side, selected, onSelect }: {
  id: JointId; segment: string; side?: 'left' | 'right'; selected: boolean; onSelect: (id: JointId) => void;
}) {
  const materialName = useStudioStore((state) => state.material);
  const palette = materials[materialName] ?? materials.titanium;
  const accent = selected ? '#e1ff72' : '#697b91';
  const armSign = side === 'left' ? -1 : 1;
  const limb = segment === 'arm' || segment === 'forearm';
  const leg = segment === 'thigh' || segment === 'shin';
  return (
    <group onClick={(event) => { event.stopPropagation(); onSelect(id); }}>
      {segment !== 'none' && segment !== 'hand' && segment !== 'head' && segment !== 'neck' && (
        <mesh position={limb ? [armSign * 0.12, 0, 0] : [0, leg ? -0.15 : 0.13, 0]} rotation={limb ? [0, 0, Math.PI / 2] : [0, 0, 0]} castShadow receiveShadow>
          <capsuleGeometry args={[limb ? 0.065 : leg ? 0.085 : 0.125, limb ? 0.2 : leg ? 0.25 : 0.22, 5, 10]} />
          <meshStandardMaterial color={palette.color} metalness={palette.metalness} roughness={palette.roughness} />
        </mesh>
      )}
      {segment === 'head' && <mesh position={[0, 0.02, 0]} castShadow><sphereGeometry args={[0.16, 32, 24]} /><meshStandardMaterial color={palette.color} metalness={palette.metalness} roughness={palette.roughness} /></mesh>}
      {segment === 'neck' && <mesh position={[0, 0.04, 0]} castShadow><cylinderGeometry args={[0.065, 0.075, 0.16, 16]} /><meshStandardMaterial color={palette.color} metalness={palette.metalness} roughness={palette.roughness} /></mesh>}
      {(segment === 'hand' || segment === 'foot') && <mesh position={segment === 'hand' ? [armSign * 0.07, 0, 0] : [0, -0.02, 0.07]} castShadow><boxGeometry args={segment === 'hand' ? [0.14, 0.09, 0.1] : [0.12, 0.08, 0.2]} /><meshStandardMaterial color={palette.color} metalness={palette.metalness} roughness={palette.roughness} /></mesh>}
      <mesh castShadow>
        <sphereGeometry args={[selected ? 0.095 : 0.075, 20, 16]} />
        <meshStandardMaterial color={accent} metalness={0.72} roughness={0.2} emissive={selected ? '#536b19' : '#000000'} emissiveIntensity={selected ? 0.45 : 0} />
      </mesh>
      {id === 'head' && (
        <group position={[0, 0.02, 0]}>
          <mesh position={[0, 0, 0.145]}><boxGeometry args={[0.2, 0.045, 0.035]} /><meshStandardMaterial color="#a9c9d5" emissive="#315b68" emissiveIntensity={0.5} metalness={0.7} roughness={0.18} /></mesh>
          <mesh position={[0, -0.055, 0.105]} rotation={[0.22, 0, 0]}><boxGeometry args={[0.12, 0.018, 0.07]} /><meshStandardMaterial color="#303d4d" metalness={0.7} /></mesh>
        </group>
      )}
    </group>
  );
}

function JointNode({ id, selectedJoint, onSelect }: { id: JointId; selectedJoint: JointId; onSelect: (id: JointId) => void }) {
  const definition = JOINT_BY_ID[id];
  const groupRef = useRef<THREE.Group>(null);
  const children = CHILDREN[id] ?? [];
  useEffect(() => {
    const current = groupRef.current;
    if (!current) return;
    jointObjects.set(id, current);
    return () => { jointObjects.delete(id); };
  }, [id]);
  return (
    <group ref={groupRef} position={definition.position}>
      <JointGeometry id={id} segment={definition.segment} side={definition.side} selected={selectedJoint === id} onSelect={onSelect} />
      {children.map((child) => <JointNode key={child} id={child} selectedJoint={selectedJoint} onSelect={onSelect} />)}
    </group>
  );
}

export function Rig() {
  const selectedJoint = useStudioStore((state) => state.selectedJoint);
  const selectJoint = useStudioStore((state) => state.selectJoint);
  const lastTime = useRef(-1);
  const lastSelectedJoint = useRef<JointId | null>(null);
  const lastKeyframes = useRef(useStudioStore.getState().keyframes);
  const root = JOINTS.find((joint) => joint.parent === null)?.id ?? 'pelvis';

  useFrame(({ clock }) => {
    const state = useStudioStore.getState();
    const samePoseTick = Math.abs(state.currentTime - lastTime.current) < 0.0001
      && state.selectedJoint === lastSelectedJoint.current
      && state.keyframes === lastKeyframes.current;
    JOINTS.forEach(({ id }) => {
      if (id === state.selectedJoint && !state.orbitEnabled) return;
      const object = jointObjects.get(id);
      if (!object) return;
      const pose = id === state.selectedJoint && samePoseTick
        ? state.poses[id]
        : evaluateJoint(id, state.currentTime, state.keyframes, state.poses[id]);
      object.position.set(...pose.position);
      object.rotation.set(...pose.rotation, 'XYZ');
      if (state.keyframes.length === 0 && !state.playing) {
        const sway = Math.sin(clock.elapsedTime * 0.72) * 0.018;
        if (id === 'head') object.rotation.y += sway * 1.6;
        if (id === 'spine') object.rotation.y += sway * 0.45;
      }
    });
    lastTime.current = state.currentTime;
    lastSelectedJoint.current = state.selectedJoint;
    lastKeyframes.current = state.keyframes;
  });

  return (
    <group>
      <JointNode id={root} selectedJoint={selectedJoint} onSelect={selectJoint} />
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.72, 48]} /><meshStandardMaterial color="#59697c" roughness={0.88} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.74, 0.755, 64]} /><meshBasicMaterial color="#d3f77d" transparent opacity={0.65} />
      </mesh>
    </group>
  );
}
