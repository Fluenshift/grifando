// The `grifando` command (docs/adr/0058, #477), built into `dist/grifando.mjs`:
//
//   node dist/grifando.mjs service install [--data DIR] [--port PORT]
//   node dist/grifando.mjs service uninstall
//   node dist/grifando.mjs start | stop | status [--port PORT]
//   node dist/grifando.mjs hook install <agent> [--url URL]
//   node dist/grifando.mjs hook uninstall <agent>
//
// It runs the checkout's built server as a service of the Learner's user, a systemd user unit on
// Linux or a launchd agent on macOS, and installs the agents' hooks (docs/adr/0057). It reads no
// environment variable (only packages/env may): the service's variables are written into its file.
import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { homedir, userInfo } from "node:os";
import path from "node:path";
import type { Writable } from "node:stream";
import { promisify } from "node:util";

import { configureHook, optionOf } from "../hook/hook-installer";
import {
  launchdAgent,
  SERVICE_LABEL,
  SYSTEMD_UNIT,
  systemdUnit,
} from "./service";
import type { ServiceSetup } from "./service";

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

const DEFAULT_PORT = 3001;

const USAGE = [
  "Usage:",
  "  grifando service install [--data DIR] [--port PORT]",
  "  grifando service uninstall",
  "  grifando start | stop | status [--port PORT]",
  "  grifando hook install <agent> [--url URL]",
  "  grifando hook uninstall <agent>",
  "",
].join("\n");

// systemd rewrites `%` and `$`, and a quote or a backslash would end or escape a quoted value.
const UNSUPPORTED_PATH = /["\\%$\n]/u;

type Call = readonly [string, readonly string[]];

// How each system installs, removes, starts, stops and checks the service.
interface Manager {
  readonly dataDirectory: string;
  readonly file: string;
  readonly fileText: (setup: ServiceSetup) => string;
  readonly install: readonly Call[];
  readonly isRunning: Call;
  readonly start: Call;
  readonly stop: Call;
  readonly uninstall: Call;
  readonly afterUninstall: readonly Call[];
}

const systemctl = (...args: string[]): Call => [
  "systemctl",
  ["--user", ...args],
];

const managerOf = (run: CommandRun): Manager | undefined => {
  if (run.platform === "linux") {
    return {
      afterUninstall: [systemctl("daemon-reload")],
      dataDirectory: path.join(
        run.home,
        ".local",
        "share",
        "grifando",
        "pglite"
      ),
      file: path.join(run.home, ".config", "systemd", "user", SYSTEMD_UNIT),
      fileText: systemdUnit,
      install: [
        systemctl("daemon-reload"),
        systemctl("enable", "--now", SYSTEMD_UNIT),
      ],
      isRunning: systemctl("is-active", SYSTEMD_UNIT),
      start: systemctl("start", SYSTEMD_UNIT),
      stop: systemctl("stop", SYSTEMD_UNIT),
      uninstall: systemctl("disable", "--now", SYSTEMD_UNIT),
    };
  }
  if (run.platform === "darwin") {
    const file = path.join(
      run.home,
      "Library",
      "LaunchAgents",
      `${SERVICE_LABEL}.plist`
    );
    const domain = `gui/${String(run.uid)}`;
    const bootstrap: Call = ["launchctl", ["bootstrap", domain, file]];
    const bootout: Call = [
      "launchctl",
      ["bootout", `${domain}/${SERVICE_LABEL}`],
    ];
    return {
      afterUninstall: [],
      dataDirectory: path.join(
        run.home,
        "Library",
        "Application Support",
        "Grifando",
        "pglite"
      ),
      file,
      fileText: launchdAgent,
      install: [bootstrap],
      isRunning: ["launchctl", ["print", `${domain}/${SERVICE_LABEL}`]],
      start: bootstrap,
      stop: bootout,
      uninstall: bootout,
    };
  }
  return undefined;
};

// The checkout's built server and its files, from this command's place in `apps/server/dist`.
const setupOf = (
  run: CommandRun,
  dataDirectory: string,
  port: number
): ServiceSetup => {
  const dist = path.dirname(run.scriptPath);
  const server = path.dirname(dist);
  return {
    dataDirectory,
    envFile: path.join(server, ".env"),
    migrationsPath: path.resolve(dist, "../../../packages/db/src/migrations"),
    nodePath: run.nodePath,
    port,
    serverPath: path.join(dist, "index.mjs"),
    webDistPath: path.resolve(dist, "../../web/dist"),
    workingDirectory: server,
  };
};

// The port `--port` names, the default without it, or nothing when it names no TCP port.
const portOf = (argv: readonly string[]): number | undefined => {
  if (!argv.includes("--port")) {
    return DEFAULT_PORT;
  }
  const value = optionOf(argv, "--port") ?? "";
  const port = /^\d{1,5}$/u.test(value) ? Number(value) : 0;
  return port >= 1 && port <= 65_535 ? port : undefined;
};

// Runs the calls in order, stopping at the first that fails, which it reports.
const runCalls = async (
  run: CommandRun,
  calls: readonly Call[]
): Promise<boolean> => {
  const [first, ...rest] = calls;
  if (first === undefined) {
    return true;
  }
  const [file, args] = first;
  const { code, output } = await run.exec(file, args);
  if (code !== 0) {
    run.stdout.write(`${[file, ...args].join(" ")} failed: ${output.trim()}\n`);
    return false;
  }
  return runCalls(run, rest);
};

const install = async (run: CommandRun, manager: Manager): Promise<number> => {
  const options = run.argv.slice(2);
  const port = portOf(options);
  const data = optionOf(options, "--data");
  if (port === undefined) {
    run.stdout.write("--port takes a TCP port, from 1 to 65535.\n");
    return 1;
  }
  if (
    options.includes("--data") &&
    (data === undefined || data.startsWith("--"))
  ) {
    run.stdout.write("--data takes the directory that holds the data.\n");
    return 1;
  }
  const setup = setupOf(
    run,
    data === undefined ? manager.dataDirectory : path.resolve(run.cwd, data),
    port
  );
  const paths = [
    setup.dataDirectory,
    setup.nodePath,
    setup.serverPath,
    setup.workingDirectory,
  ];
  if (paths.some((file) => UNSUPPORTED_PATH.test(file))) {
    run.stdout.write(
      'The service cannot run from a path holding ", \\, % or $. Nothing changed.\n'
    );
    return 1;
  }
  await mkdir(path.dirname(manager.file), { recursive: true });
  await writeFile(manager.file, manager.fileText(setup));
  if (!(await runCalls(run, manager.install))) {
    return 1;
  }
  run.stdout.write(
    `Grifando runs as a service of your user, at http://127.0.0.1:${String(port)}. Its data is in ${setup.dataDirectory}.\n`
  );
  return 0;
};

const uninstall = async (
  run: CommandRun,
  manager: Manager
): Promise<number> => {
  // A service the system no longer knows still has its file to remove.
  await runCalls(run, [manager.uninstall]);
  await rm(manager.file, { force: true });
  await runCalls(run, manager.afterUninstall);
  run.stdout.write(
    "Grifando's service is gone. Its data stays where it was.\n"
  );
  return 0;
};

const status = async (run: CommandRun, manager: Manager): Promise<number> => {
  const port = portOf(run.argv.slice(1));
  const [file, args] = manager.isRunning;
  const { code } = await run.exec(file, args);
  if (code !== 0 || port === undefined) {
    run.stdout.write("Grifando's service is not running.\n");
    return 1;
  }
  const url = `http://127.0.0.1:${String(port)}`;
  if (!(await run.answers(url))) {
    run.stdout.write(
      `Grifando's service runs, but nothing answers at ${url} yet.\n`
    );
    return 1;
  }
  run.stdout.write(`Grifando's service runs and answers at ${url}.\n`);
  return 0;
};

const serviceAction = async (
  run: CommandRun,
  action: string | undefined
): Promise<number> => {
  const manager = managerOf(run);
  if (manager === undefined) {
    run.stdout.write(
      "The service runs on Linux (systemd) and macOS (launchd).\n"
    );
    return 1;
  }
  switch (action) {
    case "install": {
      return install(run, manager);
    }
    case "uninstall": {
      return uninstall(run, manager);
    }
    case "status": {
      return status(run, manager);
    }
    case "start":
    case "stop": {
      const done = await runCalls(run, [manager[action]]);
      run.stdout.write(done ? `Grifando's service: ${action} done.\n` : "");
      return done ? 0 : 1;
    }
    default: {
      run.stdout.write(USAGE);
      return 1;
    }
  }
};

/** Runs the command; its answer is the exit code. */
export const main = (run: CommandRun): Promise<number> => {
  const [first, second, third] = run.argv;
  if (first === "service" && (second === "install" || second === "uninstall")) {
    return serviceAction(run, second);
  }
  if (first === "start" || first === "stop" || first === "status") {
    return serviceAction(run, first);
  }
  if (first === "hook" && (second === "install" || second === "uninstall")) {
    return configureHook(second, third, {
      argv: run.argv.slice(1),
      home: run.home,
      nodePath: run.nodePath,
      scriptPath: path.join(path.dirname(run.scriptPath), "grifando-hook.mjs"),
      stdout: run.stdout,
    });
  }
  run.stdout.write(USAGE);
  return Promise.resolve(1);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Whether the Grifando at `url` answers its health check. */
const answersAt = async (url: string): Promise<boolean> => {
  try {
    const response = await fetch(new URL("/api/health", url), {
      signal: AbortSignal.timeout(1500),
    });
    const body: unknown = await response.json().catch(() => null);
    return response.ok && isRecord(body) && body.status === "ok";
  } catch {
    return false;
  }
};

const execFileAsync = promisify(execFile);

// A failed run's exit code and output: a program that exits non-zero, or one that never ran.
const failureOf = (error: unknown) => {
  if (!isRecord(error)) {
    return { code: 1, output: String(error) };
  }
  const printed = [error.stdout, error.stderr]
    .filter((part): part is string => typeof part === "string")
    .join("");
  return {
    code: typeof error.code === "number" ? error.code : 1,
    output: printed === "" ? String(error.message) : printed,
  };
};

const execOf: Exec = async (file, args) => {
  try {
    const { stderr, stdout } = await execFileAsync(file, [...args]);
    return { code: 0, output: `${stdout}${stderr}` };
  } catch (error) {
    return failureOf(error);
  }
};

if (import.meta.main) {
  process.exit(
    await main({
      answers: answersAt,
      argv: process.argv.slice(2),
      cwd: process.cwd(),
      exec: execOf,
      home: homedir(),
      nodePath: process.execPath,
      platform: process.platform,
      scriptPath: import.meta.filename,
      stdout: process.stdout,
      uid: userInfo().uid,
    })
  );
}
