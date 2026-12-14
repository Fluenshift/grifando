// The Evaluation client the screens use. The app runs on the HTTP client of `src/api.ts`, the
// screen tests on the in-memory client; they never coexist (docs/adr/0001). Ported from PE
// apps/web/src/features/evaluations/evaluation-client.ts (5e831bb); the types are the Evaluation
// contract's (docs/adr/0007).
import type {
  CapturedPrompts,
  Evaluation,
  EvaluationSubmissionResult,
  EvaluationSummary,
  ProgressEvidence,
  ProgressEvidenceSelection,
  ProgressPeriod,
  ProgressSummary,
  SetupStatus,
  TextKind,
} from "@grifando/contract";

export interface EvaluationClient {
  readonly deleteEvaluation: (evaluationId: string) => Promise<void>;
  /** Evaluates a work Writing Sample of the Text Kind the Learner declared (TK-01, TK-05). */
  readonly evaluateWriting: (
    writingSample: string,
    textKind: TextKind
  ) => Promise<EvaluationSubmissionResult>;
  readonly getEvaluation: (evaluationId: string) => Promise<Evaluation | null>;
  /** The evidence of an insight, of one Text Kind or of every kind (TK-07). */
  readonly getProgressEvidence: (options: {
    readonly period: ProgressPeriod;
    readonly selection: ProgressEvidenceSelection;
    readonly textKind?: TextKind | undefined;
  }) => Promise<ProgressEvidence>;
  /**
   * What the period shows, of one Text Kind or of every kind (TK-07). The series' days are those
   * of `timeZone`, an IANA name, and UTC's without one (PC-01).
   */
  readonly getProgressSummary: (options: {
    readonly period: ProgressPeriod;
    readonly textKind?: TextKind | undefined;
    readonly timeZone?: string | undefined;
  }) => Promise<ProgressSummary>;
  readonly getSetupStatus: () => Promise<SetupStatus>;
  /**
   * The local profile's Captured Prompts, which the server imports from the agents' histories
   * first (docs/adr/0056).
   */
  readonly listCapturedPrompts: () => Promise<CapturedPrompts>;
  readonly listEvaluations: () => Promise<readonly EvaluationSummary[]>;
  /** Takes a waiting Captured Prompt off the list, evaluated or set aside. */
  readonly removeCapturedPrompt: (capturedPromptId: string) => Promise<void>;
}

/** What a failed API answer says about itself; the server's message is never kept. */
export interface ApiFailure {
  readonly code?: string;
  readonly retryable?: boolean;
}

/** A failed API operation, safe to show: its code, whether a retry may help, and its status. */
export class EvaluationRequestError extends Error {
  readonly code: string;
  readonly retryable: boolean;
  readonly status: number;

  constructor(response: Pick<Response, "status">, failure?: ApiFailure) {
    super("Evaluation request could not be completed");
    this.name = "EvaluationRequestError";
    this.code = failure?.code ?? "request-failed";
    this.retryable = failure?.retryable ?? response.status >= 500;
    this.status = response.status;
  }
}
