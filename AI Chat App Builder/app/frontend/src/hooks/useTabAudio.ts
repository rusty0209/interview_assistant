import { useCallback, useEffect, useRef, useState } from 'react';
import { captureErrorMessage } from '@/lib/copilot/browser';

const SPEECH_RMS = 0.012;

/**
 * Captures a shared tab's audio (e.g. the Zoom web client) and tracks its loudness,
 * so transcript lines can be attributed to the interviewer while Zoom audio is active.
 */
export function useTabAudio() {
  const [supported] = useState(() => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia);
  const [sharing, setSharing] = useState(false);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState('');

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const lastActiveRef = useRef(0);
  const sharingRef = useRef(false);

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => undefined);
    ctxRef.current = null;
    sharingRef.current = false;
    setSharing(false);
    setLevel(0);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
        ...({ systemAudio: 'include', selfBrowserSurface: 'exclude', preferCurrentTab: false } as object),
      } as DisplayMediaStreamOptions);
    } catch (err) {
      setError(captureErrorMessage(err));
      return;
    }

    const audioTrack = stream.getAudioTracks()[0];
    if (!audioTrack) {
      stream.getTracks().forEach((t) => t.stop());
      setError('No audio was shared. Choose the Zoom tab and switch on “Also share tab audio”.');
      return;
    }
    stream.getVideoTracks().forEach((t) => t.stop());
    stop();

    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(new MediaStream([audioTrack]));
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);

    const tick = () => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
      const rms = Math.sqrt(sum / samples.length);
      if (rms > SPEECH_RMS) lastActiveRef.current = Date.now();
      setLevel(Math.min(1, rms * 10));
      rafRef.current = requestAnimationFrame(tick);
    };

    audioTrack.addEventListener('ended', stop);
    streamRef.current = stream;
    ctxRef.current = ctx;
    sharingRef.current = true;
    setSourceLabel(audioTrack.label || 'Shared tab');
    setSharing(true);
    tick();
  }, [stop]);

  useEffect(() => stop, [stop]);

  /** True when the shared audio carried speech within the last `ms` milliseconds. */
  const activeWithin = useCallback((ms: number) => Date.now() - lastActiveRef.current < ms, []);
  const isSharing = useCallback(() => sharingRef.current, []);

  return { supported, sharing, level, error, sourceLabel, start, stop, activeWithin, isSharing };
}
