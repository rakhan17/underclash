import type { StudioProject } from '@/store/useStudioStore';
import { JOINTS, type JointId } from '@/utils/rig/rig';

export function downloadProject(project: StudioProject): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'underclash-project'}.json`;
  anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function isVec3(value: unknown): value is [number, number, number] {
  return Array.isArray(value) && value.length === 3 && value.every((item) => typeof item === 'number' && Number.isFinite(item));
}

export async function readProject(file: File): Promise<StudioProject> {
  const value: unknown = JSON.parse(await file.text());
  if (!value || typeof value !== 'object' || !('version' in value) || !('keyframes' in value) || !('poses' in value)) {
    throw new Error('The selected file is not a valid Underclash project.');
  }
  const project = value as StudioProject;
  if (project.version !== 1 || !Array.isArray(project.keyframes) || typeof project.duration !== 'number' || project.duration < 1 || project.duration > 120) {
    throw new Error('This project version or duration is not supported.');
  }
  const validJointIds = new Set<string>(JOINTS.map((joint) => joint.id));
  if (!project.poses || typeof project.poses !== 'object' || !JOINTS.every((joint) => {
    const pose = project.poses[joint.id];
    return pose && isVec3(pose.position) && isVec3(pose.rotation);
  })) throw new Error('The project has an incomplete rig pose.');
  if (!project.keyframes.every((frame) => validJointIds.has(frame.joint as JointId) && Number.isFinite(frame.time) && isVec3(frame.position) && isVec3(frame.rotation))) {
    throw new Error('The project contains an invalid keyframe.');
  }
  if (![24, 30, 60].includes(project.fps)) throw new Error('The project uses an unsupported frame rate.');
  return project;
}
