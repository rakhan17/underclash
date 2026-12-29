let context: AudioContext | null = null;
let muted = false;
export function setMuted(value: boolean) { muted = value; }
export function playSound(kind: 'hit'|'arrow'|'click'|'win') {
 if (muted) return;
 try {
  context ??= new AudioContext();
  const now = context.currentTime;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.connect(gain); gain.connect(context.destination);
  const presets = { hit:[105,.075,'triangle' as OscillatorType], arrow:[520,.055,'sine' as OscillatorType], click:[310,.035,'square' as OscillatorType], win:[660,.24,'sine' as OscillatorType] };
  const [freq,duration,type] = presets[kind];
  osc.type = type; osc.frequency.setValueAtTime(freq,now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(45,freq*.55),now+duration);
  gain.gain.setValueAtTime(.0001,now); gain.gain.exponentialRampToValueAtTime(kind==='hit'?.12:.055,now+.008);
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  osc.start(now); osc.stop(now+duration+.02);
 } catch { /* Audio is optional when the browser blocks playback. */ }
}