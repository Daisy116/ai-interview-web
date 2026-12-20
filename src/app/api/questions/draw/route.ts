import { createHash } from "node:crypto";
import { fetchN8nQuestionBank } from "@/lib/server/n8nQuestionBank";
import {
  InsufficientQuestionsError,
  weightedRandomSample,
} from "@/lib/weightedRandom";
import {
  isQuestionBankResponse,
  type DrawnQuestion,
} from "@/types/questionCategories";

function errorResponse(message: string, status: number) {
  return Response.json(
    { error: message },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

function isDrawRequest(
  value: unknown,
): value is { questionCount: number; selectedCategories: string[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "questionCount" in value &&
    typeof value.questionCount === "number" &&
    Number.isSafeInteger(value.questionCount) &&
    value.questionCount > 0 &&
    "selectedCategories" in value &&
    Array.isArray(value.selectedCategories) &&
    value.selectedCategories.length > 0 &&
    value.selectedCategories.every(
      (category) => typeof category === "string" && category.trim() !== "",
    )
  );
}

export async function POST(request: Request) {
  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return errorResponse("請求內容不是有效的 JSON。", 400);
  }

  if (!isDrawRequest(requestBody)) {
    return errorResponse("題數或題目分類格式不正確。", 400);
  }

  const result = await fetchN8nQuestionBank(true);
  if (!result.ok) return errorResponse(result.error, result.status);

  if (!isQuestionBankResponse(result.payload)) {
    return errorResponse("題目服務回傳的資料格式不正確。", 502);
  }

  let questions: DrawnQuestion[];
  try {
    questions = weightedRandomSample(
      result.payload.questions,
      requestBody.questionCount,
      requestBody.selectedCategories,
    ).map(({ question_id, question_text, audio_text_hash, audio_voice }) => ({
      question_id,
      question_text,
      audio_text_hash:
        audio_text_hash?.trim() ||
        createHash("sha256").update(question_text).digest("hex"),
      audio_voice: audio_voice?.trim() || "default",
    }));
  } catch (error) {
    if (error instanceof InsufficientQuestionsError) {
      return errorResponse(error.message, 422);
    }

    if (error instanceof RangeError) {
      return errorResponse(error.message, 400);
    }

    throw error;
  }

  return Response.json(
    { questions },
    { headers: { "Cache-Control": "no-store" } },
  );
}
