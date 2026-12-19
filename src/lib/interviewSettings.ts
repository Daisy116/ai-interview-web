export const interviewSettingsStorageKey = "ai-interview-settings";
export const interviewSettingsChangedEvent = "ai-interview-settings-changed";
export const defaultQuestionCount = 10;

export function getSavedQuestionCount() {
  if (typeof window === "undefined") return defaultQuestionCount;

  try {
    const saved = window.localStorage.getItem(interviewSettingsStorageKey);
    if (!saved) return defaultQuestionCount;

    const settings: unknown = JSON.parse(saved);
    if (
      typeof settings === "object" &&
      settings !== null &&
      "questionCount" in settings &&
      typeof settings.questionCount === "number" &&
      Number.isSafeInteger(settings.questionCount) &&
      settings.questionCount > 0
    ) {
      return settings.questionCount;
    }

    return defaultQuestionCount;
  } catch (error) {
    console.error("Unable to read the saved interview question count.", error);
    return defaultQuestionCount;
  }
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
