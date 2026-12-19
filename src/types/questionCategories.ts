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

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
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
