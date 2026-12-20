export type QuestionCategory = {
  category: string;
  count: number;
};

export type QuestionCategoryGroup = {
  question_type: string;
  count: number;
  categories: QuestionCategory[];
};

export type QuestionCategoriesResponse = {
  success: true;
  total: number;
  groups: QuestionCategoryGroup[];
};

export type QuestionBankQuestion = {
  question_id: string;
  question_type: string;
  category: string;
  question_text: string;
  importance: 1 | 2 | 3;
  audio_text_hash?: string;
  audio_voice?: string;
};

export type QuestionBankResponse = QuestionCategoriesResponse & {
  questions: QuestionBankQuestion[];
};

export type DrawnQuestion = Pick<
  QuestionBankQuestion,
  "question_id" | "question_text"
> & {
  audio_text_hash: string;
  audio_voice: string;
};

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isQuestionBankQuestion(value: unknown): value is QuestionBankQuestion {
  return (
    typeof value === "object" &&
    value !== null &&
    "question_id" in value &&
    typeof value.question_id === "string" &&
    value.question_id.trim() === value.question_id &&
    value.question_id.length > 0 &&
    "question_type" in value &&
    typeof value.question_type === "string" &&
    "category" in value &&
    typeof value.category === "string" &&
    "question_text" in value &&
    typeof value.question_text === "string" &&
    value.question_text.trim().length > 0 &&
    "importance" in value &&
    (value.importance === 1 ||
      value.importance === 2 ||
      value.importance === 3) &&
    (!("audio_text_hash" in value) ||
      typeof value.audio_text_hash === "string") &&
    (!("audio_voice" in value) || typeof value.audio_voice === "string")
  );
}

function isQuestionCategory(value: unknown): value is QuestionCategory {
  return (
    typeof value === "object" &&
    value !== null &&
    "category" in value &&
    typeof value.category === "string" &&
    "count" in value &&
    isNonNegativeInteger(value.count)
  );
}

function isQuestionCategoryGroup(
  value: unknown,
): value is QuestionCategoryGroup {
  return (
    typeof value === "object" &&
    value !== null &&
    "question_type" in value &&
    typeof value.question_type === "string" &&
    "count" in value &&
    isNonNegativeInteger(value.count) &&
    "categories" in value &&
    Array.isArray(value.categories) &&
    value.categories.every(isQuestionCategory)
  );
}

export function isQuestionCategoriesResponse(
  value: unknown,
): value is QuestionCategoriesResponse {
  if (
    typeof value !== "object" ||
    value === null ||
    !("success" in value) ||
    value.success !== true ||
    !("total" in value) ||
    !isNonNegativeInteger(value.total) ||
    !("groups" in value) ||
    !Array.isArray(value.groups)
  ) {
    return false;
  }

  return value.groups.every(isQuestionCategoryGroup);
}

export function isQuestionBankResponse(
  value: unknown,
): value is QuestionBankResponse {
  return (
    isQuestionCategoriesResponse(value) &&
    "questions" in value &&
    Array.isArray(value.questions) &&
    value.questions.every(isQuestionBankQuestion)
  );
}

export function isDrawnQuestionsResponse(
  value: unknown,
  expectedCount: number,
): value is { questions: DrawnQuestion[] } {
  if (
    typeof value !== "object" ||
    value === null ||
    !("questions" in value) ||
    !Array.isArray(value.questions) ||
    value.questions.length !== expectedCount
  ) {
    return false;
  }

  const questionIds = new Set<string>();
  for (const question of value.questions) {
    if (
      typeof question !== "object" ||
      question === null ||
      !("question_id" in question) ||
      typeof question.question_id !== "string" ||
      question.question_id.trim() !== question.question_id ||
      question.question_id.length === 0 ||
      !("question_text" in question) ||
      typeof question.question_text !== "string" ||
      question.question_text.trim().length === 0 ||
      !("audio_text_hash" in question) ||
      typeof question.audio_text_hash !== "string" ||
      question.audio_text_hash.length === 0 ||
      !("audio_voice" in question) ||
      typeof question.audio_voice !== "string" ||
      question.audio_voice.length === 0 ||
      questionIds.has(question.question_id)
    ) {
      return false;
    }

    questionIds.add(question.question_id);
  }

  return true;
}
