import { useCallback, useEffect, useRef, useState } from 'react';

export interface MicDevice {
  deviceId: string;
  label: string;
}

export interface RecordedAudio {
  base64: string;
  mimeType: string;
  durationMs: number;
}

const WAVE_BARS = 20;

export function useAudioRecorder(selectedMicId: string, fastMode = true) {
  const [devices, setDevices] = useState<MicDevice[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [micLevel, setMicLevel] = useState(0); // 0..100
  const [waveBars, setWaveBars] = useState<number[]>(() => new Array(WAVE_BARS).fill(0.18));
  const [micError, setMicError] = useState<string | null>(null);
  const [isTestingMic, setIsTestingMic] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const chunksRef = useRef<Blob[]>([]);
  const lastSampleUpdateRef = useRef<number>(0);
  const activeMimeRef = useRef<string>('audio/webm');

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId || `mic-${idx}`,
          label: d.label || `Microphone ${idx + 1}`,
        }));
      setDevices(inputs);
    } catch {
      // Non-fatal until recording is attempted
    }
  }, []);

  useEffect(() => {
    refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
    };
  }, [refreshDevices]);

  const cleanupAudioGraph = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setMicLevel(0);
    setWaveBars(new Array(WAVE_BARS).fill(0.18));
  }, []);

  useEffect(() => {
    return () => cleanupAudioGraph();
  }, [cleanupAudioGraph]);

  const attachAnalyser = useCallback((stream: MediaStream) => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.72;
    source.connect(analyser);

    audioCtxRef.current = ctx;
    analyserRef.current = analyser;

    const freqData = new Uint8Array(analyser.frequencyBinCount);

    const tick = (now: number) => {
      if (!analyserRef.current) return;
      if (now - lastSampleUpdateRef.current >= 80) {
        lastSampleUpdateRef.current = now;
        analyserRef.current.getByteFrequencyData(freqData);

        let sum = 0;
        for (let i = 0; i < freqData.length; i++) sum += freqData[i];
        const avg = sum / Math.max(1, freqData.length);
        const normalized = Math.min(100, Math.round((avg / 135) * 100));
        setMicLevel(normalized);

        const bars: number[] = [];
        const step = Math.max(1, Math.floor((freqData.length * 0.7) / WAVE_BARS));
        for (let b = 0; b < WAVE_BARS; b++) {
          const idx = Math.min(freqData.length - 1, b * step + 1);
          const v = freqData[idx] / 255;
          bars.push(Math.max(0.14, Math.min(1, v * 1.25)));
        }
        setWaveBars(bars);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const pickBestMime = (): string => {
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
    ];
    for (const mime of candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(mime)) {
        return mime;
      }
    }
    return '';
  };

  const openMicStream = useCallback(async (): Promise<MediaStream> => {
    const constraints: MediaStreamConstraints = {
      audio:
        selectedMicId && selectedMicId !== 'default'
          ? {
              deviceId: { ideal: selectedMicId },
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            }
          : {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
    };
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    await refreshDevices();
    return stream;
  }, [selectedMicId, refreshDevices]);

  const startRecording = useCallback(async (): Promise<boolean> => {
    setMicError(null);
    if (isTestingMic) {
      cleanupAudioGraph();
      setIsTestingMic(false);
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone access is not available in this browser.');
      return false;
    }

    try {
      const stream = await openMicStream();
      streamRef.current = stream;
      attachAnalyser(stream);

      const mimeType = pickBestMime();
      const targetBitrate = fastMode ? 32_000 : 96_000;
      const recorderOptions: MediaRecorderOptions = mimeType
        ? { mimeType, audioBitsPerSecond: targetBitrate }
        : { audioBitsPerSecond: targetBitrate };
      const recorder = new MediaRecorder(stream, recorderOptions);

      activeMimeRef.current = recorder.mimeType || mimeType || 'audio/webm';
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(100);

      startTimeRef.current = Date.now();
      setDurationMs(0);
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        setDurationMs(Date.now() - startTimeRef.current);
      }, 100);

      return true;
    } catch (err) {
      cleanupAudioGraph();
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicError('Microphone permission denied. Allow mic access in your browser settings.');
      } else if (name === 'NotFoundError') {
        setMicError('No microphone detected. Plug in a mic and try again.');
      } else {
        setMicError('Could not start the microphone. Check if another app is using it.');
      }
      return false;
    }
  }, [attachAnalyser, cleanupAudioGraph, fastMode, isTestingMic, openMicStream]);

  const stopRecording = useCallback(async (): Promise<RecordedAudio | null> => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      cleanupAudioGraph();
      setIsRecording(false);
      return null;
    }

    const finalDuration = Date.now() - startTimeRef.current;
    setIsRecording(false);

    return new Promise<RecordedAudio | null>((resolve) => {
      recorder.onstop = () => {
        const mime = activeMimeRef.current || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        mediaRecorderRef.current = null;
        cleanupAudioGraph();

        if (blob.size < 200) {
          resolve(null);
          return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          if (!base64) {
            resolve(null);
            return;
          }
          resolve({
            base64,
            mimeType: mime.split(';')[0] || 'audio/webm',
            durationMs: finalDuration,
          });
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      };

      try {
        recorder.stop();
      } catch {
        cleanupAudioGraph();
        resolve(null);
      }
    });
  }, [cleanupAudioGraph]);

  const toggleMicTest = useCallback(async () => {
    if (isRecording) return;
    if (isTestingMic) {
      cleanupAudioGraph();
      setIsTestingMic(false);
      return;
    }
    setMicError(null);
    try {
      const stream = await openMicStream();
      streamRef.current = stream;
      attachAnalyser(stream);
      setIsTestingMic(true);
    } catch {
      setMicError('Could not access microphone for level check.');
    }
  }, [attachAnalyser, cleanupAudioGraph, isRecording, isTestingMic, openMicStream]);

  const activeMicLabel = (() => {
    if (selectedMicId === 'default' && devices[0]) return devices[0].label;
    const found = devices.find((d) => d.deviceId === selectedMicId);
    return found?.label || 'Default Microphone';
  })();

  return {
    devices,
    activeMicLabel,
    isRecording,
    isTestingMic,
    durationMs,
    micLevel,
    waveBars,
    micError,
    clearMicError: () => setMicError(null),
    startRecording,
    stopRecording,
    toggleMicTest,
    refreshDevices,
  };
}
