export const interviewSettingsStorageKey = "ai-interview-settings";
export const interviewSettingsChangedEvent = "ai-interview-settings-changed";
export const defaultQuestionCount = 10;

export type SavedInterviewSettings = {
  questionCount: number;
  playbackRate: number;
  selectedCategories: string[];
};

const defaultInterviewSettings: SavedInterviewSettings = {
  questionCount: defaultQuestionCount,
  playbackRate: 1,
  selectedCategories: ["ALL"],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function categoryNameFromStoredValue(value: string) {
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      Array.isArray(parsed) &&
      parsed.length === 2 &&
      typeof parsed[1] === "string"
    ) {
      return parsed[1];
    }
  } catch {
    return value;
  }

  return value;
}

export function getSavedInterviewSettings(): SavedInterviewSettings {
  if (typeof window === "undefined") return defaultInterviewSettings;

  try {
    const saved = window.localStorage.getItem(interviewSettingsStorageKey);
    if (!saved) return defaultInterviewSettings;

    const settings: unknown = JSON.parse(saved);
    if (!isRecord(settings)) {
      return defaultInterviewSettings;
    }

    const questionCount =
      typeof settings.questionCount === "number" &&
      Number.isSafeInteger(settings.questionCount) &&
      settings.questionCount > 0
        ? settings.questionCount
        : defaultQuestionCount;
    const playbackRate =
      settings.playbackRate === 0.8 ||
      settings.playbackRate === 1 ||
      settings.playbackRate === 1.2
        ? settings.playbackRate
        : 1;
    const selectedCategories =
      Array.isArray(settings.selectedCategories) &&
      settings.selectedCategories.length > 0 &&
      settings.selectedCategories.every(
        (category): category is string =>
          typeof category === "string" && category.trim() !== "",
      )
        ? settings.selectedCategories
        : ["ALL"];

    return {
      questionCount,
      playbackRate,
      selectedCategories: selectedCategories.includes("ALL")
        ? ["ALL"]
        : [...new Set(selectedCategories.map(categoryNameFromStoredValue))],
    };
  } catch (error) {
    console.error("Unable to read the saved interview settings.", error);
    return defaultInterviewSettings;
  }
}

export function getSavedQuestionCount() {
  return getSavedInterviewSettings().questionCount;
}

export function subscribeToInterviewSettings(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};

  window.addEventListener("storage", onStoreChange);
  window.addEventListener(interviewSettingsChangedEvent, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(interviewSettingsChangedEvent, onStoreChange);
  };
}
