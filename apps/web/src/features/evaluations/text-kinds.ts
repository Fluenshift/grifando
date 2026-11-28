// The Text Kinds the Writing Desk offers (TK-05, docs/specs/2026-11-23-text-kinds.md): each kind's
// label, and the Learner's last choice, kept in this browser's localStorage as a convenience.
// Every access is guarded: storage is missing outside a browser and throws when the browser
// blocks site data, and the Writing Desk then starts from other and remembers nothing.
import { TextKind } from "@grifando/contract";
import { Schema } from "effect";

/** What the Writing Desk calls each Text Kind. */
export const TEXT_KIND_LABELS: Readonly<Record<TextKind, string>> = {
  issue: "GitHub issue",
  other: "Other",
  prompt: "Prompt to an AI",
  "pull-request": "Pull request description",
};

/** Whether a value, such as a select's, is a Text Kind. */
export const isTextKind = Schema.is(TextKind);

/** Where this browser keeps the Learner's last choice. */
export const TEXT_KIND_STORAGE_KEY = "grifando:text-kind";

const browserStorage = (): Storage | null => {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/** The Learner's last choice in this browser; other for none, an unknown value, or no storage. */
export const getLastTextKind = (
  storage: Storage | null = browserStorage()
): TextKind => {
  try {
    const stored = storage?.getItem(TEXT_KIND_STORAGE_KEY);
    return isTextKind(stored) ? stored : "other";
  } catch {
    return "other";
  }
};

/** Remembers the Learner's choice; does nothing when the browser will not store it. */
export const saveLastTextKind = (
  textKind: TextKind,
  storage: Storage | null = browserStorage()
): void => {
  try {
    storage?.setItem(TEXT_KIND_STORAGE_KEY, textKind);
  } catch {
    // A browser that blocks or fills its storage keeps no choice.
  }
};
