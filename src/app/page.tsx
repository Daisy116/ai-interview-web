"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import InterviewControls from "@/components/InterviewControls";
import InterviewHeader from "@/components/InterviewHeader";
import InterviewSettingsModal from "@/components/InterviewSettingsModal";
import InterviewSubtitle from "@/components/InterviewSubtitle";
import VoiceWave from "@/components/VoiceWave";
import {
  defaultQuestionCount,
  getSavedInterviewSettings,
  getSavedQuestionCount,
  subscribeToInterviewSettings,
} from "@/lib/interviewSettings";
import {
  isDrawnQuestionsResponse,
  type DrawnQuestion,
} from "@/types/questionCategories";
import type { InterviewPhase, WaveState } from "@/types/interview";

const initialTimerSeconds = 5 * 60 + 32;

export default function Home() {
  const [phase, setPhase] = useState<InterviewPhase>("ready");
  const [questions, setQuestions] = useState<DrawnQuestion[]>([]);
  const [resumePhase, setResumePhase] = useState<"speaking" | "listening">(
    "listening",
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [typedCharacters, setTypedCharacters] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(initialTimerSeconds);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const startRequestInProgress = useRef(false);
  const configuredQuestionCount = useSyncExternalStore(
    subscribeToInterviewSettings,
    getSavedQuestionCount,
    () => defaultQuestionCount,
  );

  const currentQuestion = questions[questionIndex]?.question_text ?? "";
  const characters = useMemo(() => Array.from(currentQuestion), [currentQuestion]);
  const partialQuestion = characters.slice(0, typedCharacters).join("");
  const showingFullQuestion =
    phase === "listening" || (phase === "paused" && resumePhase === "listening");
  const subtitle =
    showingFullQuestion || phase === "complete"
      ? currentQuestion
      : partialQuestion;

  useEffect(() => {
    if (phase !== "speaking") return;

    if (typedCharacters >= characters.length) {
      const timeout = window.setTimeout(() => setPhase("listening"), 650);
      return () => window.clearTimeout(timeout);
    }

    const character = characters[typedCharacters];
    const pauseAfterPunctuation = /[，。？！；：,!?]/u.test(character);
    const timeout = window.setTimeout(
      () => setTypedCharacters((count) => count + 1),
      pauseAfterPunctuation ? 400 : 120,
    );

    return () => window.clearTimeout(timeout);
  }, [characters, phase, typedCharacters]);

  useEffect(() => {
    if (phase !== "speaking" && phase !== "listening") return;

    const interval = window.setInterval(
      () => setElapsedSeconds((seconds) => seconds + 1),
      1000,
    );
    return () => window.clearInterval(interval);
  }, [phase]);

  const startInterview = async () => {
    if (startRequestInProgress.current) return;

    startRequestInProgress.current = true;
    setIsStarting(true);
    setStartError(null);
    setSettingsOpen(false);

    try {
      const settings = getSavedInterviewSettings();
      const response = await fetch("/api/questions/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          questionCount: settings.questionCount,
          selectedCategories: settings.selectedCategories,
        }),
      });

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new Error("抽題服務回傳了無法讀取的資料，請重新嘗試。");
      }

      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "抽題失敗，請重新嘗試。";
        throw new Error(message);
      }

      if (!isDrawnQuestionsResponse(payload, settings.questionCount)) {
        throw new Error("抽題服務回傳的題目格式不正確，請重新嘗試。");
      }

      setQuestions(payload.questions);
      setQuestionIndex(0);
      setTypedCharacters(0);
      setElapsedSeconds(initialTimerSeconds);
      setPhase("speaking");
    } catch (error) {
      setStartError(
        error instanceof Error ? error.message : "抽題失敗，請重新嘗試。",
      );
    } finally {
      startRequestInProgress.current = false;
      setIsStarting(false);
    }
  };

  const togglePause = () => {
    if (phase === "paused") {
      setPhase(resumePhase);
      return;
    }

    if (phase === "speaking" || phase === "listening") {
      setResumePhase(phase);
      setPhase("paused");
    }
  };

  const completeAnswer = () => {
    if (phase !== "listening") return;

    if (questionIndex === questions.length - 1) {
      setPhase("complete");
      return;
    }

    setQuestionIndex((index) => index + 1);
    setTypedCharacters(0);
    setPhase("speaking");
  };

  const restartInterview = () => {
    setQuestions([]);
    setQuestionIndex(0);
    setTypedCharacters(0);
    setElapsedSeconds(initialTimerSeconds);
    setStartError(null);
    setPhase("ready");
  };

  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const sessionLocked =
    isStarting ||
    phase === "speaking" ||
    phase === "listening" ||
    phase === "paused";
  const totalQuestions =
    phase === "ready" ? configuredQuestionCount : questions.length;

  const waveState: WaveState =
    phase === "ready" || phase === "complete"
      ? "idle"
      : phase === "paused"
        ? "paused"
        : phase;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden">
      <InterviewHeader
        elapsedSeconds={elapsedSeconds}
        onToggleSettings={() => setSettingsOpen((open) => !open)}
        questionNumber={questionIndex + 1}
        settingsOpen={settingsOpen}
        totalQuestions={totalQuestions}
      />

      <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 sm:gap-3">
        <InterviewSubtitle phase={phase} text={subtitle} />
        <div className="h-[clamp(145px,24vh,220px)] w-[85vw] max-w-[660px]">
          <VoiceWave state={waveState} />
        </div>
      </main>

      <footer className="flex-none pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-2 sm:pb-10">
        <InterviewControls
          onAnswerComplete={completeAnswer}
          onEnd={() => setPhase("complete")}
          onRestart={restartInterview}
          onStart={startInterview}
          onTogglePause={togglePause}
          phase={phase}
          isStarting={isStarting}
          startError={startError}
        />
        {startError && (
          <p
            className="mx-auto mt-3 max-w-md px-4 text-center text-xs leading-5 text-rose-200/80"
            role="alert"
          >
            {startError}
          </p>
        )}
        {phase === "listening" && (
          <p className="mt-4 text-center text-[11px] tracking-wide text-white/30">
            模擬回答中 · 無需開啟麥克風
          </p>
        )}
      </footer>
      {settingsOpen && (
        <InterviewSettingsModal
          onClose={closeSettings}
          sessionLocked={sessionLocked}
        />
      )}
    </div>
  );
}
