// The `grifando` command (docs/adr/0058, #477). Every call to systemctl or launchctl goes to a fake
// runner, so no test touches the machine's services; files go to a temporary home.
import { mkdir, mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Writable } from "node:stream";

import { afterEach, describe, expect, it } from "vitest";

import { main } from "./grifando";
import type { Exec } from "./grifando";

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true }))
  );
});

const temporaryHome = async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "grifando-cli-"));
  directories.push(directory);
  return directory;
};

const CHECKOUT = "/opt/grifando";
const SCRIPT = `${CHECKOUT}/apps/server/dist/grifando.mjs`;

const collector = () => {
  const chunks: string[] = [];
  return {
    stream: new Writable({
      write: (chunk: Buffer, _encoding, done) => {
        chunks.push(chunk.toString("utf-8"));
        done();
      },
    }),
    text: () => chunks.join(""),
  };
};

// A runner that records each call as one line, and answers `failing` calls with exit code 1.
const recordingExec = (failing: readonly string[] = [], printed = "") => {
  const calls: string[] = [];
  const exec: Exec = (file, args) => {
    const call = [file, ...args].join(" ");
    calls.push(call);
    return Promise.resolve(
      failing.includes(call)
        ? { code: 1, output: "Failed to connect to bus" }
        : { code: 0, output: printed }
    );
  };
  return { calls, exec };
};

const command = async (
  argv: readonly string[],
  home: string,
  options: {
    readonly answering?: boolean;
    readonly exec?: Exec;
    readonly platform?: string;
  } = {}
) => {
  const stdout = collector();
  const asked: string[] = [];
  const code = await main({
    answers: (url) => {
      asked.push(url);
      return Promise.resolve(options.answering ?? true);
    },
    argv,
    cwd: path.join(home, "work"),
    exec: options.exec ?? recordingExec().exec,
    home,
    nodePath: "/usr/bin/node",
    platform: options.platform ?? "linux",
    scriptPath: SCRIPT,
    stdout: stdout.stream,
    uid: 501,
  });
  return { asked, code, stdout: stdout.text() };
};

const unitFile = (home: string) =>
  path.join(home, ".config", "systemd", "user", "grifando.service");

const agentFile = (home: string) =>
  path.join(home, "Library", "LaunchAgents", "com.fluenshift.grifando.plist");

const exists = (file: string) =>
  stat(file).then(
    () => true,
    () => false
  );

describe("grifando service on Linux", () => {
  it("installs a user unit that runs the checkout's server, then enables and starts it", async () => {
    const home = await temporaryHome();
    const { calls, exec } = recordingExec();

    const { code, stdout } = await command(["service", "install"], home, {
      exec,
    });

    expect(code).toBe(0);
    const unit = await readFile(unitFile(home), "utf-8");
    expect(unit).toContain(
      `ExecStart="/usr/bin/node" "--env-file-if-exists=${CHECKOUT}/apps/server/.env" "${CHECKOUT}/apps/server/dist/index.mjs"`
    );
    expect(unit).toContain(
      `Environment="DATA_DIRECTORY=${home}/.local/share/grifando/pglite"`
    );
    expect(unit).toContain(
      `Environment="WEB_DIST_PATH=${CHECKOUT}/apps/web/dist"`
    );
    expect(unit).toContain(
      `Environment="MIGRATIONS_PATH=${CHECKOUT}/packages/db/src/migrations"`
    );
    expect(calls).toStrictEqual([
      "systemctl --user daemon-reload",
      "systemctl --user enable --now grifando.service",
    ]);
    expect(stdout).toContain("http://127.0.0.1:3001");
  });

  it("keeps the data where --data names, from the current directory, on the port --port names", async () => {
    const home = await temporaryHome();

    const { code } = await command(
      [
        "service",
        "install",
        "--data",
        "../checkout/.data/pglite",
        "--port",
        "3100",
      ],
      home
    );

    expect(code).toBe(0);
    const unit = await readFile(unitFile(home), "utf-8");
    expect(unit).toContain(
      `Environment="DATA_DIRECTORY=${home}/checkout/.data/pglite"`
    );
    expect(unit).toContain('Environment="SERVER_PORT=3100"');
  });

  it.each([
    ["a port that is not a number", ["--port", "web"]],
    ["a port out of range", ["--port", "70000"]],
    ["a data path that systemd would rewrite", ["--data", "/data/100%"]],
    ["a data path with a quote", ["--data", '/data/"x"']],
    ["a --data without a path", ["--data"]],
  ])("refuses %s, writing nothing", async (_name, options) => {
    const home = await temporaryHome();
    const { calls, exec } = recordingExec();

    const { code } = await command(["service", "install", ...options], home, {
      exec,
    });

    expect(code).toBe(1);
    expect(await exists(unitFile(home))).toBe(false);
    expect(calls).toStrictEqual([]);
  });

  it("says what failed when systemd refuses the unit", async () => {
    const home = await temporaryHome();
    const { exec } = recordingExec([
      "systemctl --user enable --now grifando.service",
    ]);

    const { code, stdout } = await command(["service", "install"], home, {
      exec,
    });

    expect(code).toBe(1);
    expect(stdout).toContain("systemctl --user enable --now grifando.service");
    expect(stdout).toContain("Failed to connect to bus");
  });

  it("uninstalls the unit and keeps the data", async () => {
    const home = await temporaryHome();
    const data = path.join(home, ".local", "share", "grifando", "pglite");
    await mkdir(data, { recursive: true });
    await command(["service", "install"], home);
    const { calls, exec } = recordingExec();

    const { code } = await command(["service", "uninstall"], home, { exec });

    expect(code).toBe(0);
    expect(await exists(unitFile(home))).toBe(false);
    expect(await exists(data)).toBe(true);
    expect(calls).toStrictEqual([
      "systemctl --user disable --now grifando.service",
      "systemctl --user daemon-reload",
    ]);
  });

  it("uninstalls even when systemd no longer knows the unit", async () => {
    const home = await temporaryHome();
    await command(["service", "install"], home);
    const { exec } = recordingExec([
      "systemctl --user disable --now grifando.service",
    ]);

    const { code } = await command(["service", "uninstall"], home, { exec });

    expect(code).toBe(0);
    expect(await exists(unitFile(home))).toBe(false);
  });

  it.each([
    ["start", "systemctl --user start grifando.service"],
    ["stop", "systemctl --user stop grifando.service"],
  ])("%ss the service", async (action, call) => {
    const home = await temporaryHome();
    const { calls, exec } = recordingExec();

    const { code } = await command([action], home, { exec });

    expect(code).toBe(0);
    expect(calls).toStrictEqual([call]);
  });

  it("answers 1 when systemd cannot start the service", async () => {
    const home = await temporaryHome();
    const { exec } = recordingExec(["systemctl --user start grifando.service"]);

    const { code, stdout } = await command(["start"], home, { exec });

    expect(code).toBe(1);
    expect(stdout).toContain("Failed to connect to bus");
  });

  it("reports a running service that answers", async () => {
    const home = await temporaryHome();
    const { calls, exec } = recordingExec([], "active\n");

    const { asked, code, stdout } = await command(["status"], home, {
      exec,
    });

    expect(code).toBe(0);
    expect(calls).toStrictEqual([
      "systemctl --user is-active grifando.service",
    ]);
    expect(asked).toStrictEqual(["http://127.0.0.1:3001"]);
    expect(stdout).toContain("http://127.0.0.1:3001");
  });

  it("answers 1 when the service is stopped, or runs without answering", async () => {
    const home = await temporaryHome();

    const stopped = await command(["status"], home, {
      exec: recordingExec(["systemctl --user is-active grifando.service"]).exec,
    });
    const silent = await command(["status", "--port", "3100"], home, {
      answering: false,
      exec: recordingExec([], "active\n").exec,
    });

    expect(stopped.code).toBe(1);
    expect(silent.code).toBe(1);
    expect(silent.asked).toStrictEqual(["http://127.0.0.1:3100"]);
  });
});

describe("grifando service on macOS", () => {
  it("installs a launch agent that keeps its data under Application Support, and loads it", async () => {
    const home = await temporaryHome();
    const { calls, exec } = recordingExec();

    const { code } = await command(["service", "install"], home, {
      exec,
      platform: "darwin",
    });

    expect(code).toBe(0);
    expect(await readFile(agentFile(home), "utf-8")).toContain(
      `<string>${home}/Library/Application Support/Grifando/pglite</string>`
    );
    expect(calls).toStrictEqual([
      `launchctl bootstrap gui/501 ${agentFile(home)}`,
    ]);
  });

  it("unloads and removes the agent on uninstall", async () => {
    const home = await temporaryHome();
    await command(["service", "install"], home, { platform: "darwin" });
    const { calls, exec } = recordingExec();

    const { code } = await command(["service", "uninstall"], home, {
      exec,
      platform: "darwin",
    });

    expect(code).toBe(0);
    expect(await exists(agentFile(home))).toBe(false);
    expect(calls).toStrictEqual([
      "launchctl bootout gui/501/com.fluenshift.grifando",
    ]);
  });

  it.each([
    [
      "start",
      (home: string) => `launchctl bootstrap gui/501 ${agentFile(home)}`,
    ],
    ["stop", () => "launchctl bootout gui/501/com.fluenshift.grifando"],
    ["status", () => "launchctl print gui/501/com.fluenshift.grifando"],
  ])("%s goes through launchctl", async (action, call) => {
    const home = await temporaryHome();
    const { calls, exec } = recordingExec();

    await command([action], home, { exec, platform: "darwin" });

    expect(calls).toStrictEqual([call(home)]);
  });
});

describe("the grifando command", () => {
  it("runs the service on Linux and macOS only", async () => {
    const home = await temporaryHome();
    const { calls, exec } = recordingExec();

    const { code, stdout } = await command(["service", "install"], home, {
      exec,
      platform: "win32",
    });

    expect(code).toBe(1);
    expect(stdout).toContain("Linux");
    expect(calls).toStrictEqual([]);
  });

  it("installs an agent's hook, naming the hook's own file beside it", async () => {
    const home = await temporaryHome();

    const { code } = await command(["hook", "install", "claude-code"], home);

    expect(code).toBe(0);
    expect(
      await readFile(path.join(home, ".claude", "settings.json"), "utf-8")
    ).toContain(
      `\\"/usr/bin/node\\" \\"${CHECKOUT}/apps/server/dist/grifando-hook.mjs\\" claude-code`
    );
  });

  it("uninstalls an agent's hook", async () => {
    const home = await temporaryHome();
    await command(["hook", "install", "claude-code"], home);

    const { code } = await command(["hook", "uninstall", "claude-code"], home);

    expect(code).toBe(0);
    expect(
      await readFile(path.join(home, ".claude", "settings.json"), "utf-8")
    ).not.toContain("grifando-hook");
  });

  it.each([[[]], [["serve"]], [["service"]], [["hook", "remove"]]])(
    "prints its usage for %j and answers 1",
    async (argv) => {
      const home = await temporaryHome();

      const { code, stdout } = await command(argv, home);

      expect(code).toBe(1);
      expect(stdout).toContain("grifando service install");
    }
  );
});
