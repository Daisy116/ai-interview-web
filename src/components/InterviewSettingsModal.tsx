"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle, RotateCcw, X } from "lucide-react";
import type {
  QuestionCategoriesResponse,
  QuestionCategoryGroup,
} from "@/types/questionCategories";
import { isQuestionCategoriesResponse } from "@/types/questionCategories";
import {
  interviewSettingsChangedEvent,
  interviewSettingsStorageKey,
} from "@/lib/interviewSettings";

const allCategoriesValue = "ALL";
const questionCountOptions = [5, 10, 15, 20] as const;
const playbackRateOptions = [
  { value: 0.8, label: "0.8x", description: "慢速" },
  { value: 1, label: "1.0x", description: "標準" },
  { value: 1.2, label: "1.2x", description: "快速" },
] as const;

type QuestionCountOption = (typeof questionCountOptions)[number] | "custom";
type DraftSettings = {
  questionCountOption: QuestionCountOption;
  customQuestionCount: string;
  playbackRate: number;
  selectedCategories: string[];
};

const defaultDraft: DraftSettings = {
  questionCountOption: 10,
  customQuestionCount: "",
  playbackRate: 1,
  selectedCategories: [allCategoriesValue],
};

type InterviewSettingsModalProps = {
  onClose: () => void;
  sessionLocked: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function categoryId(questionType: string, category: string) {
  return JSON.stringify([questionType, category]);
}

function getCategoryIds(groups: QuestionCategoryGroup[]) {
  return groups.flatMap((group) =>
    group.categories.map((category) =>
      categoryId(group.question_type, category.category),
    ),
  );
}

function normalizeSelection(selected: string[], groups: QuestionCategoryGroup[]) {
  if (selected.includes(allCategoriesValue)) return [allCategoriesValue];

  const availableIds = new Set(getCategoryIds(groups));
  const filtered = [...new Set(selected)].filter((id) => availableIds.has(id));

  return filtered.length > 0 && filtered.length === availableIds.size
    ? [allCategoriesValue]
    : filtered;
}

function selectedIdsFor(
  selection: string[],
  allIds: string[],
): string[] {
  if (selection.includes(allCategoriesValue)) return allIds;

  const availableIds = new Set(allIds);
  return [...new Set(selection)].filter((id) => availableIds.has(id));
}

function readStoredSettings(): {
  draft: DraftSettings;
  notice: string | null;
} {
  try {
    const stored = window.localStorage.getItem(interviewSettingsStorageKey);
    if (!stored) return { draft: defaultDraft, notice: null };

    const value: unknown = JSON.parse(stored);
    if (!isRecord(value)) {
      return {
        draft: defaultDraft,
        notice: "儲存的設定格式無效，已載入預設值。",
      };
    }

    const hasValidQuestionCount =
      typeof value.questionCount === "number" &&
      Number.isSafeInteger(value.questionCount) &&
      value.questionCount > 0;
    const storedQuestionCount = hasValidQuestionCount
      ? value.questionCount
      : defaultDraft.questionCountOption;
    const preset = questionCountOptions.find(
      (option) => option === storedQuestionCount,
    );
    const storedPlaybackRate = playbackRateOptions.find(
      (option) => option.value === value.playbackRate,
    )?.value;
    const hasValidPlaybackRate = storedPlaybackRate !== undefined;
    const playbackRate =
      storedPlaybackRate ?? defaultDraft.playbackRate;
    const hasValidCategories =
      Array.isArray(value.selectedCategories) &&
      value.selectedCategories.every(
        (category): category is string => typeof category === "string",
      );
    const selectedCategories = Array.isArray(value.selectedCategories)
      ? value.selectedCategories.filter(
          (category): category is string => typeof category === "string",
        )
      : defaultDraft.selectedCategories;
    const notice =
      !hasValidQuestionCount ||
      !hasValidPlaybackRate ||
      !hasValidCategories
        ? "部分儲存設定無效，已使用可用的預設值。"
        : null;

    return {
      draft: {
        questionCountOption: preset ?? "custom",
        customQuestionCount: preset ? "" : String(storedQuestionCount),
        playbackRate,
        selectedCategories: selectedCategories.includes(allCategoriesValue)
          ? [allCategoriesValue]
          : selectedCategories,
      },
      notice,
    };
  } catch {
    return {
      draft: defaultDraft,
      notice: "無法讀取先前設定，已載入預設值。",
    };
  }
}

function IndeterminateCheckbox({
  checked,
  indeterminate,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  indeterminate: boolean;
  disabled?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      aria-label={label}
      checked={checked}
      className="size-4 shrink-0 cursor-pointer accent-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
      disabled={disabled}
      onChange={(event) => onChange(event.currentTarget.checked)}
      ref={inputRef}
      type="checkbox"
    />
  );
}

function RadioOption<T extends string | number>({
  checked,
  description,
  disabled,
  label,
  name,
  onChange,
  value,
}: {
  checked: boolean;
  description?: string;
  disabled?: boolean;
  label: string;
  name: string;
  onChange: (value: T) => void;
  value: T;
}) {
  return (
    <label
      className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 transition ${
        checked
          ? "border-cyan-300/45 bg-cyan-300/[0.09] text-cyan-100"
          : "border-white/[0.08] bg-white/[0.025] text-white/65 hover:border-white/20 hover:bg-white/[0.05]"
      } ${disabled ? "cursor-not-allowed opacity-45 hover:border-white/[0.08] hover:bg-white/[0.025]" : ""}`}
    >
      <input
        checked={checked}
        className="size-4 accent-cyan-300"
        disabled={disabled}
        name={name}
        onChange={() => onChange(value)}
        type="radio"
        value={value}
      />
      <span className="flex min-w-0 items-baseline gap-1.5">
        <span className="whitespace-nowrap text-sm font-medium">{label}</span>
        {description && (
          <span className="whitespace-nowrap text-xs text-white/40">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

export default function InterviewSettingsModal({
  onClose,
  sessionLocked,
}: InterviewSettingsModalProps) {
  const [storedSettings] = useState(readStoredSettings);
  const [draft, setDraft] = useState<DraftSettings>(storedSettings.draft);
  const [storageNotice, setStorageNotice] = useState<string | null>(
    storedSettings.notice,
  );
  const [categories, setCategories] =
    useState<QuestionCategoriesResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();

    const loadCategories = async () => {
      try {
        const response = await fetch("/api/questions/categories", {
          cache: "no-store",
          signal: controller.signal,
        });

        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          if (!controller.signal.aborted) {
            setLoadError("分類服務回傳了無法讀取的資料。");
          }
          return;
        }

        if (controller.signal.aborted) return;

        if (!response.ok) {
          const message =
            isRecord(payload) && typeof payload.error === "string"
              ? payload.error
              : "題目分類載入失敗，請重新載入。";
          setLoadError(message);
          return;
        }

        if (!isQuestionCategoriesResponse(payload)) {
          setLoadError("分類服務回傳的資料格式不正確。");
          return;
        }

        setCategories(payload);
        setDraft((current) => ({
          ...current,
          selectedCategories: normalizeSelection(
            current.selectedCategories,
            payload.groups,
          ),
        }));
      } catch {
        if (!controller.signal.aborted) {
          setLoadError("無法載入題目分類，請檢查服務狀態後重新載入。");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    void loadCategories();

    return () => controller.abort();
  }, [reloadVersion]);

  const groups = useMemo(() => categories?.groups ?? [], [categories]);
  const categoryIds = useMemo(() => getCategoryIds(groups), [groups]);
  const selectedIds = useMemo(
    () => selectedIdsFor(draft.selectedCategories, categoryIds),
    [categoryIds, draft.selectedCategories],
  );
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedCategoryCount = selectedIds.length;
  const selectedQuestionCount = groups.reduce(
    (total, group) =>
      total +
      group.categories.reduce(
        (groupTotal, category) =>
          groupTotal +
          (selectedIdSet.has(categoryId(group.question_type, category.category))
            ? category.count
            : 0),
        0,
      ),
    0,
  );
  const questionCount =
    draft.questionCountOption === "custom"
      ? Number(draft.customQuestionCount)
      : draft.questionCountOption;
  const isQuestionCountValid =
    draft.questionCountOption !== "custom" ||
    (/^\d+$/.test(draft.customQuestionCount) &&
      Number.isSafeInteger(questionCount) &&
      questionCount > 0);

  let validationMessage: string | null = null;
  if (isLoading) {
    validationMessage = "正在載入題目分類…";
  } else if (loadError) {
    validationMessage = "分類資料載入成功後才能儲存設定。";
  } else if (!categories || categoryIds.length === 0) {
    validationMessage = "目前沒有可選擇的題目分類。";
  } else if (selectedCategoryCount === 0) {
    validationMessage = "請至少選擇一個題目分類。";
  } else if (!isQuestionCountValid) {
    validationMessage = "自訂題數必須是正整數。";
  } else if (questionCount > selectedQuestionCount) {
    validationMessage = `題數不可超過已選分類的 ${selectedQuestionCount} 題。`;
  }

  const canSave = validationMessage === null;

  const updateSelection = (next: string[]) => {
    setDraft((current) => ({
      ...current,
      selectedCategories: normalizeSelection(next, groups),
    }));
  };

  const toggleAllCategories = () => {
    updateSelection(
      selectedCategoryCount === categoryIds.length
        ? []
        : [allCategoriesValue],
    );
  };

  const toggleGroup = (group: QuestionCategoryGroup) => {
    const groupIds = group.categories.map((category) =>
      categoryId(group.question_type, category.category),
    );
    const next = new Set(selectedIds);
    const allGroupSelected = groupIds.every((id) => next.has(id));

    for (const id of groupIds) {
      if (allGroupSelected) next.delete(id);
      else next.add(id);
    }

    updateSelection([...next]);
  };

  const toggleCategory = (id: string, selected: boolean) => {
    const next = new Set(selectedIds);
    if (selected) next.add(id);
    else next.delete(id);
    updateSelection([...next]);
  };

  const restoreDefaults = () => {
    setDraft((current) =>
      sessionLocked
        ? { ...current, playbackRate: defaultDraft.playbackRate }
        : defaultDraft,
    );
    setStorageNotice(null);
  };

  const reloadCategories = () => {
    setCategories(null);
    setIsLoading(true);
    setLoadError(null);
    setReloadVersion((version) => version + 1);
  };

  const saveSettings = () => {
    if (!canSave || !categories) return;

    const settings = {
      questionCount,
      playbackRate: draft.playbackRate,
      selectedCategories:
        selectedCategoryCount === categoryIds.length
          ? [allCategoriesValue]
          : selectedIds,
    };

    try {
      window.localStorage.setItem(
        interviewSettingsStorageKey,
        JSON.stringify(settings),
      );
      window.dispatchEvent(new Event(interviewSettingsChangedEvent));
      onClose();
    } catch {
      setStorageNotice("無法儲存設定，請檢查瀏覽器的儲存空間權限。");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02040c]/75 p-3 backdrop-blur-md sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="interview-settings-title"
        aria-modal="true"
        className="flex max-h-[90dvh] w-full max-w-[760px] flex-col overflow-hidden rounded-[24px] border border-white/[0.11] bg-[#090e1f]/95 shadow-[0_32px_120px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
        ref={dialogRef}
        role="dialog"
      >
        <header className="flex flex-none items-center justify-between border-b border-white/[0.08] px-5 py-4 sm:px-7 sm:py-5">
          <div>
            <h2
              className="text-lg font-semibold tracking-wide text-white/90 sm:text-xl"
              id="interview-settings-title"
            >
              面試設定
            </h2>
            <p className="mt-1 text-xs text-white/40 sm:text-sm">
              依照你的需求調整練習內容
            </p>
          </div>
          <button
            aria-label="關閉設定"
            className="flex size-9 items-center justify-center rounded-full text-white/50 transition hover:bg-white/[0.08] hover:text-white"
            onClick={onClose}
            ref={closeButtonRef}
            type="button"
          >
            <X aria-hidden="true" size={19} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          <section aria-labelledby="question-count-heading">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3
                className="text-sm font-medium text-white/85"
                id="question-count-heading"
              >
                面試題數
              </h3>
              <span className="text-[11px] text-white/35">
                {sessionLocked ? "面試進行中，題數已鎖定" : "選擇本次練習題數"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3 sm:grid-cols-5">
              {questionCountOptions.map((option) => (
                <RadioOption
                  checked={draft.questionCountOption === option}
                  key={option}
                  label={`${option} 題`}
                  disabled={sessionLocked}
                  name="question-count"
                  onChange={(value) =>
                    setDraft((current) => ({
                      ...current,
                      questionCountOption: value,
                    }))
                  }
                  value={option}
                />
              ))}
              <RadioOption
                checked={draft.questionCountOption === "custom"}
                disabled={sessionLocked}
                label="自訂"
                name="question-count"
                onChange={(value) =>
                  setDraft((current) => ({
                    ...current,
                    questionCountOption: value,
                  }))
                }
                value="custom"
              />
            </div>
            {draft.questionCountOption === "custom" && (
              <label className="mt-3 flex max-w-[250px] items-center gap-3 text-xs text-white/50">
                自訂題數
                <input
                  aria-label="自訂面試題數"
                  className="h-10 w-28 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-cyan-300/50"
                  disabled={sessionLocked}
                  inputMode="numeric"
                  min="1"
                  onChange={(event) => {
                    const customQuestionCount = event.currentTarget.value;
                    setDraft((current) => ({
                      ...current,
                      customQuestionCount,
                    }));
                  }}
                  placeholder="輸入題數"
                  step="1"
                  type="number"
                  value={draft.customQuestionCount}
                />
              </label>
            )}
          </section>

          <section
            aria-labelledby="playback-rate-heading"
            className="mt-6 border-t border-white/[0.07] pt-5"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3
                className="text-sm font-medium text-white/85"
                id="playback-rate-heading"
              >
                語音速度
              </h3>
              <span className="text-[11px] text-white/35">調整題目播放速度</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {playbackRateOptions.map((option) => (
                <RadioOption
                  checked={draft.playbackRate === option.value}
                  description={option.description}
                  key={option.value}
                  label={option.label}
                  name="playback-rate"
                  onChange={(value) =>
                    setDraft((current) => ({ ...current, playbackRate: value }))
                  }
                  value={option.value}
                />
              ))}
            </div>
          </section>

          <section
            aria-labelledby="question-categories-heading"
            className="mt-6 border-t border-white/[0.07] pt-5"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3
                  className="text-sm font-medium text-white/85"
                  id="question-categories-heading"
                >
                  題目分類
                </h3>
                <p className="mt-1 text-[11px] text-white/35">
                  {sessionLocked
                    ? "面試進行中，題目分類已鎖定"
                    : "選取希望練習的題目類別"}
                </p>
              </div>
              {loadError && (
                <button
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-200/15 px-3 py-2 text-xs text-cyan-100/80 transition hover:bg-cyan-200/[0.08]"
                  onClick={reloadCategories}
                  type="button"
                >
                  <RotateCcw aria-hidden="true" size={13} />
                  重新載入
                </button>
              )}
            </div>

            {isLoading ? (
              <div
                aria-live="polite"
                className="flex min-h-36 items-center justify-center gap-2 text-sm text-white/45"
              >
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin text-cyan-200/70"
                  size={17}
                />
                正在載入題目分類…
              </div>
            ) : loadError ? (
              <div
                className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-xl border border-rose-300/10 bg-rose-300/[0.035] px-4 text-center"
                role="alert"
              >
                <p className="text-sm text-rose-100/80">{loadError}</p>
                <p className="text-xs text-white/35">
                  檢查分類服務後再試一次。
                </p>
              </div>
            ) : categoryIds.length === 0 ? (
              <div className="flex min-h-36 items-center justify-center rounded-xl border border-white/[0.07] text-sm text-white/40">
                目前沒有可用的題目分類。
              </div>
            ) : (
              <div className="space-y-3">
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-cyan-200/15 bg-cyan-200/[0.045] px-3.5 py-2.5 transition hover:bg-cyan-200/[0.075]">
                  <IndeterminateCheckbox
                    checked={selectedCategoryCount === categoryIds.length}
                    disabled={sessionLocked}
                    indeterminate={
                      selectedCategoryCount > 0 &&
                      selectedCategoryCount < categoryIds.length
                    }
                    label="全部題目"
                    onChange={toggleAllCategories}
                  />
                  <span className="flex-1 text-sm font-medium text-white/85">
                    全部題目
                  </span>
                  <span className="text-xs tabular-nums text-white/40">
                    {categories?.total ?? 0} 題
                  </span>
                </label>

                {groups.map((group, groupIndex) => {
                  const groupIds = group.categories.map((category) =>
                    categoryId(group.question_type, category.category),
                  );
                  const groupSelectedCount = groupIds.filter((id) =>
                    selectedIdSet.has(id),
                  ).length;

                  return (
                    <section
                      aria-labelledby={`category-group-${groupIndex}`}
                      className="rounded-xl border border-white/[0.075] bg-white/[0.018] p-3.5 sm:p-4"
                      key={`${group.question_type}-${groupIndex}`}
                    >
                      <label className="flex cursor-pointer items-center gap-3">
                        <IndeterminateCheckbox
                          checked={
                            groupIds.length > 0 &&
                            groupSelectedCount === groupIds.length
                          }
                          disabled={sessionLocked || groupIds.length === 0}
                          indeterminate={
                            groupSelectedCount > 0 &&
                            groupSelectedCount < groupIds.length
                          }
                          label={group.question_type}
                          onChange={() => toggleGroup(group)}
                        />
                        <span
                          className="flex-1 text-sm font-medium text-white/80"
                          id={`category-group-${groupIndex}`}
                        >
                          {group.question_type}
                        </span>
                        <span className="text-xs tabular-nums text-white/35">
                          {group.count} 題
                        </span>
                      </label>

                      {group.categories.length > 0 ? (
                        <div className="mt-3 grid gap-1.5 border-t border-white/[0.06] pt-2.5 sm:grid-cols-2">
                          {group.categories.map((category) => {
                            const id = categoryId(
                              group.question_type,
                              category.category,
                            );

                            return (
                              <label
                                className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 transition hover:bg-white/[0.04]"
                                key={id}
                              >
                                <IndeterminateCheckbox
                                  checked={selectedIdSet.has(id)}
                                  disabled={sessionLocked}
                                  indeterminate={false}
                                  label={category.category}
                                  onChange={(selected) =>
                                    toggleCategory(id, selected)
                                  }
                                />
                                <span className="flex-1 text-xs leading-5 text-white/60">
                                  {category.category}
                                </span>
                                <span className="text-[11px] tabular-nums text-white/30">
                                  {category.count}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-3 border-t border-white/[0.06] pt-3 text-xs text-white/35">
                          此分類目前沒有題目。
                        </p>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <footer className="flex flex-none flex-col gap-3 border-t border-white/[0.08] bg-[#080d1b]/90 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/75 sm:text-sm">
              已選擇 {selectedCategoryCount} 個分類，共{" "}
              {selectedQuestionCount} 題
            </p>
            {(validationMessage || storageNotice) && (
              <p
                className={`mt-1 text-[11px] leading-4 ${
                  storageNotice && !validationMessage
                    ? "text-amber-100/65"
                    : "text-amber-100/70"
                }`}
                role="status"
              >
                {storageNotice ?? validationMessage}
              </p>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:flex sm:shrink-0">
            <button
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs text-white/55 transition hover:bg-white/[0.06] hover:text-white/85 sm:px-3.5 sm:text-sm"
              onClick={restoreDefaults}
              type="button"
            >
              <RotateCcw aria-hidden="true" size={14} />
              恢復預設
            </button>
            <button
              className="min-h-10 rounded-lg border border-white/[0.09] px-3 text-xs text-white/70 transition hover:border-white/20 hover:bg-white/[0.04] sm:px-4 sm:text-sm"
              onClick={onClose}
              type="button"
            >
              取消
            </button>
            <button
              className="min-h-10 rounded-lg border border-cyan-200/30 bg-cyan-200/[0.13] px-3 text-xs font-medium text-cyan-50 transition hover:bg-cyan-200/20 disabled:cursor-not-allowed disabled:border-white/[0.07] disabled:bg-white/[0.035] disabled:text-white/25 sm:px-4 sm:text-sm"
              disabled={!canSave}
              onClick={saveSettings}
              type="button"
            >
              儲存設定
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
