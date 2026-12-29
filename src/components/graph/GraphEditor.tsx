'use client';

import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Activity, ChevronDown, RotateCcw } from 'lucide-react';
import { useStudioStore, type BezierHandles, type CurvePreset } from '@/store/useStudioStore';
import { easeProgress } from '@/utils/animation/interpolate';

const PRESETS: { id: CurvePreset; label: string }[] = [
  { id: 'linear', label: 'Linear' }, { id: 'easeIn', label: 'Ease in' }, { id: 'easeOut', label: 'Ease out' },
  { id: 'easeInOut', label: 'Ease in-out' }, { id: 'bounce', label: 'Overshoot' }, { id: 'stepped', label: 'Stepped' },
];

const PRESET_POINTS: Record<CurvePreset, BezierHandles> = {
  linear: [[0.33, 0.33], [0.66, 0.66]], easeIn: [[0.48, 0.05], [0.85, 0.42]], easeOut: [[0.15, 0.58], [0.52, 0.95]],
  easeInOut: [[0.35, 0], [0.65, 1]], bounce: [[0.22, 1.1], [0.78, -0.1]], stepped: [[0.01, 0.03], [0.99, 0.03]], custom: [[0.35, 0], [0.65, 1]],
};

function cubic(t: number, a: number, b: number) { return 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3; }
function solveCurve(x: number, handles: BezierHandles) {
  let low = 0; let high = 1; let t = x;
  for (let index = 0; index < 18; index += 1) { const value = cubic(t, handles[0][0], handles[1][0]); if (Math.abs(value - x) < 0.0005) break; if (value < x) low = t; else high = t; t = (low + high) / 2; }
  return cubic(t, handles[0][1], handles[1][1]);
}

export function GraphEditor() {
  const open = useStudioStore((state) => state.graphOpen);
  const setOpen = useStudioStore((state) => state.setGraphOpen);
  const keyframes = useStudioStore((state) => state.keyframes);
  const selectedKeyframe = useStudioStore((state) => state.selectedKeyframe);
  const currentTime = useStudioStore((state) => state.currentTime);
  const setCurve = useStudioStore((state) => state.setKeyframeCurve);
  const setHandlesInStore = useStudioStore((state) => state.setKeyframeHandles);
  const commitHistory = useStudioStore((state) => state.commitHistory);
  const selected = keyframes.find((frame) => frame.id === selectedKeyframe);
  const [handles, setHandles] = useState<BezierHandles>(PRESET_POINTS.easeInOut);
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState<0 | 1 | null>(null);

  useEffect(() => {
    setHandles(selected?.handles ? structuredClone(selected.handles) : PRESET_POINTS[selected?.curve ?? 'easeInOut']);
  }, [selectedKeyframe, selected?.curve]);

  const updateHandle = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (dragging === null || !svgRef.current || !selected) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left - 20) / (rect.width - 40)));
    const y = Math.max(-0.2, Math.min(1.2, 1 - (event.clientY - rect.top - 16) / (rect.height - 32)));
    const next = handles.map((point, index) => index === dragging ? [x, y] : point) as BezierHandles;
    setHandles(next); setHandlesInStore(selected.id, next); setCurve(selected.id, 'custom');
  };

  if (!open) return null;
  const p1 = handles[0]; const p2 = handles[1];
  const point = (x: number, y: number) => [20 + x * 280, 156 - y * 120] as const;
  let previewDot: readonly [number, number] = [20, 156];
  if (selected) {
    const next = keyframes.filter((frame) => frame.joint === selected.joint && frame.time > selected.time).sort((a, b) => a.time - b.time)[0];
    if (next) {
      const progress = Math.max(0, Math.min(1, (currentTime - selected.time) / Math.max(0.001, next.time - selected.time)));
      const y = selected.curve === 'custom' ? solveCurve(progress, handles) : easeProgress(progress, selected.curve);
      previewDot = point(progress, y);
    }
  }
  return (
    <section className="graph-panel">
      <div className="graph-heading"><div><Activity size={14} /><strong>Graph Editor</strong><span className="graph-subtitle">SPEED CURVE</span></div><button className="icon-button" onClick={() => setOpen(false)}><ChevronDown size={15} /></button></div>
      <div className="graph-content">
        <div className="curve-presets">{PRESETS.map((preset) => <button key={preset.id} onClick={() => { const next = PRESET_POINTS[preset.id]; setHandles(next); if (selected) { commitHistory(); setCurve(selected.id, preset.id); setHandlesInStore(selected.id, next); } }} className={`curve-preset ${selected?.curve === preset.id ? 'selected' : ''}`}>{preset.label}</button>)}</div>
        <div className="curve-chart-wrap">
          <svg ref={svgRef} viewBox="0 0 320 180" className="curve-chart" onPointerMove={updateHandle} onPointerUp={() => setDragging(null)} onPointerLeave={() => setDragging(null)}>
            {[0, 1, 2, 3, 4].map((n) => <g key={n}><line x1={20 + n * 70} y1="16" x2={20 + n * 70} y2="156" className="curve-grid" /><line x1="20" y1={16 + n * 35} x2="300" y2={16 + n * 35} className="curve-grid" /></g>)}
            <path d={`M 20 156 C ${point(...p1).join(' ')} ${point(...p2).join(' ')} 300 36`} className="curve-line" />
            <line x1="20" y1="156" x2={point(...p1)[0]} y2={point(...p1)[1]} className="curve-handle-line" />
            <line x1="300" y1="36" x2={point(...p2)[0]} y2={point(...p2)[1]} className="curve-handle-line" />
            <circle cx={point(...p1)[0]} cy={point(...p1)[1]} r="6" className="curve-handle" onPointerDown={(event) => { event.stopPropagation(); commitHistory(); setDragging(0); }} />
            <circle cx={point(...p2)[0]} cy={point(...p2)[1]} r="6" className="curve-handle second" onPointerDown={(event) => { event.stopPropagation(); commitHistory(); setDragging(1); }} />
            <circle cx="20" cy="156" r="3" className="curve-endpoint" /><circle cx="300" cy="36" r="3" className="curve-endpoint" />
            <circle cx={previewDot[0]} cy={previewDot[1]} r="4" className="curve-preview-dot" />
          </svg>
          <div className="curve-axis-labels"><span>0</span><span>TIME →</span><span>1</span></div>
        </div>
        <button className="curve-reset" onClick={() => { const next = PRESET_POINTS.easeInOut; setHandles(next); if (selected) { commitHistory(); setCurve(selected.id, 'easeInOut'); setHandlesInStore(selected.id, next); } }}><RotateCcw size={12} /> Reset handles</button>
      </div>
    </section>
  );
}
