export type JointId =
  | 'pelvis' | 'spine' | 'chest' | 'neck' | 'head'
  | 'leftClavicle' | 'leftUpperArm' | 'leftForearm' | 'leftHand'
  | 'rightClavicle' | 'rightUpperArm' | 'rightForearm' | 'rightHand'
  | 'leftThigh' | 'leftShin' | 'leftFoot'
  | 'rightThigh' | 'rightShin' | 'rightFoot';

export type Vec3Tuple = [number, number, number];
export type JointDefinition = {
  id: JointId;
  label: string;
  parent: JointId | null;
  position: Vec3Tuple;
  segment: 'torso' | 'head' | 'neck' | 'arm' | 'forearm' | 'hand' | 'thigh' | 'shin' | 'foot' | 'none';
  side?: 'left' | 'right';
};

export const JOINTS: JointDefinition[] = [
  { id: 'pelvis', label: 'Root / Pelvis', parent: null, position: [0, 0.95, 0], segment: 'torso' },
  { id: 'spine', label: 'Spine', parent: 'pelvis', position: [0, 0.27, 0], segment: 'torso' },
  { id: 'chest', label: 'Chest', parent: 'spine', position: [0, 0.25, 0], segment: 'torso' },
  { id: 'neck', label: 'Neck', parent: 'chest', position: [0, 0.28, 0], segment: 'neck' },
  { id: 'head', label: 'Head', parent: 'neck', position: [0, 0.17, 0], segment: 'head' },
  { id: 'leftClavicle', label: 'L · Clavicle', parent: 'chest', position: [-0.25, 0.16, 0], segment: 'arm', side: 'left' },
  { id: 'leftUpperArm', label: 'L · Upper arm', parent: 'leftClavicle', position: [-0.22, 0, 0], segment: 'arm', side: 'left' },
  { id: 'leftForearm', label: 'L · Forearm', parent: 'leftUpperArm', position: [-0.26, 0, 0], segment: 'forearm', side: 'left' },
  { id: 'leftHand', label: 'L · Hand', parent: 'leftForearm', position: [-0.23, 0, 0], segment: 'hand', side: 'left' },
  { id: 'rightClavicle', label: 'R · Clavicle', parent: 'chest', position: [0.25, 0.16, 0], segment: 'arm', side: 'right' },
  { id: 'rightUpperArm', label: 'R · Upper arm', parent: 'rightClavicle', position: [0.22, 0, 0], segment: 'arm', side: 'right' },
  { id: 'rightForearm', label: 'R · Forearm', parent: 'rightUpperArm', position: [0.26, 0, 0], segment: 'forearm', side: 'right' },
  { id: 'rightHand', label: 'R · Hand', parent: 'rightForearm', position: [0.23, 0, 0], segment: 'hand', side: 'right' },
  { id: 'leftThigh', label: 'L · Thigh', parent: 'pelvis', position: [-0.14, -0.13, 0], segment: 'thigh', side: 'left' },
  { id: 'leftShin', label: 'L · Shin', parent: 'leftThigh', position: [0, -0.34, 0], segment: 'shin', side: 'left' },
  { id: 'leftFoot', label: 'L · Foot', parent: 'leftShin', position: [0, -0.31, 0], segment: 'foot', side: 'left' },
  { id: 'rightThigh', label: 'R · Thigh', parent: 'pelvis', position: [0.14, -0.13, 0], segment: 'thigh', side: 'right' },
  { id: 'rightShin', label: 'R · Shin', parent: 'rightThigh', position: [0, -0.34, 0], segment: 'shin', side: 'right' },
  { id: 'rightFoot', label: 'R · Foot', parent: 'rightShin', position: [0, -0.31, 0], segment: 'foot', side: 'right' },
];

export const JOINT_BY_ID = Object.fromEntries(JOINTS.map((joint) => [joint.id, joint])) as Record<JointId, JointDefinition>;
export const CHILDREN = JOINTS.reduce((result, joint) => {
  if (joint.parent) (result[joint.parent] ??= []).push(joint.id);
  return result;
}, {} as Partial<Record<JointId, JointId[]>>);

export const DEFAULT_POSE = Object.fromEntries(
  JOINTS.map((joint) => [joint.id, { position: joint.position, rotation: [0, 0, 0] as Vec3Tuple }]),
) as Record<JointId, { position: Vec3Tuple; rotation: Vec3Tuple }>;
