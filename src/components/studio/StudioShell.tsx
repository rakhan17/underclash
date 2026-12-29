'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity, ArrowDownToLine, ArrowRight, ChevronDown, CircleHelp, FilePlus2, FolderOpen,
  Grid2X2, Layers3, Maximize2, MoreHorizontal, Pause, Play, Redo2, RotateCcw, Save,
  Settings2, SlidersHorizontal, Undo2, Video, WandSparkles, X,
} from 'lucide-react';
import { useStudioStore, type StudioProject, type Keyframe } from '@/store/useStudioStore';
import { JOINTS, JOINT_BY_ID, type JointId, DEFAULT_POSE } from '@/utils/rig/rig';
import { downloadProject, readProject } from '@/utils/export/project';
import { Timeline } from '@/components/timeline/Timeline';
import { GraphEditor } from '@/components/graph/GraphEditor';
import { ExportModal } from './ExportModal';

const Viewport = dynamic(() => import('@/components/viewport/Viewport').then((module) => module.Viewport), {
  ssr: false,
  loading: () => <div className="viewport-loading"><div className="loading-mark"><span /><span /><span /></div><p>INITIALIZING 3D VIEWPORT</p></div>,
});

const demoKey = (id: string, joint: JointId, time: number, rotation: [number, number, number]): Keyframe => ({
  id, joint, time, position: [...DEFAULT_POSE[joint].position], rotation, curve: 'easeInOut',
});

function demoProject(): StudioProject {
  return {
    version: 1, name: 'Combat / Wave Showcase', duration: 8, fps: 30, cameraFov: 38,
    poses: structuredClone(DEFAULT_POSE), material: 'titanium', lighting: 'dramatic', aspect: '16:9',
    keyframes: [
      demoKey('demo-a', 'leftUpperArm', 0, [0, 0, -0.12]), demoKey('demo-b', 'leftUpperArm', 1.2, [0, 0, -1.65]),
      demoKey('demo-c', 'leftUpperArm', 2.3, [0, 0, -0.35]), demoKey('demo-d', 'leftUpperArm', 3.3, [0, 0, -1.5]),
      demoKey('demo-e', 'leftUpperArm', 4.2, [0, 0, -0.12]), demoKey('demo-f', 'rightUpperArm', 0, [0, 0, 0.12]),
      demoKey('demo-g', 'rightUpperArm', 1.2, [0, 0, 1.5]), demoKey('demo-h', 'rightUpperArm', 2.3, [0, 0, 0.25]),
      demoKey('demo-i', 'rightUpperArm', 3.3, [0, 0, 1.65]), demoKey('demo-j', 'rightUpperArm', 4.2, [0, 0, 0.12]),
      demoKey('demo-k', 'head', 0, [0, -0.12, 0]), demoKey('demo-l', 'head', 2, [0, 0.28, 0.1]),
      demoKey('demo-m', 'head', 4, [0, -0.25, -0.08]), demoKey('demo-n', 'head', 6, [0, 0.08, 0]),
      demoKey('demo-o', 'spine', 0, [0, 0, 0]), demoKey('demo-p', 'spine', 2, [-0.12, 0, 0.06]),
      demoKey('demo-q', 'spine', 3.2, [0.14, 0, -0.08]), demoKey('demo-r', 'spine', 5, [0, 0, 0]),
      demoKey('demo-s', 'leftThigh', 0, [0, 0, 0]), demoKey('demo-t', 'leftThigh', 2.8, [0, 0, 0.32]),
      demoKey('demo-u', 'leftThigh', 4, [0, 0, 0]), demoKey('demo-v', 'rightThigh', 0, [0, 0, 0]),
      demoKey('demo-w', 'rightThigh', 2.8, [0, 0, -0.32]), demoKey('demo-x', 'rightThigh', 4, [0, 0, 0]),
    ],
  };
}

function validAutosave(value: unknown): value is StudioProject {
  if (!value || typeof value !== 'object') return false;
  const project = value as Partial<StudioProject>;
  return project.version === 1 && typeof project.name === 'string'
    && typeof project.duration === 'number' && Array.isArray(project.keyframes)
    && !!project.poses && typeof project.poses === 'object'
    && [24, 30, 60].includes(project.fps ?? 0);
}

export function StudioShell() {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [error, setError] = useState('');
  const [autosaved, setAutosaved] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const hydrated = useRef(false);

  const projectName = useStudioStore((state) => state.projectName);
  const currentTime = useStudioStore((state) => state.currentTime);
  const playing = useStudioStore((state) => state.playing);
  const selectedJoint = useStudioStore((state) => state.selectedJoint);
  const tool = useStudioStore((state) => state.tool);
  const preview = useStudioStore((state) => state.preview);
  const material = useStudioStore((state) => state.material);
  const lighting = useStudioStore((state) => state.lighting);
  const aspect = useStudioStore((state) => state.aspect);
  const cameraFov = useStudioStore((state) => state.cameraFov);
  const graphOpen = useStudioStore((state) => state.graphOpen);
  const selectedPose = useStudioStore((state) => state.poses[state.selectedJoint]);
  const setPlaying = useStudioStore((state) => state.setPlaying);
  const setTool = useStudioStore((state) => state.setTool);
  const selectJoint = useStudioStore((state) => state.selectJoint);
  const addKeyframe = useStudioStore((state) => state.addKeyframe);
  const undo = useStudioStore((state) => state.undo);
  const redo = useStudioStore((state) => state.redo);
  const setPreview = useStudioStore((state) => state.setPreview);
  const setMaterial = useStudioStore((state) => state.setMaterial);
  const setLighting = useStudioStore((state) => state.setLighting);
  const setAspect = useStudioStore((state) => state.setAspect);
  const setCameraFov = useStudioStore((state) => state.setCameraFov);
  const setGraphOpen = useStudioStore((state) => state.setGraphOpen);

  const onCanvasReady = useCallback((element: HTMLCanvasElement) => setCanvas(element), []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('underclash:last-project');
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (validAutosave(parsed)) useStudioStore.getState().loadProject(parsed);
      }
    } catch { localStorage.removeItem('underclash:last-project'); }
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem('underclash:last-project', JSON.stringify(useStudioStore.getState().makeProject()));
        setAutosaved(true);
      } catch { setAutosaved(false); }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [projectName, currentTime, playing, selectedJoint, material, lighting, aspect, cameraFov]);

  useEffect(() => {
    if (!playing) return;
    let frameId = 0;
    let previous = performance.now();
    const tick = (now: number) => {
      const delta = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      const state = useStudioStore.getState();
      const next = state.currentTime + delta;
      if (next >= state.duration) {
        state.setCurrentTime(state.duration);
        state.setPlaying(false);
        return;
      }
      state.setCurrentTime(next);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [playing]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.code === 'Space') { event.preventDefault(); useStudioStore.getState().togglePlaying(); }
      if (event.key.toLowerCase() === 'r' && !event.metaKey && !event.ctrlKey) setTool('rotate');
      if ((event.key.toLowerCase() === 'g' || event.key.toLowerCase() === 'w') && !event.metaKey && !event.ctrlKey) {
        selectJoint('pelvis'); setTool('translate');
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault(); downloadProject(useStudioStore.getState().makeProject());
      }
      if (event.key.toLowerCase() === 'k' && !event.metaKey && !event.ctrlKey) addKeyframe();
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault(); event.shiftKey ? redo() : undo();
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        const key = useStudioStore.getState().selectedKeyframe;
        if (key) useStudioStore.getState().removeKeyframe(key);
      }
      if (event.key === 'Escape') setPreview(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addKeyframe, redo, selectJoint, setPreview, setTool, undo]);

  const saveProject = () => downloadProject(useStudioStore.getState().makeProject());
  const importProject = async (file: File) => {
    try {
      const project = await readProject(file);
      useStudioStore.getState().loadProject(project);
      setMenuOpen(false); setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load project.');
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };
  const loadDemo = () => { useStudioStore.getState().loadProject(demoProject()); setMenuOpen(false); setError(''); };
  const newProject = () => { useStudioStore.getState().clear(); setMenuOpen(false); setError(''); };
  const selectedJointInfo = JOINT_BY_ID[selectedJoint];

  const changeVector = (axis: 'position' | 'rotation', index: number, value: number) => {
    const state = useStudioStore.getState();
    const current = state.poses[selectedJoint];
    const next = [...current[axis]] as [number, number, number];
    next[index] = axis === 'rotation' ? value * Math.PI / 180 : value;
    state.setPose(selectedJoint, { ...current, [axis]: next });
  };

  return (
    <main className={`studio-root ${preview ? 'preview-mode' : ''}`}>
      {!preview && <header className="topbar">
        <div className="brand-lockup"><div className="brand-mark"><span /><span /><span /></div><div><strong>UNDERCLASH</strong><small>ANIMATION STUDIO <i>v1.0</i></small></div></div>
        <div className="topbar-center"><span className="breadcrumb">PROJECTS</span><span className="breadcrumb-slash">/</span><strong>{projectName}</strong><span className="saved-indicator"><i /> {autosaved ? 'AUTOSAVED LOCALLY' : 'LOCAL SESSION'}</span></div>
        <div className="topbar-actions">
          <button className="top-icon" onClick={undo} title="Undo · Ctrl Z"><Undo2 size={15} /></button>
          <button className="top-icon" onClick={redo} title="Redo · Ctrl Shift Z"><Redo2 size={15} /></button>
          <span className="top-divider" />
          <button className="top-icon" onClick={() => setMenuOpen(true)} title="Open project menu"><FolderOpen size={15} /></button>
          <button className="top-icon" onClick={saveProject} title="Save project JSON"><Save size={15} /></button>
          <button className="top-icon" onClick={() => setSettingsOpen((value) => !value)} title="Settings"><Settings2 size={15} /></button>
          <button className="export-button" onClick={() => setExportOpen(true)}><Video size={14} /> Export <ArrowDownToLine size={13} /></button>
        </div>
      </header>}

      <div className="studio-workspace">
        {!preview && <aside className="left-dock">
          <div className="dock-section">
            <span className="dock-label">SCENE</span>
            <button className="dock-button active"><Layers3 size={16} /><span>Rig hierarchy</span><ChevronDown size={13} /></button>
            <div className="hierarchy-list">
              {JOINTS.map((joint) => {
                const depth = joint.parent === null ? 0 : (joint.id.includes('Upper') || joint.id.includes('Clavicle') || joint.id.includes('Thigh') || joint.id === 'spine' || joint.id === 'neck' ? 1 : 2);
                return <button className={`joint-row ${selectedJoint === joint.id ? 'selected' : ''}`} key={joint.id}
                  style={{ paddingLeft: 12 + depth * 14 }} onClick={() => selectJoint(joint.id)}>
                  <span className="joint-dot" />{joint.label}<span className="joint-row-more">•••</span>
                </button>;
              })}
            </div>
          </div>
          <div className="dock-bottom">
            <button className="dock-footer-button" onClick={() => setSettingsOpen((value) => !value)}><SlidersHorizontal size={14} /> Scene settings</button>
            <button className="dock-footer-button" onClick={() => setSettingsOpen(true)}><CircleHelp size={14} /> Shortcuts <kbd>?</kbd></button>
          </div>
        </aside>}

        <section className="center-stage">
          {!preview && <div className="viewport-toolbar">
            <div className="tool-group">
              <button className={`viewport-tool ${tool === 'translate' ? 'active' : ''}`} onClick={() => setTool('translate')} title="Move · G / W"><MoveIcon /></button>
              <button className={`viewport-tool ${tool === 'rotate' ? 'active' : ''}`} onClick={() => setTool('rotate')} title="Rotate · R"><RotateCcw size={15} /></button>
            </div>
            <span className="toolbar-divider" />
            <button className="viewport-tool active" title="Grid visibility"><Grid2X2 size={15} /></button>
            <button className={`viewport-tool ${graphOpen ? 'active' : ''}`} onClick={() => setGraphOpen(!graphOpen)} title="Toggle graph editor"><Activity size={15} /></button>
            <span className="toolbar-spacer" />
            <div className="viewport-tool-meta"><span className="selection-dot" />{selectedJointInfo.label}<span className="toolbar-divider" /><span>WORLD</span></div>
            <button className="viewport-tool" onClick={() => setPreview(true)} title="Preview mode"><Maximize2 size={15} /></button>
          </div>}
          <div className="viewport-stage">
            <Viewport onCanvasReady={onCanvasReady} />
            {!preview && <div className="viewport-bottom-bar">
              <div className="viewport-hint"><kbd>R</kbd> Rotate <kbd>G</kbd> Move <kbd>K</kbd> Keyframe <kbd>SPACE</kbd> Play</div>
              <div className="viewport-bottom-right"><span>WEBGL 2.0</span><span className="toolbar-divider" /><span>60 FPS TARGET</span></div>
            </div>}
            {preview && <div className="preview-controls"><span>PREVIEW MODE · {currentTime.toFixed(2)}s</span>
              <button className="preview-play" onClick={() => setPlaying(!playing)}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
              <button className="preview-exit" onClick={() => setPreview(false)}><X size={15} /> Exit preview</button>
            </div>}
          </div>
          {!preview && <GraphEditor />}
          {!preview && <Timeline />}
        </section>

        {!preview && <aside className="right-dock">
          <div className="inspector-heading"><div><span className="section-kicker">PROPERTIES</span><strong>Inspector</strong></div><MoreHorizontal size={17} /></div>
          <div className="inspector-section">
            <div className="inspector-section-title"><span>TRANSFORM</span><button className="subtle-link" onClick={() => {
              const state = useStudioStore.getState(); state.commitHistory();
              state.setPose(selectedJoint, structuredClone(DEFAULT_POSE[selectedJoint]));
              if (state.autoKey) state.addKeyframe(selectedJoint);
            }}>RESET</button></div>
            <div className="property-label">POSITION <span>LOCAL</span></div>
            <div className="vector-inputs">{(['X', 'Y', 'Z'] as const).map((axis, index) => <label key={axis}><i>{axis}</i>
              <input type="number" step="0.01" value={selectedPose.position[index].toFixed(2)}
                onFocus={() => useStudioStore.getState().commitHistory()}
                onChange={(event) => changeVector('position', index, Number(event.target.value))}
                onBlur={() => { const state = useStudioStore.getState(); if (state.autoKey) state.addKeyframe(selectedJoint); }} />
            </label>)}</div>
            <div className="property-label">ROTATION <span>DEGREES</span></div>
            <div className="vector-inputs">{(['X', 'Y', 'Z'] as const).map((axis, index) => <label key={axis}><i>{axis}</i>
              <input type="number" step="1" value={Math.round(selectedPose.rotation[index] * 180 / Math.PI)}
                onFocus={() => useStudioStore.getState().commitHistory()}
                onChange={(event) => changeVector('rotation', index, Number(event.target.value))}
                onBlur={() => { const state = useStudioStore.getState(); if (state.autoKey) state.addKeyframe(selectedJoint); }} />
            </label>)}</div>
          </div>
          <div className="inspector-section">
            <div className="inspector-section-title">MATERIAL / FINISH</div>
            <div className="material-swatches">{[
              { id: 'titanium', label: 'Titanium', color: '#bbc5d2' }, { id: 'ceramic', label: 'Ceramic', color: '#e7e8ed' },
              { id: 'obsidian', label: 'Obsidian', color: '#283141' }, { id: 'copper', label: 'Copper', color: '#b87951' },
            ].map((item) => <button key={item.id} className={`material-swatch ${material === item.id ? 'selected' : ''}`}
              onClick={() => setMaterial(item.id)} title={item.label}><i style={{ background: item.color }} /></button>)}</div>
            <div className="material-caption">{material.toUpperCase()} <span>PBR · METALLIC</span></div>
          </div>
          <div className="inspector-section">
            <div className="inspector-section-title">STUDIO LIGHTING</div>
            <div className="setting-select-grid">{[{ id: 'dramatic', label: 'Dramatic rim' }, { id: 'daylight', label: 'Daylight' }, { id: 'cyber', label: 'Cyber dark' }].map((item) =>
              <button key={item.id} onClick={() => setLighting(item.id)} className={lighting === item.id ? 'selected' : ''}>{item.label}</button>)}</div>
          </div>
          <div className="inspector-section">
            <div className="inspector-section-title">CAMERA FRAME</div>
            <div className="aspect-grid">{['16:9', '9:16', '1:1'].map((item) => <button key={item} onClick={() => setAspect(item)} className={aspect === item ? 'selected' : ''}>
              <span className={`aspect-icon aspect-${item.replace(':', '')}`} />{item}</button>)}</div>
            <div className="fov-control"><span>FIELD OF VIEW <b>{cameraFov}°</b></span><input type="range" min={20} max={80} value={cameraFov} onChange={(event) => setCameraFov(Number(event.target.value))} /></div>
          </div>
          <div className="inspector-footer"><span>ACTIVE JOINT</span><strong>{selectedJointInfo.label}</strong><small>{JOINTS.length} ARTICULATED NODES</small></div>
        </aside>}
      </div>

      {!preview && <footer className="statusbar">
        <div><span className="status-online" /> ENGINE READY <b>·</b> {JOINTS.length} JOINTS <b>·</b> {useStudioStore.getState().keyframes.length} KEYFRAMES</div>
        <div><span>WEBGL</span><b>·</b><span>LOCAL SESSION</span><b>·</b><span>UNDO HISTORY ACTIVE</span></div>
      </footer>}

      {menuOpen && <div className="welcome-overlay">
        <div className="welcome-grain" />
        <div className="welcome-left">
          <div className="welcome-brand"><div className="brand-mark large"><span /><span /><span /></div><span>UNDERCLASH <i>STUDIO</i></span></div>
          <div className="welcome-title"><span className="eyebrow">REAL-TIME CHARACTER ANIMATION</span><h1>Make every<br /><em>motion</em> matter.</h1>
            <p>A precision animation workspace built for posing, timing, and performance. Edit a 19-node rig in a real-time 3D viewport.</p></div>
          <div className="welcome-actions">
            <button className="welcome-primary" onClick={newProject}><FilePlus2 size={17} /> New project <ArrowRight size={16} /></button>
            <button className="welcome-secondary" onClick={loadDemo}><WandSparkles size={16} /> Load demo animation</button>
            <button className="welcome-secondary" onClick={() => fileInput.current?.click()}><FolderOpen size={16} /> Import project <span>.JSON</span></button>
            <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(event) => {
              const file = event.target.files?.[0]; if (file) void importProject(file);
            }} />
          </div>
          {error && <p className="error-message welcome-error">{error}</p>}
          <div className="welcome-meta"><span>VERSION 1.0.0</span><span>WEBGL / THREE.JS</span><span>LOCAL AUTOSAVE</span></div>
        </div>
        <div className="welcome-right">
          <div className="welcome-scene-label"><span className="live-dot" /> SCENE PREVIEW <i>·</i> 01 / MANNEQUIN RIG</div>
          <div className="welcome-coordinate">X — 0.00<br />Y — 1.18<br />Z — 0.00</div>
          <div className="welcome-bottom-note">19 HIERARCHICAL JOINTS <span>·</span> PBR STUDIO LIGHTING</div>
        </div>
      </div>}

      {settingsOpen && <div className="settings-popover">
        <div className="popover-title">Workspace <button onClick={() => setSettingsOpen(false)}><X size={14} /></button></div>
        <p>Keyboard shortcuts</p><div><span>Move selected root</span><kbd>G / W</kbd></div><div><span>Rotate selected joint</span><kbd>R</kbd></div>
        <div><span>Add keyframe</span><kbd>K</kbd></div><div><span>Play / pause</span><kbd>SPACE</kbd></div>
        <div><span>Undo / redo</span><kbd>⌘ Z / ⇧ ⌘ Z</kbd></div>
      </div>}
      {exportOpen && <ExportModal canvas={canvas} onClose={() => setExportOpen(false)} />}
    </main>
  );
}

function MoveIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2v20M2 12h20M12 2l-3 3m3-3 3 3M12 22l-3-3m3 3 3-3M2 12l3-3m-3 3 3 3m16-3-3-3m3 3-3 3" />
  </svg>;
}
