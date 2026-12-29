// `grifando check FILE` (docs/adr/0064, #498): the Findings of a prompt the Learner has not sent yet.
// Coding agents open the prompt being typed in an external editor and wait for it, so this command,
// set as that editor, shows the Findings and gives the prompt back as it was. It never writes the
// file and always exits 0: an agent may drop the prompt when its editor fails.
import { readFile } from "node:fs/promises";
import type { Writable } from "node:stream";

import { EvaluationSubmissionResult } from "@grifando/contract";
import type { EvaluationFinding } from "@grifando/contract";
import { carriesCredential } from "@grifando/core/credential";
import { EVALUATION_REQUEST_TIMEOUT_MILLISECONDS } from "@grifando/core/evaluation-request-policy";
import { promptLanguage } from "@grifando/core/prompt-language";
import { Option, Schema } from "effect";

const decodeResult = Schema.decodeUnknownOption(EvaluationSubmissionResult);

// A model wrote part of what is printed, and a control character could drive the terminal.
const printable = (text: string) => text.replaceAll(/\p{Cc}+/gu, " ").trim();

const lineOf = ({ correction, explanation, originalText }: EvaluationFinding) =>
  `- ${printable(originalText)} -> ${printable(correction) || "(remove it)"}\n  ${printable(explanation)}\n`;

const reportOf = (body: unknown): string => {
  const result = Option.getOrNull(decodeResult(body));
  if (result === null) {
    return "Grifando could not check this prompt now.\n";
  }
  if (result.kind === "no-english") {
    return "There is no English to check in this prompt.\n";
  }
  const { findings } = result.evaluation;
  return findings.length === 0
    ? "No Findings.\n"
    : `Findings: ${String(findings.length)}\n\n${findings.map(lineOf).join("")}`;
};

const ask = async (url: string, writingSample: string): Promise<string> => {
  try {
    const response = await fetch(new URL("/api/evaluations", url), {
      body: JSON.stringify({ textKind: "prompt", writingSample }),
      headers: { "content-type": "application/json" },
      method: "POST",
      signal: AbortSignal.timeout(EVALUATION_REQUEST_TIMEOUT_MILLISECONDS),
    });
    const body: unknown = await response.json().catch(() => null);
    return reportOf(body);
  } catch {
    return `Grifando did not answer at ${url}.\n`;
  }
};

const checked = async (file: string, url: string): Promise<string> => {
  const text = await readFile(file, "utf-8").catch(() => null);
  if (text === null) {
    return `${file} cannot be read.\n`;
  }
  if (text.trim() === "") {
    return "The prompt is empty.\n";
  }
  if (carriesCredential(text)) {
    return "This prompt holds a credential, so it was not sent to be checked.\n";
  }
  return promptLanguage(text) === "pt"
    ? "This prompt is in Portuguese; there is nothing to check.\n"
    : ask(url, text);
};

/** Prints the Findings of the prompt in `file`, then waits for the Learner to have read them. */
export const checkPrompt = async ({
  file,
  stdout,
  url,
  waitForEnter,
}: {
  readonly file: string;
  readonly stdout: Writable;
  readonly url: string;
  readonly waitForEnter: () => Promise<void>;
}): Promise<number> => {
  stdout.write("Checking the prompt...\n");
  stdout.write(await checked(file, url));
  stdout.write("\nYour prompt is unchanged. Press Enter to go back to it.\n");
  await waitForEnter();
  return 0;
};
