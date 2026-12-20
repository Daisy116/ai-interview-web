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
import useQuestionAudio from "@/hooks/useQuestionAudio";
import {
  clearQuestionAudioCache,
  prefetchQuestionAudioWindow,
} from "@/lib/questionAudioCache";
import {
  defaultQuestionCount,
  getSavedInterviewSettings,
  getSavedQuestionCount,
  interviewSettingsChangedEvent,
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
  const [resumePhase, setResumePhase] = useState<
    "loading" | "speaking" | "listening"
  >("listening");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(initialTimerSeconds);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const startRequestInProgress = useRef(false);
  const startedAudioQuestion = useRef<string | null>(null);
  const configuredQuestionCount = useSyncExternalStore(
    subscribeToInterviewSettings,
    getSavedQuestionCount,
    () => defaultQuestionCount,
  );

  const handleAudioEnded = useCallback(() => setPhase("listening"), []);
  const handleAudioPlaying = useCallback(() => {
    setPhase((current) => (current === "loading" ? "speaking" : current));
  }, []);
  const {
    analyser,
    loadAndPlay,
    pause: pauseAudio,
    progress: audioProgress,
    resume: resumeAudio,
    retry: retryAudio,
    skip: skipAudio,
    status: audioStatus,
    stop: stopAudio,
    updatePlaybackRate: applyPlaybackRate,
  } = useQuestionAudio({
    onEnded: handleAudioEnded,
    onPlaying: handleAudioPlaying,
  });

  const currentQuestion = questions[questionIndex];
  const currentQuestionText = currentQuestion?.question_text ?? "";
  const characters = useMemo(
    () => Array.from(currentQuestionText),
    [currentQuestionText],
  );
  const subtitle =
    phase === "listening" ||
    (phase === "paused" && resumePhase === "listening") ||
    phase === "complete" ||
    audioStatus === "error" ||
    audioStatus === "ended"
      ? currentQuestionText
      : characters
          .slice(0, Math.floor(characters.length * audioProgress))
          .join("");

  useEffect(() => {
    if (phase !== "loading" || !currentQuestion) return;

    const key = [
      currentQuestion.question_id,
      currentQuestion.audio_text_hash,
      currentQuestion.audio_voice,
    ].join(":");
    if (startedAudioQuestion.current === key) return;

    startedAudioQuestion.current = key;
    void loadAndPlay(currentQuestion, playbackRate);
    void prefetchQuestionAudioWindow(questions, questionIndex);
  }, [currentQuestion, loadAndPlay, phase, playbackRate, questionIndex, questions]);

  useEffect(() => {
    if (phase !== "speaking" && phase !== "listening") return;

    const interval = window.setInterval(
      () => setElapsedSeconds((seconds) => seconds + 1),
      1000,
    );
    return () => window.clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    const syncPlaybackRate = () => {
      setPlaybackRate(getSavedInterviewSettings().playbackRate);
    };

    window.addEventListener(interviewSettingsChangedEvent, syncPlaybackRate);
    window.addEventListener("storage", syncPlaybackRate);
    syncPlaybackRate();

    return () => {
      window.removeEventListener(interviewSettingsChangedEvent, syncPlaybackRate);
      window.removeEventListener("storage", syncPlaybackRate);
    };
  }, []);

  useEffect(() => {
    applyPlaybackRate(playbackRate);
  }, [applyPlaybackRate, playbackRate]);

  useEffect(() => () => clearQuestionAudioCache(), []);

  const startInterview = async () => {
    if (startRequestInProgress.current) return;

    startRequestInProgress.current = true;
    stopAudio();
    clearQuestionAudioCache();
    startedAudioQuestion.current = null;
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

      setPlaybackRate(settings.playbackRate);
      setQuestions(payload.questions);
      setQuestionIndex(0);
      setElapsedSeconds(initialTimerSeconds);
      setPhase("loading");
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
      if (resumePhase === "loading" || resumePhase === "speaking") {
        resumeAudio();
      }
      setPhase(resumePhase);
      return;
    }

    if (phase === "loading" || phase === "speaking" || phase === "listening") {
      setResumePhase(phase);
      if (phase === "loading" || phase === "speaking") pauseAudio();
      setPhase("paused");
    }
  };

  const completeAnswer = () => {
    if (phase !== "listening") return;

    if (questionIndex === questions.length - 1) {
      stopAudio();
      clearQuestionAudioCache();
      setPhase("complete");
      return;
    }

    stopAudio();
    setQuestionIndex((index) => index + 1);
    setPhase("loading");
  };

  const endInterview = () => {
    stopAudio();
    clearQuestionAudioCache();
    setPhase("complete");
  };

  const restartInterview = () => {
    stopAudio();
    clearQuestionAudioCache();
    startedAudioQuestion.current = null;
    setQuestions([]);
    setQuestionIndex(0);
    setElapsedSeconds(initialTimerSeconds);
    setStartError(null);
    setPhase("ready");
  };

  const handleRetryAudio = () => {
    if (currentQuestion) retryAudio(currentQuestion, playbackRate);
  };

  const handleSkipAudio = () => {
    skipAudio();
    setPhase("listening");
  };

  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const sessionLocked =
    isStarting ||
    phase === "loading" ||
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
        : phase === "loading"
          ? "idle"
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
          <VoiceWave
            analyser={analyser}
            state={waveState}
          />
        </div>
      </main>

      <footer className="flex-none pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-2 sm:pb-10">
        <InterviewControls
          audioStatus={audioStatus}
          isStarting={isStarting}
          onAnswerComplete={completeAnswer}
          onEnd={endInterview}
          onManualPlay={resumeAudio}
          onRetryAudio={handleRetryAudio}
          onRestart={restartInterview}
          onSkipAudio={handleSkipAudio}
          onStart={startInterview}
          onTogglePause={togglePause}
          phase={phase}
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
