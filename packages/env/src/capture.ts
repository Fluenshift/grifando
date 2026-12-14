// The coding agents' histories the local profile imports Captured Prompts from (docs/adr/0056).
// Each agent is off until its variable names a file; the hosted profile reads none. An empty
// variable reads as missing, so it leaves its agent off, and a leading `~/` is the home
// directory, as a shell reads it (#456).
import { homedir } from "node:os";
import path from "node:path";

import { Config, Context, Effect, Layer } from "effect";
import type { Option } from "effect";

const historyPath = (name: string) =>
  Config.option(
    Config.NonEmptyString(name).pipe(
      Config.map((file) =>
        file.startsWith("~/") ? path.join(homedir(), file.slice(2)) : file
      )
    )
  );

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
          historyPath("ANTIGRAVITY_HISTORY"),
          historyPath("CLAUDE_CODE_HISTORY"),
          historyPath("CODEX_HISTORY"),
        ]);
      return CaptureConfig.of({
        antigravityHistory,
        claudeCodeHistory,
        codexHistory,
      });
    })
  );
}
