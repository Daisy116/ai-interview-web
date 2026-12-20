import type { DrawnQuestion } from "@/types/questionCategories";
import { hasMp3Frame } from "@/lib/mp3";

const audioPromises = new Map<string, Promise<Blob>>();
const audioControllers = new Map<string, AbortController>();
let prefetchGeneration = 0;

function questionAudioKey(question: DrawnQuestion) {
  return JSON.stringify([
    question.question_id,
    question.audio_text_hash,
    question.audio_voice,
  ]);
}

export function getQuestionAudio(question: DrawnQuestion): Promise<Blob> {
  const key = questionAudioKey(question);
  const cached = audioPromises.get(key);
  if (cached) return cached;

  const controller = new AbortController();
  audioControllers.set(key, controller);
  const params = new URLSearchParams({
    audio_text_hash: question.audio_text_hash,
    audio_voice: question.audio_voice,
  });
  const request = fetch(
    `/api/questions/audio/${encodeURIComponent(question.question_id)}?${params}`,
    { signal: controller.signal },
  )
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(
          response.status === 404
            ? "找不到題目或對應音檔。"
            : "無法載入面試官語音，請重新嘗試。",
        );
      }

      const contentType = response.headers.get("content-type")?.split(";")[0].trim();
      const blob = await response.blob();
      const bytes = new Uint8Array(
        await blob.slice(0, Math.min(blob.size, 1_048_576)).arrayBuffer(),
      );
      if (contentType !== "audio/mpeg" || !hasMp3Frame(bytes)) {
        throw new Error("載入的音檔格式無效，請重新嘗試。");
      }
      if (blob.size === 0) throw new Error("載入的音檔內容為空，請重新嘗試。");
      return blob;
    })
    .catch((error: unknown) => {
      if (audioPromises.get(key) === request) audioPromises.delete(key);
      throw error;
    })
    .finally(() => {
      if (audioControllers.get(key) === controller) {
        audioControllers.delete(key);
      }
    });

  audioPromises.set(key, request);
  return request;
}

export async function prefetchQuestionAudioWindow(
  questions: DrawnQuestion[],
  currentIndex: number,
) {
  const generation = ++prefetchGeneration;
  const windowQuestions = questions.slice(currentIndex, currentIndex + 3);
  const retainedKeys = new Set(windowQuestions.map(questionAudioKey));

  for (const [key, controller] of audioControllers) {
    if (!retainedKeys.has(key)) {
      controller.abort();
      audioControllers.delete(key);
    }
  }
  for (const key of audioPromises.keys()) {
    if (!retainedKeys.has(key)) audioPromises.delete(key);
  }

  for (const question of windowQuestions.slice(1)) {
    if (generation !== prefetchGeneration) return;
    try {
      await getQuestionAudio(question);
    } catch {
      // Prefetch failures must not block playback of the current question.
    }
  }
  if (generation !== prefetchGeneration) return;
}

export function clearQuestionAudioCache() {
  prefetchGeneration += 1;
  for (const controller of audioControllers.values()) controller.abort();
  audioControllers.clear();
  audioPromises.clear();
}
