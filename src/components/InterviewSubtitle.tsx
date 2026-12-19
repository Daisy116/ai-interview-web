import type { InterviewPhase } from "@/types/interview";

type InterviewSubtitleProps = {
  phase: InterviewPhase;
  text: string;
};

const statusText: Record<InterviewPhase, string> = {
  ready: "AI 語音模擬面試",
  speaking: "AI 面試官正在提問",
  listening: "輪到你回答",
  paused: "面試已暫停",
  complete: "練習階段完成",
};

const titleText: Partial<Record<InterviewPhase, string>> = {
  ready: "準備好開始面試了嗎？",
  complete: "每一次練習，都是進步。",
};

export default function InterviewSubtitle({
  phase,
  text,
}: InterviewSubtitleProps) {
  const title = titleText[phase];
  const subtitle =
    phase === "ready"
      ? "開始後將依照你的設定抽取面試題，準備好就開始吧。"
      : phase === "complete"
        ? "你已完成本次模擬面試，隨時可以再練習一次。"
        : phase === "listening"
          ? "請用自己的步調回答，完成後點擊下方按鈕。"
          : phase === "paused"
            ? "字幕與計時已暫停，準備好後即可繼續。"
            : "";

  return (
    <section
      aria-live={phase === "speaking" ? "off" : "polite"}
      className="flex min-h-[150px] w-full max-w-[760px] flex-col items-center justify-center px-5 text-center sm:min-h-[168px]"
    >
      <p className="mb-4 flex items-center gap-2 text-[11px] font-medium tracking-[0.18em] text-sky-200/65 sm:text-xs">
        {phase === "speaking" && (
          <span aria-hidden="true" className="status-pulse size-1.5 rounded-full bg-sky-300" />
        )}
        {statusText[phase]}
      </p>
      {title ? (
        <h1 className="text-[25px] font-medium leading-[1.45] tracking-[0.01em] text-white/90 sm:text-[30px]">
          {title}
        </h1>
      ) : (
        <h1
          className="min-h-[2.9em] text-[21px] font-medium leading-[1.5] tracking-[0.01em] text-white/90 sm:min-h-[1.5em] sm:text-[30px]"
        >
          {text}
          {phase === "speaking" && (
            <span
              aria-hidden="true"
              className="ml-1 inline-block h-[1em] w-px translate-y-0.5 animate-pulse bg-sky-200/80"
            />
          )}
        </h1>
      )}
      {subtitle && (
        <p className="mt-3 text-sm leading-6 text-white/40 sm:text-[15px]">
          {subtitle}
        </p>
      )}
    </section>
  );
}
