// The `grifando` command (docs/adr/0058, #477), built into `dist/grifando.mjs`:
//
//   node dist/grifando.mjs service install [--data DIR] [--port PORT]
//   node dist/grifando.mjs service uninstall
//   node dist/grifando.mjs start | stop | status [--port PORT]
//   node dist/grifando.mjs hook install <agent> [--url URL]
//   node dist/grifando.mjs hook uninstall <agent>
//   node dist/grifando.mjs check [--url URL] FILE   as an agent's external editor (docs/adr/0064)
//
// It runs the checkout's built server as a service of the Learner's user, a systemd user unit on
// Linux or a launchd agent on macOS, and installs the agents' hooks (docs/adr/0057). It reads no
// environment variable (only packages/env may): the service's variables are written into its file.
import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, userInfo } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { isRecord } from "../hook/capture-hook";
import { configureHook, DEFAULT_URL, optionOf } from "../hook/hook-installer";
import type { InstallRun } from "../hook/hook-installer";
import { checkPrompt } from "./check";
import {
  launchdAgent,
  portOfService,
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

export interface CommandRun extends Omit<InstallRun, "scriptPath"> {
  /** Whether a Grifando answers at the address. */
  readonly answers: (url: string) => Promise<boolean>;
  readonly cwd: string;
  readonly exec: Exec;
  readonly platform: string;
  /** This command's own file, `dist/grifando.mjs` in the checkout. */
  readonly scriptPath: string;
  readonly uid: number;
  /** Resolves when the Learner presses Enter, or at once without a terminal. */
  readonly waitForEnter: () => Promise<void>;
}

const DEFAULT_PORT = 3001;

const PORT_REFUSED = "--port takes a TCP port, from 1 to 65535.\n";

const USAGE = [
  "Usage:",
  "  grifando service install [--data DIR] [--port PORT]",
  "  grifando service uninstall",
  "  grifando start | stop | status [--port PORT]",
  "  grifando hook install <agent> [--url URL]",
  "  grifando hook uninstall <agent>",
  "  grifando check [--url URL] FILE",
  "",
].join("\n");

// systemd rewrites `%` and `$`, and a quote or a backslash would end or escape a quoted value.
const UNSUPPORTED_PATH = /["\\%$\n]/u;

type Call = readonly [string, readonly string[]];

// How each system installs, removes, starts, stops and checks the service. Each action answers
// whether it succeeded, after reporting the call that failed.
interface Manager {
  readonly dataDirectory: string;
  readonly file: string;
  readonly fileText: (setup: ServiceSetup) => string;
  /** Loads the service's file and runs the service from it, whether it ran before or not. */
  readonly install: () => Promise<boolean>;
  readonly isRunning: Call;
  /** Starts the service, and succeeds when it runs already. */
  readonly start: () => Promise<boolean>;
  readonly stop: () => Promise<boolean>;
  readonly uninstall: Call;
  readonly afterUninstall: readonly Call[];
}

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
      // A running unit keeps the file it started from until it restarts; `restart` also starts a
      // stopped one.
      install: () =>
        runCalls(run, [
          systemctl("daemon-reload"),
          systemctl("enable", SYSTEMD_UNIT),
          systemctl("restart", SYSTEMD_UNIT),
        ]),
      isRunning: systemctl("is-active", SYSTEMD_UNIT),
      start: () => runCalls(run, [systemctl("start", SYSTEMD_UNIT)]),
      stop: () => runCalls(run, [systemctl("stop", SYSTEMD_UNIT)]),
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
    const service = `${domain}/${SERVICE_LABEL}`;
    const bootstrap: Call = ["launchctl", ["bootstrap", domain, file]];
    const bootout: Call = ["launchctl", ["bootout", service]];
    const print: Call = ["launchctl", ["print", service]];
    // `bootstrap` fails on an agent launchd has loaded already.
    const isLoaded = async () => {
      const [program, args] = print;
      const { code } = await run.exec(program, args);
      return code === 0;
    };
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
      install: async () =>
        runCalls(run, (await isLoaded()) ? [bootout, bootstrap] : [bootstrap]),
      isRunning: print,
      start: async () =>
        runCalls(
          run,
          (await isLoaded())
            ? [["launchctl", ["kickstart", service]]]
            : [bootstrap]
        ),
      stop: () => runCalls(run, [bootout]),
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

// The port `--port` names, `fallback` without it, or nothing when it names no TCP port.
const portOf = (
  argv: readonly string[],
  fallback: number
): number | undefined => {
  if (!argv.includes("--port")) {
    return fallback;
  }
  const value = optionOf(argv, "--port") ?? "";
  const port = /^\d{1,5}$/u.test(value) ? Number(value) : 0;
  return port >= 1 && port <= 65_535 ? port : undefined;
};

const install = async (run: CommandRun, manager: Manager): Promise<number> => {
  const options = run.argv.slice(2);
  const port = portOf(options, DEFAULT_PORT);
  const data = optionOf(options, "--data");
  if (port === undefined) {
    run.stdout.write(PORT_REFUSED);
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
  if (!(await manager.install())) {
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

// The port the installed service's file names, or the default when there is none.
const installedPort = async (manager: Manager): Promise<number> => {
  const text = await readFile(manager.file, "utf-8").catch(() => "");
  return portOfService(text) ?? DEFAULT_PORT;
};

const status = async (run: CommandRun, manager: Manager): Promise<number> => {
  const port = portOf(run.argv.slice(1), await installedPort(manager));
  if (port === undefined) {
    run.stdout.write(PORT_REFUSED);
    return 1;
  }
  const [file, args] = manager.isRunning;
  const { code } = await run.exec(file, args);
  if (code !== 0) {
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

type ServiceAction = "install" | "start" | "status" | "stop" | "uninstall";

const serviceAction = async (
  run: CommandRun,
  action: ServiceAction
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
      const done = await manager[action]();
      run.stdout.write(done ? `Grifando's service: ${action} done.\n` : "");
      return done ? 0 : 1;
    }
    default: {
      const unknownAction: never = action;
      return unknownAction;
    }
  }
};

// Where the installed service answers, so that one on another port is found without --url (#493).
const serviceUrl = async (run: CommandRun): Promise<string> => {
  const manager = managerOf(run);
  const port =
    manager === undefined ? DEFAULT_PORT : await installedPort(manager);
  return `http://127.0.0.1:${String(port)}`;
};

// The agent appends the prompt's file after the options.
const checkAction = async (run: CommandRun, file: string): Promise<number> =>
  checkPrompt({
    file,
    stdout: run.stdout,
    url: optionOf(run.argv, "--url") ?? (await serviceUrl(run)),
    waitForEnter: run.waitForEnter,
  });

// Without --url, the hook sends to the installed service's port, so that a service on another
// port does not leave every prompt "unreachable" in the queue (#493).
const hookAction = async (
  run: CommandRun,
  action: "install" | "uninstall",
  agent: string | undefined
): Promise<number> => {
  const argv = run.argv.slice(1);
  const url = await serviceUrl(run);
  const pinned =
    optionOf(argv, "--url") === undefined && url !== DEFAULT_URL
      ? [...argv, "--url", url]
      : argv;
  return configureHook(action, agent, {
    ...run,
    argv: pinned,
    scriptPath: path.join(path.dirname(run.scriptPath), "grifando-hook.mjs"),
  });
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
    return hookAction(run, second, third);
  }
  const file = run.argv.at(-1);
  if (first === "check" && file !== undefined && run.argv.length % 2 === 0) {
    return checkAction(run, file);
  }
  run.stdout.write(USAGE);
  return Promise.resolve(1);
};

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

const waitForEnter = async (): Promise<void> => {
  if (process.stdin.isTTY) {
    await once(process.stdin, "data");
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
      waitForEnter,
    })
  );
}
