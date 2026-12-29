import * as THREE from 'three';
import type { CurvePreset, Keyframe, JointPose } from '@/store/useStudioStore';
import type { JointId } from '@/utils/rig/rig';

export function easeProgress(value: number, curve: CurvePreset): number {
  const t = Math.max(0, Math.min(1, value));
  switch (curve) {
    case 'easeIn': return t * t * t;
    case 'easeOut': return 1 - Math.pow(1 - t, 3);
    case 'easeInOut': return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case 'bounce': return t < 0.5 ? 4 * t * t * (1 - t) * 1.8 : 1 - Math.pow(1 - t, 2) * Math.cos(t * Math.PI * 5) * 0.16;
    case 'stepped': return t < 1 ? 0 : 1;
    case 'linear': return t;
    case 'custom': return t;
    default: return t;
  }
}

export function evaluateJoint(joint: JointId, time: number, keyframes: Keyframe[], fallback: JointPose): JointPose {
  const frames = keyframes.filter((frame) => frame.joint === joint).sort((a, b) => a.time - b.time);
  if (frames.length === 0) return fallback;
  if (time <= frames[0].time) return { position: [...frames[0].position], rotation: [...frames[0].rotation] };
  if (time >= frames[frames.length - 1].time) {
    const last = frames[frames.length - 1]; return { position: [...last.position], rotation: [...last.rotation] };
  }
  const rightIndex = frames.findIndex((frame) => frame.time >= time);
  const a = frames[rightIndex - 1]; const b = frames[rightIndex];
  const rawProgress = (time - a.time) / Math.max(0.0001, b.time - a.time);
  const t = a.curve === 'custom' && a.handles ? cubicBezierProgress(rawProgress, a.handles) : easeProgress(rawProgress, a.curve);
  const qa = new THREE.Quaternion().setFromEuler(new THREE.Euler(a.rotation[0], a.rotation[1], a.rotation[2], 'XYZ'));
  const qb = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.rotation[0], b.rotation[1], b.rotation[2], 'XYZ'));
  const q = qa.slerp(qb, t);
  const euler = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return {
    position: a.position.map((value, index) => THREE.MathUtils.lerp(value, b.position[index], t)) as [number, number, number],
    rotation: [euler.x, euler.y, euler.z],
  };
}

function cubicBezierProgress(x: number, handles: [[number, number], [number, number]]): number {
  const [p1, p2] = handles;
  const cubic = (t: number, a: number, b: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  let low = 0; let high = 1; let parameter = Math.max(0, Math.min(1, x));
  for (let i = 0; i < 18; i += 1) {
    const current = cubic(parameter, p1[0], p2[0]);
    if (Math.abs(current - x) < 0.0005) break;
    if (current < x) low = parameter; else high = parameter;
    parameter = (low + high) / 2;
  }
  return cubic(parameter, p1[1], p2[1]);
}
