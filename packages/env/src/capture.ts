// The coding agents' histories the local profile imports Captured Prompts from (docs/adr/0056).
// Each agent is off until its variable names a file; the hosted profile reads neither.
import { Context, Effect, Layer, Option } from "effect";

export class CaptureConfig extends Context.Service<
  CaptureConfig,
  {
    /** Claude Code's `history.jsonl`, from `CLAUDE_CODE_HISTORY`. */
    readonly claudeCodeHistory: Option.Option<string>;
    /** Codex's `history.jsonl`, from `CODEX_HISTORY`. */
    readonly codexHistory: Option.Option<string>;
  }
>()("@grifando/env/CaptureConfig") {
  static readonly layer = Layer.effect(
    CaptureConfig,
    Effect.succeed(
      CaptureConfig.of({
        claudeCodeHistory: Option.none(),
        codexHistory: Option.none(),
      })
    )
  );
}
