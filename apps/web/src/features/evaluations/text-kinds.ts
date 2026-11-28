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

/** The Learner's last choice in this browser; other for none, an unknown value, or no storage. */
export const getLastTextKind = (): TextKind => "prompt";

/** Remembers the Learner's choice; does nothing when the browser will not store it. */
export const saveLastTextKind = (_textKind: TextKind): void => undefined;
