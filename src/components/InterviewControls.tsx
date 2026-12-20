"use client";

import {
  Check,
  LoaderCircle,
  Mic,
  Pause,
  PhoneOff,
  Play,
  RotateCcw,
} from "lucide-react";
import type { QuestionAudioStatus } from "@/hooks/useQuestionAudio";
import type { InterviewPhase } from "@/types/interview";

type InterviewControlsProps = {
  phase: InterviewPhase;
  onStart: () => void;
  onTogglePause: () => void;
  onAnswerComplete: () => void;
  onEnd: () => void;
  onRestart: () => void;
  isStarting: boolean;
  startError: string | null;
  audioStatus: QuestionAudioStatus;
  onRetryAudio: () => void;
  onSkipAudio: () => void;
  onManualPlay: () => void;
};

export default function InterviewControls({
  phase,
  onStart,
  onTogglePause,
  onAnswerComplete,
  onEnd,
  onRestart,
  isStarting,
  startError,
  audioStatus,
  onRetryAudio,
  onSkipAudio,
  onManualPlay,
}: InterviewControlsProps) {
  const isActive =
    phase === "loading" ||
    phase === "speaking" ||
    phase === "listening" ||
    phase === "paused";
  const isPrimaryDisabled =
    isStarting ||
    phase === "loading" ||
    phase === "speaking" ||
    phase === "paused";

  return (
    <div className="flex w-full items-start justify-center gap-8 sm:gap-12">
      {isActive ? (
        <button
          aria-label={phase === "paused" ? "繼續面試" : "暫停面試"}
          className="control-side mt-2"
          onClick={onTogglePause}
          type="button"
        >
          {phase === "paused" ? (
            <Play aria-hidden="true" size={18} />
          ) : (
            <Pause aria-hidden="true" size={18} />
          )}
          <span>{phase === "paused" ? "繼續" : "暫停"}</span>
        </button>
      ) : (
        <div aria-hidden="true" className="w-[68px] sm:w-[76px]" />
      )}

      <div className="flex min-w-[100px] flex-col items-center">
        <button
          aria-label={
            phase === "ready"
              ? startError
                ? "重試抽題"
                : "開始面試"
              : phase === "listening"
                ? "回答完畢"
                : phase === "complete"
                  ? "重新開始面試"
                  : "AI 正在提問"
          }
          className={`primary-control ${phase === "listening" ? "primary-control-listening" : ""}`}
          disabled={isPrimaryDisabled}
          onClick={
            phase === "ready"
              ? onStart
              : phase === "listening"
                ? onAnswerComplete
                : phase === "complete"
                  ? onRestart
                  : undefined
          }
          type="button"
        >
          {isStarting ? (
            <LoaderCircle
              aria-hidden="true"
              className="animate-spin"
              size={22}
            />
          ) : phase === "listening" ? (
            <Check aria-hidden="true" size={24} strokeWidth={1.8} />
          ) : phase === "complete" ? (
            <RotateCcw aria-hidden="true" size={21} strokeWidth={1.7} />
          ) : (
            <Mic aria-hidden="true" size={22} strokeWidth={1.7} />
          )}
        </button>
        <span className="mt-3 whitespace-nowrap text-xs font-medium text-white/65 sm:text-[13px]">
          {phase === "ready"
            ? isStarting
              ? "正在抽題"
              : startError
                ? "重試抽題"
                : "開始面試"
            : phase === "loading"
              ? "正在準備語音"
              : phase === "speaking"
                ? "聆聽題目"
                : phase === "listening"
                  ? "回答完畢"
                  : phase === "paused"
                    ? "面試已暫停"
                    : "重新練習"}
        </span>
        {phase === "loading" && audioStatus === "loading" && (
          <span
            className="mt-2 text-center text-xs text-sky-100/60"
            role="status"
          >
            正在準備面試官語音…
          </span>
        )}
        {(phase === "loading" || phase === "speaking") &&
          audioStatus === "blocked" && (
            <button
              className="mt-2 rounded-full border border-sky-200/20 px-3 py-1.5 text-xs text-sky-100/80 transition hover:bg-sky-200/10"
              onClick={onManualPlay}
              type="button"
            >
              手動播放
            </button>
          )}
        {(phase === "loading" || phase === "speaking") &&
          audioStatus === "error" && (
            <div className="mt-2 flex gap-2">
              <button
                className="rounded-full border border-sky-200/20 px-3 py-1.5 text-xs text-sky-100/80 transition hover:bg-sky-200/10"
                onClick={onRetryAudio}
                type="button"
              >
                重新載入
              </button>
              <button
                className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/60 transition hover:bg-white/[0.07]"
                onClick={onSkipAudio}
                type="button"
              >
                略過語音
              </button>
            </div>
          )}
      </div>

      {isActive ? (
        <button
          aria-label="結束面試"
          className="control-side mt-2 text-rose-300/80 hover:border-rose-300/30 hover:bg-rose-400/10 hover:text-rose-200"
          onClick={onEnd}
          type="button"
        >
          <PhoneOff aria-hidden="true" size={18} />
          <span>結束</span>
        </button>
      ) : (
        <div aria-hidden="true" className="w-[68px] sm:w-[76px]" />
      )}
    </div>
  );
}
