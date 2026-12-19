"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import InterviewControls from "@/components/InterviewControls";
import InterviewHeader from "@/components/InterviewHeader";
import InterviewSettingsModal from "@/components/InterviewSettingsModal";
import InterviewSubtitle from "@/components/InterviewSubtitle";
import VoiceWave from "@/components/VoiceWave";
import { mockQuestions } from "@/data/mockQuestions";
import {
  defaultQuestionCount,
  getSavedQuestionCount,
  subscribeToInterviewSettings,
} from "@/lib/interviewSettings";
import type { InterviewPhase, WaveState } from "@/types/interview";

const initialTimerSeconds = 5 * 60 + 32;

export default function Home() {
  const [phase, setPhase] = useState<InterviewPhase>("ready");
  const [resumePhase, setResumePhase] = useState<"speaking" | "listening">(
    "listening",
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [typedCharacters, setTypedCharacters] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(initialTimerSeconds);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const configuredQuestionCount = useSyncExternalStore(
    subscribeToInterviewSettings,
    getSavedQuestionCount,
    () => defaultQuestionCount,
  );

  const currentQuestion = mockQuestions[questionIndex];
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

  const startInterview = () => {
    setSettingsOpen(false);
    setTypedCharacters(0);
    setPhase("speaking");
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

    if (questionIndex === mockQuestions.length - 1) {
      setPhase("complete");
      return;
    }

    setQuestionIndex((index) => index + 1);
    setTypedCharacters(0);
    setPhase("speaking");
  };

  const restartInterview = () => {
    setQuestionIndex(0);
    setTypedCharacters(0);
    setElapsedSeconds(initialTimerSeconds);
    setPhase("ready");
  };

  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const sessionLocked =
    phase === "speaking" || phase === "listening" || phase === "paused";
  const totalQuestions =
    phase === "ready" ? configuredQuestionCount : mockQuestions.length;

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
        />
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
