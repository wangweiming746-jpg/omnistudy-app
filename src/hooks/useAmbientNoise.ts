import { useCallback, useEffect, useRef, useState } from 'react';
import type { NoiseType, ToastType } from '../types';

export function useAmbientNoise(onNotify?: (message: string, type?: ToastType) => void) {
  const [isActive, setIsActive] = useState(false);
  const [noiseType, setNoiseTypeState] = useState<NoiseType>('pink');
  const [volume, setVolumeState] = useState(0.25);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const stopNodeOnly = useCallback(() => {
    if (noiseNodeRef.current) {
      try {
        noiseNodeRef.current.stop();
        noiseNodeRef.current.disconnect();
      } catch {
        // Already stopped
      }
      noiseNodeRef.current = null;
    }
  }, []);

  const startNoise = useCallback(
    (type: NoiseType) => {
      try {
        if (!audioCtxRef.current) {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        stopNodeOnly();

        const bufferSize = 2 * ctx.sampleRate;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);

        if (type === 'white') {
          for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
          }
        } else if (type === 'pink') {
          let b0 = 0;
          let b1 = 0;
          let b2 = 0;
          let b3 = 0;
          let b4 = 0;
          let b5 = 0;
          let b6 = 0;
          for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.969 * b2 + white * 0.153852;
            b3 = 0.8665 * b3 + white * 0.3104856;
            b4 = 0.55 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.016898;
            output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
            b6 = white * 0.115926;
          }
        } else {
          let lastOut = 0.0;
          for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            output[i] = (lastOut + 0.02 * white) / 1.02;
            lastOut = output[i];
            output[i] *= 3.5;
          }
        }

        const source = ctx.createBufferSource();
        source.buffer = noiseBuffer;
        source.loop = true;

        const gain = ctx.createGain();
        gain.gain.value = volumeRef.current;

        source.connect(gain);
        gain.connect(ctx.destination);
        source.start(0);

        noiseNodeRef.current = source;
        gainNodeRef.current = gain;
        setIsActive(true);
        setNoiseTypeState(type);
      } catch {
        onNotify?.('無法啟動音訊引擎', 'error');
      }
    },
    [onNotify, stopNodeOnly]
  );

  const stopNoise = useCallback(() => {
    stopNodeOnly();
    setIsActive(false);
  }, [stopNodeOnly]);

  const toggleNoise = useCallback(() => {
    if (isActive) {
      stopNoise();
    } else {
      startNoise(noiseType);
    }
  }, [isActive, noiseType, startNoise, stopNoise]);

  const setNoiseType = useCallback(
    (type: NoiseType) => {
      setNoiseTypeState(type);
      if (isActive) {
        startNoise(type);
      }
    },
    [isActive, startNoise]
  );

  const setVolume = useCallback((val: number) => {
    setVolumeState(val);
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = val;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopNodeOnly();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopNodeOnly]);

  return {
    isActive,
    noiseType,
    volume,
    toggleNoise,
    setNoiseType,
    setVolume,
    stopNoise,
  };
}
