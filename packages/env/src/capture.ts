// The coding agents' histories the local profile imports Captured Prompts from (docs/adr/0056).
// Each agent is off until its variable names a file; the hosted profile reads neither. An empty
// variable reads as missing, so it leaves its agent off.
import { Config, Context, Effect, Layer } from "effect";
import type { Option } from "effect";

export class CaptureConfig extends Context.Service<
  CaptureConfig,
  {
    /** Claude Code's `history.jsonl`, from `CLAUDE_CODE_HISTORY`. */
    readonly claudeCodeHistory: Option.Option<string>;
    /** Codex's `history.jsonl`, from `CODEX_HISTORY`. */
    readonly codexHistory: Option.Option<string>;
    /** Antigravity CLI's `history.jsonl`, from `ANTIGRAVITY_HISTORY`. */
    readonly antigravityHistory: Option.Option<string>;
  }
>()("@grifando/env/CaptureConfig") {
  static readonly layer = Layer.effect(
    CaptureConfig,
    Effect.gen(function* () {
      const [antigravityHistory, claudeCodeHistory, codexHistory] =
        yield* Config.all([
          Config.option(Config.NonEmptyString("ANTIGRAVITY_HISTORY")),
          Config.option(Config.NonEmptyString("CLAUDE_CODE_HISTORY")),
          Config.option(Config.NonEmptyString("CODEX_HISTORY")),
        ]);
      return CaptureConfig.of({
        antigravityHistory,
        claudeCodeHistory,
        codexHistory,
      });
    })
  );
}
