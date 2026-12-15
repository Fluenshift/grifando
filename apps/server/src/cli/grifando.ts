// The `grifando` command (docs/adr/0058, #477), built into `dist/grifando.mjs`:
//
//   node dist/grifando.mjs service install [--data DIR] [--port PORT]
//   node dist/grifando.mjs service uninstall
//   node dist/grifando.mjs start | stop | status [--port PORT]
//   node dist/grifando.mjs hook install <agent> [--url URL]
//   node dist/grifando.mjs hook uninstall <agent>
//
// It runs the checkout's built server as a service of the Learner's user, a systemd user unit on
// Linux or a launchd agent on macOS, and installs the agents' hooks (docs/adr/0057).
import type { Writable } from "node:stream";

/** Runs a program, answering its exit code and what it printed. */
export type Exec = (
  file: string,
  args: readonly string[]
) => Promise<{ readonly code: number; readonly output: string }>;

export interface CommandRun {
  /** Whether a Grifando answers at the address. */
  readonly answers: (url: string) => Promise<boolean>;
  readonly argv: readonly string[];
  readonly cwd: string;
  readonly exec: Exec;
  readonly home: string;
  readonly nodePath: string;
  readonly platform: string;
  /** This command's own file, `dist/grifando.mjs` in the checkout. */
  readonly scriptPath: string;
  readonly stdout: Writable;
  readonly uid: number;
}

/** Runs the command; its answer is the exit code. */
export const main = (run: CommandRun): Promise<number> =>
  Promise.resolve(run.argv.length < 0 ? 0 : 1);
