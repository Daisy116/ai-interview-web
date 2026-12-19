"use client";

import { AudioLines, Settings2, Timer } from "lucide-react";

type InterviewHeaderProps = {
  questionNumber: number;
  totalQuestions: number;
  elapsedSeconds: number;
  settingsOpen: boolean;
  onToggleSettings: () => void;
};

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const remainder = (seconds % 60).toString().padStart(2, "0");

  return `${minutes}:${remainder}`;
}

export default function InterviewHeader({
  questionNumber,
  totalQuestions,
  elapsedSeconds,
  settingsOpen,
  onToggleSettings,
}: InterviewHeaderProps) {
  return (
    <header className="relative z-10 grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center px-3 pt-4 sm:px-8 sm:pt-7 max-[360px]:px-2">
      <div className="flex items-center gap-2 justify-self-start max-[360px]:gap-1">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-sky-300 max-[360px]:size-6">
          <AudioLines aria-hidden="true" size={18} strokeWidth={1.7} />
        </span>
        <span className="whitespace-nowrap text-[12px] font-medium tracking-wide text-white/80 sm:text-sm max-[360px]:text-[10px]">
          AI Interview
        </span>
      </div>

      <div
        aria-label={`第 ${questionNumber} 題，共 ${totalQuestions} 題`}
        className="whitespace-nowrap font-mono text-[11px] tracking-[0.12em] text-white/50 sm:text-sm max-[360px]:text-[10px]"
      >
        <span className="text-white/90">
          {String(questionNumber).padStart(2, "0")}
        </span>
        <span className="mx-1 text-white/25 sm:mx-1.5">/</span>
        {String(totalQuestions).padStart(2, "0")}
      </div>

      <div className="flex items-center gap-2 justify-self-end sm:gap-5 max-[360px]:gap-1">
        <div
          aria-label={`面試時間 ${formatTime(elapsedSeconds)}`}
          className="flex items-center gap-1 font-mono text-[11px] tabular-nums text-white/65 sm:gap-1.5 sm:text-sm max-[360px]:text-[10px]"
        >
          <Timer
            aria-hidden="true"
            className="text-white/35 max-[360px]:hidden"
            size={15}
          />
          {formatTime(elapsedSeconds)}
        </div>
        <div className="relative">
          <button
            aria-expanded={settingsOpen}
            aria-label="面試設定"
            className="flex size-8 items-center justify-center rounded-full text-white/50 transition hover:bg-white/[0.07] hover:text-white/90 active:scale-95 max-[360px]:size-7"
            onClick={onToggleSettings}
            type="button"
          >
            <Settings2 aria-hidden="true" size={18} strokeWidth={1.6} />
          </button>
          {settingsOpen && (
            <div
              aria-label="面試設定"
              className="absolute right-0 top-12 w-60 rounded-2xl border border-white/10 bg-[#0c1226]/95 p-4 shadow-2xl shadow-black/40 backdrop-blur-xl"
              role="dialog"
            >
              <p className="text-sm font-medium text-white/90">模擬設定</p>
              <div className="mt-4 space-y-3 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-white/45">練習題數</span>
                  <span className="text-white/75">{totalQuestions} 題</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-white/45">語音輸入</span>
                  <span className="text-sky-200/75">模擬模式</span>
                </div>
              </div>
              <p className="mt-4 border-t border-white/[0.07] pt-3 text-[11px] leading-5 text-white/35">
                本次練習不會啟用麥克風或連接服務。
              </p>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
