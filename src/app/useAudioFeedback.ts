import { useEffect, useRef, useState } from 'react';

const AUDIO_STORAGE_KEY = 'dark-forest-crisis-command-audio-muted';

const usePrefersReducedMotion = () => {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mediaQuery.matches);
    update();
    mediaQuery.addEventListener('change', update);
    return () => mediaQuery.removeEventListener('change', update);
  }, []);

  return prefersReducedMotion;
};

const createTone = (
  context: AudioContext,
  frequency: number,
  duration: number,
  type: OscillatorType,
  gainValue: number,
) => {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const now = context.currentTime;

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gain);
  gain.connect(context.destination);

  oscillator.start(now);
  oscillator.stop(now + duration);
};

export const useAudioFeedback = () => {
  const [muted, setMuted] = useState(() => {
    if (typeof window === 'undefined') {
      return false;
    }
    return window.localStorage.getItem(AUDIO_STORAGE_KEY) === 'true';
  });
  const audioContextRef = useRef<AudioContext | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    window.localStorage.setItem(AUDIO_STORAGE_KEY, String(muted));
  }, [muted]);

  const play = (tones: Array<{ frequency: number; duration: number; type: OscillatorType; gain: number }>) => {
    if (muted || prefersReducedMotion || typeof window === 'undefined' || typeof window.AudioContext === 'undefined') {
      return;
    }

    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new window.AudioContext();
      }
      if (audioContextRef.current.state === 'suspended') {
        void audioContextRef.current.resume();
      }
      tones.forEach((tone) => {
        createTone(audioContextRef.current!, tone.frequency, tone.duration, tone.type, tone.gain);
      });
    } catch {
      audioContextRef.current = null;
    }
  };

  return {
    muted,
    prefersReducedMotion,
    toggleMuted: () => setMuted((value) => !value),
    playUiClick: () => play([{ frequency: 540, duration: 0.08, type: 'triangle', gain: 0.018 }]),
    playTurnResolve: () =>
      play([
        { frequency: 260, duration: 0.12, type: 'sine', gain: 0.02 },
        { frequency: 390, duration: 0.16, type: 'triangle', gain: 0.015 },
      ]),
  };
};

