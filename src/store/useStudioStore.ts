'use client';

import { create } from 'zustand';
import { DEFAULT_POSE, JOINTS, type JointId, type Vec3Tuple } from '@/utils/rig/rig';

export type CurvePreset = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'bounce' | 'stepped' | 'custom';
export type JointPose = { position: Vec3Tuple; rotation: Vec3Tuple };
export type BezierHandles = [[number, number], [number, number]];
export type Keyframe = {
  id: string; joint: JointId; time: number; position: Vec3Tuple; rotation: Vec3Tuple;
  curve: CurvePreset; handles?: BezierHandles;
};
export type StudioProject = {
  version: 1; name: string; duration: number; fps: number; keyframes: Keyframe[];
  poses: Record<JointId, JointPose>; material: string; lighting: string; aspect: string; cameraFov: number;
};
type Snapshot = { poses: Record<JointId, JointPose>; keyframes: Keyframe[] };
type StudioState = {
  projectName: string; duration: number; fps: number; currentTime: number; playing: boolean;
  selectedJoint: JointId; selectedKeyframe: string | null; tool: 'translate' | 'rotate';
  autoKey: boolean; graphOpen: boolean; preview: boolean; muted: boolean; orbitEnabled: boolean;
  exportTransparent: boolean; poses: Record<JointId, JointPose>; keyframes: Keyframe[];
  material: string; lighting: string; aspect: string; cameraFov: number;
  history: Snapshot[]; future: Snapshot[];
  setProjectName: (name: string) => void; setCurrentTime: (time: number) => void;
  setPlaying: (playing: boolean) => void; togglePlaying: () => void; selectJoint: (joint: JointId) => void;
  setTool: (tool: 'translate' | 'rotate') => void; setPose: (joint: JointId, pose: JointPose) => void;
  commitHistory: () => void; addKeyframe: (joint?: JointId) => void; removeKeyframe: (id: string) => void;
  moveKeyframe: (id: string, time: number) => void; selectKeyframe: (id: string | null) => void;
  setKeyframeCurve: (id: string, curve: CurvePreset) => void; setKeyframeHandles: (id: string, handles: BezierHandles) => void;
  setDuration: (duration: number) => void; setFps: (fps: number) => void; setAutoKey: (enabled: boolean) => void;
  setGraphOpen: (open: boolean) => void; setPreview: (preview: boolean) => void; setMuted: (muted: boolean) => void;
  setOrbitEnabled: (enabled: boolean) => void; setExportTransparent: (enabled: boolean) => void;
  setMaterial: (material: string) => void; setLighting: (lighting: string) => void;
  setAspect: (aspect: string) => void; setCameraFov: (fov: number) => void;
  undo: () => void; redo: () => void; clear: () => void;
  loadProject: (project: StudioProject) => void; makeProject: () => StudioProject;
};

const copy = <T,>(value: T): T => structuredClone(value);
const snapshot = (state: Pick<StudioState, 'poses' | 'keyframes'>): Snapshot =>
  ({ poses: copy(state.poses), keyframes: copy(state.keyframes) });
const newId = () => globalThis.crypto?.randomUUID?.() ?? `kf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const bounded = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const useStudioStore = create<StudioState>((set, get) => ({
  projectName: 'Untitled performance', duration: 10, fps: 30, currentTime: 0, playing: false,
  selectedJoint: 'pelvis', selectedKeyframe: null, tool: 'rotate', autoKey: false, graphOpen: false,
  preview: false, muted: false, orbitEnabled: true, exportTransparent: false,
  poses: copy(DEFAULT_POSE), keyframes: [], material: 'titanium', lighting: 'dramatic',
  aspect: '16:9', cameraFov: 38, history: [], future: [],
  setProjectName: (projectName) => set({ projectName: projectName.slice(0, 80) }),
  setCurrentTime: (currentTime) => set({ currentTime: bounded(currentTime, 0, get().duration) }),
  setPlaying: (playing) => set({ playing }),
  togglePlaying: () => set((state) => ({ playing: !state.playing })),
  selectJoint: (selectedJoint) => set({ selectedJoint, selectedKeyframe: null }),
  setTool: (tool) => set({ tool }),
  setPose: (joint, pose) => set((state) => ({ poses: { ...state.poses, [joint]: pose } })),
  commitHistory: () => set((state) => ({
    history: [...state.history.slice(-59), snapshot(state)], future: [],
  })),
  addKeyframe: (joint) => {
    const state = get();
    const target = joint ?? state.selectedJoint;
    const pose = state.poses[target];
    const frame: Keyframe = {
      id: newId(), joint: target, time: state.currentTime,
      position: [...pose.position], rotation: [...pose.rotation], curve: 'easeInOut',
    };
    set({
      keyframes: [...state.keyframes.filter((item) => !(item.joint === target && Math.abs(item.time - state.currentTime) < 0.001)), frame]
        .sort((a, b) => a.time - b.time),
      selectedKeyframe: frame.id,
      history: [...state.history.slice(-59), snapshot(state)], future: [],
    });
  },
  removeKeyframe: (id) => set((state) => ({
    keyframes: state.keyframes.filter((frame) => frame.id !== id),
    selectedKeyframe: state.selectedKeyframe === id ? null : state.selectedKeyframe,
    history: [...state.history.slice(-59), snapshot(state)], future: [],
  })),
  moveKeyframe: (id, time) => set((state) => ({
    keyframes: state.keyframes.map((frame) => frame.id === id
      ? { ...frame, time: bounded(time, 0, state.duration) } : frame).sort((a, b) => a.time - b.time),
  })),
  selectKeyframe: (selectedKeyframe) => set({ selectedKeyframe }),
  setKeyframeCurve: (id, curve) => set((state) => ({
    keyframes: state.keyframes.map((frame) => frame.id === id ? { ...frame, curve } : frame),
  })),
  setKeyframeHandles: (id, handles) => set((state) => ({
    keyframes: state.keyframes.map((frame) => frame.id === id
      ? { ...frame, handles: copy(handles), curve: 'custom' } : frame),
  })),
  setDuration: (duration) => set((state) => {
    const next = bounded(Number.isFinite(duration) ? duration : state.duration, 1, 120);
    return { duration: next, currentTime: Math.min(state.currentTime, next), keyframes: state.keyframes.map((frame) => ({ ...frame, time: Math.min(frame.time, next) })) };
  }),
  setFps: (fps) => set({ fps: [24, 30, 60].includes(fps) ? fps : 30 }),
  setAutoKey: (autoKey) => set({ autoKey }), setGraphOpen: (graphOpen) => set({ graphOpen }),
  setPreview: (preview) => set({ preview }), setMuted: (muted) => set({ muted }),
  setOrbitEnabled: (orbitEnabled) => set({ orbitEnabled }),
  setExportTransparent: (exportTransparent) => set({ exportTransparent }),
  setMaterial: (material) => set({ material }), setLighting: (lighting) => set({ lighting }),
  setAspect: (aspect) => set({ aspect: ['16:9', '9:16', '1:1'].includes(aspect) ? aspect : '16:9' }),
  setCameraFov: (cameraFov) => set({ cameraFov: bounded(cameraFov, 20, 80) }),
  undo: () => set((state) => {
    const previous = state.history.at(-1);
    if (!previous) return state;
    return {
      poses: copy(previous.poses), keyframes: copy(previous.keyframes),
      history: state.history.slice(0, -1), future: [...state.future, snapshot(state)],
    };
  }),
  redo: () => set((state) => {
    const next = state.future.at(-1);
    if (!next) return state;
    return {
      poses: copy(next.poses), keyframes: copy(next.keyframes),
      future: state.future.slice(0, -1), history: [...state.history, snapshot(state)],
    };
  }),
  clear: () => set((state) => ({
    projectName: 'Untitled performance', duration: 10, fps: 30, currentTime: 0, playing: false,
    selectedJoint: 'pelvis', selectedKeyframe: null, tool: 'rotate', autoKey: false, graphOpen: false,
    preview: false, muted: false, orbitEnabled: true, exportTransparent: false,
    poses: copy(DEFAULT_POSE), keyframes: [], material: 'titanium', lighting: 'dramatic',
    aspect: '16:9', cameraFov: 38, history: [...state.history.slice(-59), snapshot(state)], future: [],
  })),
  loadProject: (project) => set({
    projectName: project.name, duration: project.duration, fps: project.fps, currentTime: 0, playing: false,
    selectedJoint: 'pelvis', selectedKeyframe: null, tool: 'rotate', autoKey: false, graphOpen: false,
    preview: false, orbitEnabled: true, exportTransparent: false,
    keyframes: copy(project.keyframes), poses: copy(project.poses), material: project.material,
    lighting: project.lighting, aspect: project.aspect, cameraFov: project.cameraFov ?? 38,
    history: [], future: [],
  }),
  makeProject: () => {
    const state = get();
    return {
      version: 1, name: state.projectName, duration: state.duration, fps: state.fps,
      keyframes: copy(state.keyframes), poses: copy(state.poses), material: state.material,
      lighting: state.lighting, aspect: state.aspect, cameraFov: state.cameraFov,
    };
  },
}));

export const JOINT_LABELS = JOINTS;
