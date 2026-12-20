"use client";

import { useEffect, useRef } from "react";
import type { WaveState } from "@/types/interview";

type RGB = [number, number, number];

type WaveMood = {
  amplitude: number;
  alpha: number;
  color: RGB;
  speed: number;
};

const moods: Record<WaveState, WaveMood> = {
  idle: { amplitude: 8, alpha: 0.58, color: [99, 102, 241], speed: 0.55 },
  speaking: { amplitude: 90, alpha: 0.94, color: [56, 189, 248], speed: 1.25 },
  listening: { amplitude: 72, alpha: 0.9, color: [45, 212, 191], speed: 1.05 },
  paused: { amplitude: 0.7, alpha: 0.16, color: [105, 117, 153], speed: 0 },
};

function colorString([red, green, blue]: RGB) {
  return `rgb(${Math.round(red)}, ${Math.round(green)}, ${Math.round(blue)})`;
}

function smoothNoise(position: number) {
  const left = Math.floor(position);
  const fraction = position - left;
  const eased = fraction * fraction * (3 - 2 * fraction);
  const randomAt = (value: number) => {
    const sample = Math.sin(value * 127.1 + 311.7) * 43758.5453;
    return sample - Math.floor(sample);
  };

  return randomAt(left) * (1 - eased) + randomAt(left + 1) * eased;
}

export default function VoiceWave({
  state,
  analyser,
}: {
  state: WaveState;
  analyser: AnalyserNode | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const amplitudeRef = useRef(moods.idle.amplitude);
  const alphaRef = useRef(moods.idle.alpha);
  const colorRef = useRef<RGB>([...moods.idle.color]);
  const timeRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const mood = moods[state];
    let frameId = 0;
    let lastTimestamp = 0;
    let width = 0;
    let height = 0;
    const frequencyData = analyser
      ? new Uint8Array(analyser.frequencyBinCount)
      : null;

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const draw = (timestamp: number) => {
      const delta = lastTimestamp ? Math.min(timestamp - lastTimestamp, 40) : 16;
      lastTimestamp = timestamp;
      const blend = reducedMotion ? 1 : 0.055;
      amplitudeRef.current += (mood.amplitude - amplitudeRef.current) * blend;
      alphaRef.current += (mood.alpha - alphaRef.current) * blend;
      colorRef.current = colorRef.current.map(
        (channel, index) =>
          channel + (mood.color[index] - channel) * blend,
      ) as RGB;
      if (!reducedMotion && state !== "paused") {
        timeRef.current += (delta / 1000) * mood.speed;
      }

      context.clearRect(0, 0, width, height);
      const centerY = height / 2;
      const rgb = colorString(colorRef.current);
      if (analyser && frequencyData) {
        analyser.getByteFrequencyData(frequencyData);
      }
      const breath =
        state === "idle"
          ? 0.72 + Math.sin(timeRef.current * 1.3) * 0.28
          : 1;
      const barCount =
        width < 480
          ? Math.max(40, Math.min(60, Math.round(width / 7)))
          : Math.max(80, Math.min(96, Math.round(80 + ((width - 480) / 180) * 16)));
      const spacing = width / barCount;
      const barWidth = Math.min(5, Math.max(3, spacing * 0.55));
      const speechEnergy =
        0.2 + 0.8 * smoothNoise(timeRef.current * 0.68 + 7.3);
      const actualVolume = frequencyData
        ? frequencyData.reduce((sum, value) => sum + value, 0) /
          (frequencyData.length * 255)
        : 0;
      const phraseEnergy =
        0.28 +
        0.72 *
          Math.pow(
            0.5 + 0.5 * Math.sin(timeRef.current * 0.76 + 1.1),
            1.7,
          );
      const gradient = context.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, "rgba(56, 189, 248, 0)");
      gradient.addColorStop(0.12, "rgba(56, 189, 248, 0.72)");
      gradient.addColorStop(0.34, "rgba(99, 102, 241, 0.86)");
      gradient.addColorStop(0.5, rgb);
      gradient.addColorStop(0.62, "rgba(220, 232, 255, 0.94)");
      gradient.addColorStop(0.78, "rgba(168, 85, 247, 0.86)");
      gradient.addColorStop(0.92, "rgba(99, 102, 241, 0.62)");
      gradient.addColorStop(1, "rgba(168, 85, 247, 0)");

      for (let bar = 0; bar < barCount; bar += 1) {
        const position = (bar / (barCount - 1)) * 2 - 1;
        const envelope = Math.pow(Math.max(0, 1 - position * position), 1.8);
        const localEnergy =
          0.38 * smoothNoise(bar * 0.17 + timeRef.current * 0.43) +
          0.34 * smoothNoise(bar * 0.39 - timeRef.current * 0.29) +
          0.28 * smoothNoise(bar * 0.075 + timeRef.current * 0.71);
        const spectrumLevel = frequencyData
          ? Math.pow(
              frequencyData[
                Math.min(
                  frequencyData.length - 1,
                  Math.floor((bar / barCount) * frequencyData.length),
                )
              ] / 255,
              0.62,
            )
          : 0;
        const activity =
          state === "speaking" && analyser
            ? 0.18 + actualVolume * 0.72
            : state === "speaking"
              ? 0.04
              : state === "listening"
                ? 0.18 + speechEnergy * (0.42 + phraseEnergy * 0.4)
                : 0.24 + localEnergy * 0.32;
        const heightFactor =
          state === "paused"
            ? 0.62 + localEnergy * 0.38
            : state === "speaking" && analyser
              ? activity * (0.22 + spectrumLevel * 1.15) * breath
              : activity * (0.48 + localEnergy * 0.76) * breath;
        const barHeight = Math.max(
          3,
          Math.min(height * 0.76, 3 + amplitudeRef.current * envelope * heightFactor),
        );
        const x = bar * spacing + (spacing - barWidth) / 2;
        const y = centerY - barHeight / 2;

        context.globalAlpha =
          alphaRef.current * (0.52 + envelope * 0.48) * (0.78 + localEnergy * 0.22);
        context.fillStyle = gradient;
        context.shadowColor = rgb;
        context.shadowBlur = 3 + envelope * 7;
        context.beginPath();
        context.roundRect(x, y, barWidth, barHeight, barWidth / 2);
        context.fill();
      }
      context.globalAlpha = 1;
      context.shadowBlur = 0;

      const settled =
        Math.abs(amplitudeRef.current - mood.amplitude) < 0.08 &&
        Math.abs(alphaRef.current - mood.alpha) < 0.01;
      if (!reducedMotion && (state !== "paused" || !settled)) {
        frameId = requestAnimationFrame(draw);
      }
    };

    frameId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [analyser, state]);

  return (
    <canvas
      aria-hidden="true"
      className="h-full w-full"
      ref={canvasRef}
    />
  );
}
