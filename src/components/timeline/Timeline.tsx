'use client';

import { useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ChevronDown, Clipboard, Diamond, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { useStudioStore, type Keyframe } from '@/store/useStudioStore';
import { JOINTS } from '@/utils/rig/rig';

const COLORS = ['#d4f27b', '#8bb8ff', '#d5a3ff', '#f6b178', '#85ded1', '#f28c8c'];
const PIXELS_PER_SECOND = 92;
const createId = () => globalThis.crypto?.randomUUID?.() ?? `kf-${Date.now()}`;

export function Timeline() {
  const duration = useStudioStore((state) => state.duration);
  const fps = useStudioStore((state) => state.fps);
  const currentTime = useStudioStore((state) => state.currentTime);
  const keyframes = useStudioStore((state) => state.keyframes);
  const selectedKeyframe = useStudioStore((state) => state.selectedKeyframe);
  const playing = useStudioStore((state) => state.playing);
  const autoKey = useStudioStore((state) => state.autoKey);
  const [collapsed, setCollapsed] = useState(false);
  const [clipboard, setClipboard] = useState<Keyframe | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const tracks = useMemo(() => {
    const active = new Set(keyframes.map((frame) => frame.joint));
    const found = JOINTS.filter((joint) => active.has(joint.id));
    return found.length ? found : [JOINTS[0], JOINTS[2], JOINTS[4], JOINTS[6], JOINTS[9], JOINTS[13], JOINTS[16]];
  }, [keyframes]);
  const ticks = useMemo(() => Array.from({ length: Math.floor(duration * 2) + 1 }, (_, index) => index / 2), [duration]);
  const totalWidth = duration * PIXELS_PER_SECOND;
  const selected = keyframes.find((frame) => frame.id === selectedKeyframe);

  const scrub = (clientX: number) => {
    const surface = scrollRef.current;
    if (!surface) return;
    const bounds = surface.getBoundingClientRect();
    useStudioStore.getState().setCurrentTime((clientX - bounds.left + surface.scrollLeft) / PIXELS_PER_SECOND);
  };

  const beginRetiming = (event: ReactPointerEvent<HTMLButtonElement>, keyId: string) => {
    event.preventDefault();
    event.stopPropagation();
    const state = useStudioStore.getState();
    const frame = state.keyframes.find((item) => item.id === keyId);
    if (!frame) return;
    state.selectKeyframe(keyId);
    state.commitHistory();
    const originX = event.clientX;
    const originTime = frame.time;
    const onMove = (moveEvent: PointerEvent) => {
      useStudioStore.getState().moveKeyframe(keyId, originTime + (moveEvent.clientX - originX) / PIXELS_PER_SECOND);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  };

  const copySelected = () => {
    if (selected) setClipboard(structuredClone(selected));
  };
  const pasteAtPlayhead = () => {
    if (!clipboard) return;
    const state = useStudioStore.getState();
    state.commitHistory();
    const pasted: Keyframe = { ...structuredClone(clipboard), id: createId(), time: state.currentTime };
    useStudioStore.setState((current) => ({
      keyframes: [...current.keyframes.filter((frame) => !(frame.joint === pasted.joint && Math.abs(frame.time - pasted.time) < 0.001)), pasted].sort((a, b) => a.time - b.time),
      selectedKeyframe: pasted.id,
    }));
  };

  return (
    <section className={`timeline-panel ${collapsed ? 'timeline-collapsed' : ''}`}>
      <div className="timeline-head">
        <div className="timeline-title"><span className="section-kicker">ANIMATION</span><strong>Timeline</strong><span className="timeline-counter">{keyframes.length} KEYS</span></div>
        <div className="timeline-actions">
          <button className={`tiny-toggle ${autoKey ? 'active' : ''}`} onClick={() => useStudioStore.getState().setAutoKey(!autoKey)} title="Auto keyframe">AUTO KEY</button>
          <button className="icon-button" onClick={() => useStudioStore.getState().addKeyframe()} title="Add keyframe"><Plus size={15} /></button>
          <button className="icon-button" onClick={() => selectedKeyframe && useStudioStore.getState().removeKeyframe(selectedKeyframe)} disabled={!selectedKeyframe} title="Delete selected key"><Trash2 size={14} /></button>
          <button className="icon-button" onClick={() => setCollapsed((value) => !value)} title="Collapse timeline"><ChevronDown size={15} className={collapsed ? 'rotate-180' : ''} /></button>
        </div>
      </div>
      {!collapsed && <>
        <div className="timeline-toolbar">
          <div className="timeline-transport">
            <button className="timeline-play-button" onClick={() => useStudioStore.getState().togglePlaying()} title="Play / pause · Space">{playing ? <Pause size={11} /> : <Play size={11} />}</button>
            <span className="timecode">{currentTime.toFixed(2)}<small>s</small></span><span className="timeline-divider" />
            <label>Duration <input type="number" min={1} max={120} value={duration} onChange={(event) => useStudioStore.getState().setDuration(Number(event.target.value) || 10)} /></label>
            <label>FPS <select value={fps} onChange={(event) => useStudioStore.getState().setFps(Number(event.target.value))}><option value={24}>24</option><option value={30}>30</option><option value={60}>60</option></select></label>
          </div>
          <div className="timeline-tools">
            <button className="tool-chip" onClick={copySelected} disabled={!selected}><Clipboard size={12} /> Copy</button>
            <button className="tool-chip" onClick={pasteAtPlayhead} disabled={!clipboard}>Paste</button>
            <button className="tool-chip" onClick={() => selectedKeyframe && useStudioStore.getState().removeKeyframe(selectedKeyframe)} disabled={!selectedKeyframe}><Trash2 size={11} /> Delete</button>
            <span className="timeline-frame-readout">F {Math.round(currentTime * fps).toString().padStart(3, '0')}</span>
          </div>
        </div>
        <div className="timeline-body">
          <div className="track-labels">
            <div className="track-label-spacer">TRACK / JOINT</div>
            {tracks.map((joint, index) => <div className="track-label" key={joint.id}><span className="track-color" style={{ background: COLORS[index % COLORS.length] }} /><span>{joint.label}</span></div>)}
          </div>
          <div className="timeline-scroll" ref={scrollRef} onPointerDown={(event) => { if ((event.target as HTMLElement).closest('button')) return; scrub(event.clientX); }}>
            <div className="timeline-ruler" style={{ width: totalWidth }}>
              {ticks.map((tick) => <div className={`ruler-tick ${Number.isInteger(tick) ? 'major' : ''}`} key={tick} style={{ left: tick * PIXELS_PER_SECOND }}><span>{tick.toFixed(1)}s</span></div>)}
            </div>
            <div className="timeline-tracks" style={{ width: totalWidth }}>
              {tracks.map((joint, trackIndex) => <div className="timeline-track-row" key={joint.id}>
                {Array.from({ length: Math.floor(duration) + 1 }, (_, second) => <i key={second} style={{ left: second * PIXELS_PER_SECOND }} />)}
                {keyframes.filter((frame) => frame.joint === joint.id).map((frame) => <button
                  key={frame.id}
                  aria-label={`${joint.label} keyframe at ${frame.time.toFixed(2)} seconds`}
                  className={`key-diamond ${selectedKeyframe === frame.id ? 'selected' : ''}`}
                  style={{ left: frame.time * PIXELS_PER_SECOND, background: COLORS[trackIndex % COLORS.length] }}
                  onPointerDown={(event) => beginRetiming(event, frame.id)}
                  onClick={() => useStudioStore.getState().selectKeyframe(frame.id)}
                />)}
              </div>)}
              <div className="playhead-line" style={{ left: currentTime * PIXELS_PER_SECOND }}><span className="playhead-cap" /></div>
            </div>
          </div>
        </div>
        <div className="timeline-footer"><span><Diamond size={11} fill="#d4f27b" /> {selected ? `Selected: ${selected.joint} · ${selected.time.toFixed(2)}s` : 'Select a diamond to edit its interpolation'}</span><span>DRAG DIAMONDS TO RETIME <b>·</b> CLICK TRACK TO SCRUB</span></div>
      </>}
    </section>
  );
}
