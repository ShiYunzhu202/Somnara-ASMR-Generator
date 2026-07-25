import { useCallback, useEffect, useRef, useState } from "react";
import decodeVorbis from "@audio/decode-vorbis";

interface PlayableAsset {
  id: string;
  url: string;
  type: "loop" | "oneShot";
}

interface PlayerState {
  playingId: string | null;
  loadingId: string | null;
  errorId: string | null;
}

export function useOggPlayer() {
  const [state, setState] = useState<PlayerState>({
    playingId: null,
    loadingId: null,
    errorId: null,
  });

  const ctxRef = useRef<AudioContext | null>(null);
  const bufferCacheRef = useRef<Record<string, AudioBuffer>>({});
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const startTimeRef = useRef<number>(0);
  const offsetRef = useRef<number>(0);
  const currentIdRef = useRef<string | null>(null);

  const getContext = useCallback(async () => {
    if (!ctxRef.current) {
      const Ctx =
        (window as typeof window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext || AudioContext;
      ctxRef.current = new Ctx();
    }
    if (ctxRef.current.state === "suspended") {
      await ctxRef.current.resume();
    }
    return ctxRef.current;
  }, []);

  const decodeAsset = useCallback(
    async (ctx: AudioContext, url: string): Promise<AudioBuffer> => {
      const cached = bufferCacheRef.current[url];
      if (cached) return cached;

      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`无法加载音频: ${res.status}`);
      }
      const arrayBuffer = await res.arrayBuffer();
      const { channelData, sampleRate } = await decodeVorbis(
        new Uint8Array(arrayBuffer)
      );

      const length = channelData[0]?.length || 0;
      const audioBuffer = ctx.createBuffer(
        channelData.length,
        length,
        sampleRate
      );
      for (let i = 0; i < channelData.length; i++) {
        if (typeof audioBuffer.copyToChannel === "function") {
          audioBuffer.copyToChannel(channelData[i], i);
        } else {
          // Safari 老版本兼容
          audioBuffer.getChannelData(i).set(channelData[i]);
        }
      }

      bufferCacheRef.current[url] = audioBuffer;
      return audioBuffer;
    },
    []
  );

  const stopCurrent = useCallback(() => {
    if (sourceRef.current) {
      try {
        sourceRef.current.stop();
      } catch {
        // already stopped
      }
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    currentIdRef.current = null;
  }, []);

  const playAsset = useCallback(
    async (asset: PlayableAsset) => {
      setState((s) => ({ ...s, loadingId: asset.id, errorId: null }));
      try {
        const ctx = await getContext();
        const buffer = await decodeAsset(ctx, asset.url);

        stopCurrent();
        offsetRef.current = 0;

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = asset.type === "loop";
        source.connect(ctx.destination);

        source.onended = () => {
          if (asset.type !== "loop" && currentIdRef.current === asset.id) {
            currentIdRef.current = null;
            setState((s) => ({ ...s, playingId: null }));
          }
        };

        source.start(0, 0);
        sourceRef.current = source;
        startTimeRef.current = ctx.currentTime;
        currentIdRef.current = asset.id;
        setState({ playingId: asset.id, loadingId: null, errorId: null });
      } catch (err) {
        stopCurrent();
        setState({
          playingId: null,
          loadingId: null,
          errorId: asset.id,
        });
        // eslint-disable-next-line no-console
        console.error("Audio playback failed:", err);
      }
    },
    [decodeAsset, getContext, stopCurrent]
  );

  const pauseCurrent = useCallback(() => {
    const ctx = ctxRef.current;
    if (sourceRef.current && ctx) {
      offsetRef.current = ctx.currentTime - startTimeRef.current;
      stopCurrent();
    }
    setState((s) => ({ ...s, playingId: null }));
  }, [stopCurrent]);

  const togglePlay = useCallback(
    (asset: PlayableAsset) => {
      if (currentIdRef.current === asset.id) {
        pauseCurrent();
        return;
      }
      void playAsset(asset);
    },
    [pauseCurrent, playAsset]
  );

  useEffect(() => {
    return () => {
      stopCurrent();
      ctxRef.current?.close().catch(() => null);
    };
  }, [stopCurrent]);

  return {
    playingId: state.playingId,
    loadingId: state.loadingId,
    errorId: state.errorId,
    togglePlay,
  };
}
