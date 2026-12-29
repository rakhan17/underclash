'use client';

let audioContext: AudioContext | null = null;

function getContext() {
  if (typeof window === 'undefined') return null;
  audioContext ??= new window.AudioContext();
  if (audioContext.state === 'suspended') void audioContext.resume();
  return audioContext;
}

function tone(frequency: number, duration: number, volume: number, wave: OscillatorType = 'sine', endFrequency?: number) {
  const context = getContext();
  if (!context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(frequency, context.currentTime);
  if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), context.currentTime + duration);
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(volume, context.currentTime + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + duration + 0.02);
}

export function playImpact(kind: 'jab' | 'cross' | 'kick' | 'block') {
  if (kind === 'block') {
    tone(190, 0.08, 0.035, 'triangle', 105);
    return;
  }
  if (kind === 'kick') {
    tone(100, 0.22, 0.14, 'sawtooth', 38);
    tone(410, 0.1, 0.045, 'triangle', 100);
    return;
  }
  tone(kind === 'cross' ? 135 : 185, 0.14, kind === 'cross' ? 0.17 : 0.11, 'sawtooth', 45);
  tone(kind === 'cross' ? 360 : 470, 0.065, 0.04, 'triangle', 120);
}

export function playWhoosh() {
  tone(680, 0.13, 0.035, 'sawtooth', 120);
}

export function playBell() {
  tone(880, 0.65, 0.075, 'sine', 430);
  tone(1320, 0.9, 0.035, 'sine', 520);
}

export function playKnockout() {
  tone(170, 0.8, 0.17, 'sawtooth', 32);
  window.setTimeout(() => tone(550, 0.55, 0.05, 'triangle', 180), 90);
}
