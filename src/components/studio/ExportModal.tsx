'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Film, LoaderCircle, X } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';

type Props = { canvas: HTMLCanvasElement | null; onClose: () => void };

export function ExportModal({ canvas, onClose }: Props) {
  const duration = useStudioStore((state) => state.duration);
  const aspect = useStudioStore((state) => state.aspect);
  const setTime = useStudioStore((state) => state.setCurrentTime);
  const setPlaying = useStudioStore((state) => state.setPlaying);
  const setTransparent = useStudioStore((state) => state.setExportTransparent);
  const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
  const [fps, setFps] = useState(30);
  const [background, setBackground] = useState<'studio' | 'transparent'>('studio');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => () => {
    abortRef.current = true;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }, []);

  const exportVideo = () => {
    if (!canvas) { setError('The 3D viewport is not ready yet.'); return; }
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      setError('This browser does not support WebM recording.'); return;
    }
    const edge = resolution === '720p' ? 1280 : 1920;
    const width = aspect === '9:16' ? Math.round(edge * 9 / 16) : edge;
    const height = aspect === '9:16' ? edge : aspect === '1:1' ? edge : Math.round(edge * 9 / 16);
    const output = document.createElement('canvas');
    output.width = width; output.height = height;
    const context = output.getContext('2d');
    if (!context) { setError('Could not allocate the export canvas.'); return; }
    const stream = output.captureStream(0);
    const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
    const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((type) => MediaRecorder.isTypeSupported(type));
    if (!track || !mimeType) { setError('No supported WebM frame capture encoder was found.'); stream.getTracks().forEach((item) => item.stop()); return; }

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: resolution === '720p' ? 8_000_000 : 16_000_000 });
    } catch {
      setError('The browser could not initialize its WebM encoder.');
      stream.getTracks().forEach((item) => item.stop()); return;
    }

    const chunks: BlobPart[] = [];
    abortRef.current = false;
    setError(''); setProgress(0); setBusy(true); setPlaying(false); setTime(0); setTransparent(background === 'transparent');
    recorderRef.current = recorder;
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
    recorder.onerror = () => {
      setError('The video encoder reported an error.');
      setBusy(false); setTransparent(false); stream.getTracks().forEach((item) => item.stop());
    };
    recorder.onstop = () => {
      if (!abortRef.current && chunks.length) {
        const url = URL.createObjectURL(new Blob(chunks, { type: mimeType }));
        const anchor = document.createElement('a');
        anchor.href = url; anchor.download = 'underclash-animation.webm'; anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      }
      stream.getTracks().forEach((item) => item.stop());
      setTransparent(false); setBusy(false); setProgress(abortRef.current ? 0 : 100); recorderRef.current = null;
    };

    recorder.start();
    const total = Math.max(1, Math.ceil(duration * fps));
    let frame = 0;
    const capture = () => {
      if (abortRef.current || frame >= total) {
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }
      setTime(Math.min(duration, frame / fps));
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        if (abortRef.current) { if (recorder.state !== 'inactive') recorder.stop(); return; }
        context.clearRect(0, 0, width, height);
        if (background === 'studio') { context.fillStyle = '#101722'; context.fillRect(0, 0, width, height); }
        const sourceAspect = canvas.width / Math.max(1, canvas.height);
        const targetAspect = width / height;
        const drawWidth = sourceAspect > targetAspect ? width : height * sourceAspect;
        const drawHeight = sourceAspect > targetAspect ? width / sourceAspect : height;
        context.drawImage(canvas, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
        track.requestFrame();
        frame += 1;
        setProgress(Math.round(frame / total * 100));
        window.setTimeout(capture, 1000 / fps);
      }));
    };
    capture();
  };

  const stopExport = () => {
    abortRef.current = true;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  };

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <div className="export-modal" role="dialog" aria-modal="true" aria-labelledby="export-title">
      <div className="modal-heading">
        <div className="modal-icon"><Film size={18} /></div>
        <div><h2 id="export-title">Render animation</h2><p>Frame-stepped WebM capture from the active 3D viewport.</p></div>
        <button className="icon-button modal-close" onClick={onClose} disabled={busy}><X size={17} /></button>
      </div>
      <div className="export-options">
        <label>RESOLUTION<select value={resolution} onChange={(event) => setResolution(event.target.value as '720p' | '1080p')} disabled={busy}><option value="720p">HD · 720p</option><option value="1080p">Full HD · 1080p</option></select></label>
        <label>FRAME RATE<select value={fps} onChange={(event) => setFps(Number(event.target.value))} disabled={busy}><option value={30}>30 FPS</option><option value={60}>60 FPS</option></select></label>
        <label className="wide-field">BACKGROUND<select value={background} onChange={(event) => setBackground(event.target.value as 'studio' | 'transparent')} disabled={busy}><option value="studio">Studio background</option><option value="transparent">Transparent alpha</option></select></label>
      </div>
      <div className="export-summary"><span>FORMAT <b>WEBM / VP9</b></span><span>DURATION <b>{duration.toFixed(1)}s</b></span><span>FRAMES <b>{Math.ceil(duration * fps).toLocaleString()}</b></span></div>
      {busy && <div className="render-progress"><div className="progress-label"><span><LoaderCircle className="spin" size={12} /> Capturing frames</span><b>{progress}%</b></div><div className="progress-track"><i style={{ width: progress + '%' }} /></div><small>Encoding at the selected frame rate. Keep this tab open while export runs.</small></div>}
      {error && <p className="error-message">{error}</p>}
      <div className="modal-actions"><button className="secondary-button" onClick={() => busy ? stopExport() : onClose()}>{busy ? 'Stop recording' : 'Cancel'}</button><button className="primary-button" onClick={exportVideo} disabled={busy}><Download size={15} /> {busy ? 'Recording…' : 'Export WebM'}</button></div>
    </div>
  </div>;
}
