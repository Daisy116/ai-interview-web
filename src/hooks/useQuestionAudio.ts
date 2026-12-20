"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getQuestionAudio } from "@/lib/questionAudioCache";
import type { DrawnQuestion } from "@/types/questionCategories";

export const SUBTITLE_LEAD_TIME = 0.5;

function getSubtitleProgress(audio: HTMLAudioElement) {
  if (!(audio.duration > 0)) return null;
  return Math.min(
    1,
    (audio.currentTime + SUBTITLE_LEAD_TIME * audio.playbackRate) /
      audio.duration,
  );
}

export type QuestionAudioStatus =
  | "idle"
  | "loading"
  | "playing"
  | "paused"
  | "blocked"
  | "error"
  | "ended";

type UseQuestionAudioOptions = {
  onEnded: () => void;
  onPlaying: () => void;
};

export default function useQuestionAudio({
  onEnded,
  onPlaying,
}: UseQuestionAudioOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const removeListenersRef = useRef<(() => void) | null>(null);
  const generationRef = useRef(0);
  const pausedRef = useRef(false);
  const playbackRateRef = useRef(1);
  const onEndedRef = useRef(onEnded);
  const onPlayingRef = useRef(onPlaying);
  const [status, setStatus] = useState<QuestionAudioStatus>("idle");
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    onEndedRef.current = onEnded;
    onPlayingRef.current = onPlaying;
  }, [onEnded, onPlaying]);

  const releaseAudio = useCallback((updateAnalyser = true) => {
    const audio = audioRef.current;
    removeListenersRef.current?.();
    removeListenersRef.current = null;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    audioRef.current = null;
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
    const audioContext = audioContextRef.current;
    audioContextRef.current = null;
    if (updateAnalyser) setAnalyser(null);
    if (audioContext && audioContext.state !== "closed") {
      void audioContext.close();
    }
  }, []);

  const stop = useCallback(() => {
    generationRef.current += 1;
    pausedRef.current = false;
    releaseAudio();
    setStatus("idle");
    setProgress(0);
  }, [releaseAudio]);

  const updatePlaybackRate = useCallback((playbackRate: number) => {
    playbackRateRef.current = playbackRate;
    const audio = audioRef.current;
    if (!audio) return;

    audio.preservesPitch = true;
    audio.playbackRate = playbackRate;
    if (!audio.paused && !audio.ended) {
      const progress = getSubtitleProgress(audio);
      if (progress !== null) setProgress(progress);
    }
  }, []);

  const playCurrentAudio = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || pausedRef.current) return;

    try {
      const resumeContext =
        audioContextRef.current?.state === "suspended"
          ? audioContextRef.current.resume()
          : Promise.resolve();
      const startPlayback = audio.play();
      await Promise.all([resumeContext, startPlayback]);
      setStatus("playing");
      onPlayingRef.current();
    } catch (error) {
      if (error instanceof Error && error.name === "NotAllowedError") {
        setStatus("blocked");
        return;
      }
      console.error("Unable to play the interview question audio.", error);
      setStatus("error");
    }
  }, []);

  const loadAndPlay = useCallback(
    async (question: DrawnQuestion, playbackRate: number) => {
      const generation = ++generationRef.current;
      pausedRef.current = false;
      releaseAudio();
      updatePlaybackRate(playbackRate);
      setStatus("loading");
      setProgress(0);

      try {
        const blob = await getQuestionAudio(question);
        if (generation !== generationRef.current) return;

        const objectUrl = URL.createObjectURL(blob);
        objectUrlRef.current = objectUrl;
        const audio = new Audio();
        audio.preload = "auto";
        audio.preservesPitch = true;
        audioRef.current = audio;
        let resolveMetadata: (() => void) | null = null;
        let rejectMetadata: ((error: Error) => void) | null = null;
        const metadataReady = new Promise<void>((resolve, reject) => {
          resolveMetadata = resolve;
          rejectMetadata = reject;
        });
        const handleTimeUpdate = () => {
          const progress = getSubtitleProgress(audio);
          if (progress !== null) setProgress(progress);
        };
        const handleLoadedMetadata = () => {
          resolveMetadata?.();
          resolveMetadata = null;
          rejectMetadata = null;
        };
        const handleEnded = () => {
          setProgress(1);
          setStatus("ended");
          onEndedRef.current();
        };
        const handleError = () => {
          console.error("The interview question audio could not be decoded.");
          setStatus("error");
          rejectMetadata?.(
            new Error("The interview question audio metadata could not be read."),
          );
          resolveMetadata = null;
          rejectMetadata = null;
        };
        audio.addEventListener("loadedmetadata", handleLoadedMetadata);
        audio.addEventListener("timeupdate", handleTimeUpdate);
        audio.addEventListener("ended", handleEnded);
        audio.addEventListener("error", handleError);
        removeListenersRef.current = () => {
          audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
          audio.removeEventListener("timeupdate", handleTimeUpdate);
          audio.removeEventListener("ended", handleEnded);
          audio.removeEventListener("error", handleError);
          rejectMetadata?.(
            new DOMException("Audio loading was cancelled.", "AbortError"),
          );
          resolveMetadata = null;
          rejectMetadata = null;
        };
        audio.src = objectUrl;

        try {
          const audioContext = new AudioContext();
          const source = audioContext.createMediaElementSource(audio);
          const frequencyAnalyser = audioContext.createAnalyser();
          frequencyAnalyser.fftSize = 256;
          frequencyAnalyser.smoothingTimeConstant = 0.78;
          source.connect(frequencyAnalyser);
          frequencyAnalyser.connect(audioContext.destination);
          audioContextRef.current = audioContext;
          setAnalyser(frequencyAnalyser);
        } catch (error) {
          console.error("Unable to analyze the interview question audio.", error);
        }

        await metadataReady;
        if (generation !== generationRef.current) return;
        updatePlaybackRate(playbackRateRef.current);
        setStatus("paused");
        if (!pausedRef.current) await playCurrentAudio();
      } catch (error) {
        if (generation !== generationRef.current) return;
        console.error("Unable to load the interview question audio.", error);
        setStatus("error");
      }
    },
    [playCurrentAudio, releaseAudio, updatePlaybackRate],
  );

  const pause = useCallback(() => {
    pausedRef.current = true;
    audioRef.current?.pause();
    setStatus((current) =>
      current === "loading" || current === "error" || current === "ended"
        ? current
        : "paused",
    );
  }, []);

  const resume = useCallback(() => {
    pausedRef.current = false;
    void playCurrentAudio();
  }, [playCurrentAudio]);

  const retry = useCallback(
    (question: DrawnQuestion, playbackRate: number) => {
      void loadAndPlay(question, playbackRate);
    },
    [loadAndPlay],
  );

  const skip = useCallback(() => {
    generationRef.current += 1;
    pausedRef.current = true;
    audioRef.current?.pause();
    setProgress(1);
    setStatus("ended");
  }, []);

  useEffect(
    () => () => {
      generationRef.current += 1;
      pausedRef.current = true;
      releaseAudio(false);
    },
    [releaseAudio],
  );

  return {
    analyser,
    loadAndPlay,
    pause,
    progress,
    resume,
    retry,
    skip,
    status,
    stop,
    updatePlaybackRate,
  };
}
