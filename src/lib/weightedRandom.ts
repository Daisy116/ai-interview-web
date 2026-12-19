import type { QuestionBankQuestion } from "@/types/questionCategories";

export class InsufficientQuestionsError extends Error {
  readonly requestedCount: number;
  readonly availableCount: number;

  constructor(
    requestedCount: number,
    availableCount: number,
  ) {
    super(
      `所選分類只有 ${availableCount} 題可用，無法抽取 ${requestedCount} 題。`,
    );
    this.name = "InsufficientQuestionsError";
    this.requestedCount = requestedCount;
    this.availableCount = availableCount;
  }
}

export function weightedRandomSample<T extends QuestionBankQuestion>(
  questions: readonly T[],
  questionCount: number,
  selectedCategories: readonly string[],
  random: () => number = Math.random,
): T[] {
  if (!Number.isSafeInteger(questionCount) || questionCount <= 0) {
    throw new RangeError("題數必須是正整數。");
  }

  if (
    selectedCategories.length === 0 ||
    selectedCategories.some(
      (category) => typeof category !== "string" || category.trim() === "",
    )
  ) {
    throw new RangeError("請至少選擇一個題目分類。");
  }

  const includeAll = selectedCategories.includes("ALL");
  const selectedCategorySet = new Set(selectedCategories);
  const uniqueQuestions = new Map<string, T>();

  for (const question of questions) {
    if (
      (!includeAll && !selectedCategorySet.has(question.category)) ||
      uniqueQuestions.has(question.question_id)
    ) {
      continue;
    }

    if (
      question.importance !== 1 &&
      question.importance !== 2 &&
      question.importance !== 3
    ) {
      throw new RangeError("題庫中包含無效的重要程度。");
    }

    uniqueQuestions.set(question.question_id, question);
  }

  if (questionCount > uniqueQuestions.size) {
    throw new InsufficientQuestionsError(questionCount, uniqueQuestions.size);
  }

  const remaining = [...uniqueQuestions.values()];
  const selected: T[] = [];

  while (selected.length < questionCount) {
    const totalWeight = remaining.reduce(
      (total, question) => total + question.importance,
      0,
    );
    const randomValue = random();
    if (!Number.isFinite(randomValue) || randomValue < 0 || randomValue >= 1) {
      throw new RangeError("隨機數值必須介於 0（含）與 1（不含）之間。");
    }

    let threshold = randomValue * totalWeight;
    let selectedIndex = remaining.length - 1;

    for (let index = 0; index < remaining.length; index += 1) {
      threshold -= remaining[index].importance;
      if (threshold < 0) {
        selectedIndex = index;
        break;
      }
    }

    selected.push(remaining[selectedIndex]);
    remaining.splice(selectedIndex, 1);
  }

  return selected;
}
