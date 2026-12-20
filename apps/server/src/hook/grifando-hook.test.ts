// The capture hook's command (docs/adr/0057, #459): its queue on disk, its request to Grifando,
// and the command itself, as an agent runs it and as the Learner installs it.
import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
  mkdir,
} from "node:fs/promises";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable, Writable } from "node:stream";

import { afterEach, describe, expect, it } from "vitest";

import { httpSend, main } from "./grifando-hook";
import { directoryQueue, queueDirectoryOf } from "./hook-queue";

const directories: string[] = [];
const servers: Server[] = [];

// Resolves once `server` stopped listening and its connections closed.
const closed = (server: Server) => {
  const { promise, resolve } = Promise.withResolvers<undefined>();
  server.close(() => {
    resolve(undefined);
  });
  return promise;
};

afterEach(async () => {
  await Promise.all([
    ...directories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true })),
    ...servers.splice(0).map(closed),
  ]);
});

const temporaryDirectory = async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "grifando-hook-"));
  directories.push(directory);
  return directory;
};

const submission = (text: string) => ({
  agent: "claude-code" as const,
  text,
  writtenAt: "2026-12-14T21:00:00.000Z",
});

// A Grifando on a free loopback port that answers every request with `status` and `body`, after
// `delay`.
const grifandoAnswering = async (
  status: number,
  delay = 0,
  body = JSON.stringify({ captured: true })
) => {
  const received: unknown[] = [];
  const { promise, resolve } = Promise.withResolvers<string>();
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      received.push({
        body: JSON.parse(Buffer.concat(chunks).toString("utf-8")) as unknown,
        method: request.method,
        url: request.url,
      });
      setTimeout(() => {
        response.writeHead(status, { "content-type": "application/json" });
        response.end(body);
      }, delay);
    });
  });
  servers.push(server);
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    resolve(
      typeof address === "object" && address !== null
        ? `http://127.0.0.1:${address.port}`
        : ""
    );
  });
  return { received, server, url: await promise };
};

// An address where nothing listens: a server started, then closed.
const closedAddress = async () => {
  const { server, url } = await grifandoAnswering(200);
  servers.splice(servers.indexOf(server), 1);
  await closed(server);
  return url;
};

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

const hookEvent = (prompt: string) =>
  JSON.stringify({
    hook_event_name: "UserPromptSubmit",
    prompt,
    session_id: "session-1",
  });

// Runs the command as an agent or the Learner would, with `home` as the home directory.
const run = async (argv: readonly string[], home: string, stdin = "") => {
  const stdout = collector();
  const code = await main({
    argv,
    home,
    nodePath: "/usr/bin/node",
    scriptPath: "/opt/grifando/apps/server/dist/grifando-hook.mjs",
    stdin: Readable.from([stdin]),
    stdout: stdout.stream,
  });
  return { code, stdout: stdout.text() };
};

describe("directoryQueue", () => {
  it("keeps prompts oldest first, each in a file only its owner reads", async () => {
    const directory = path.join(await temporaryDirectory(), "queue");
    const queue = directoryQueue(directory);

    await queue.add(submission("First held prompt here."));
    await queue.add(submission("Second held prompt here."));
    const entries = await queue.entries();
    const names = await readdir(directory);
    const stats = await Promise.all(
      names.map((name) => stat(path.join(directory, name)))
    );
    const modes = stats.map(({ mode }) => mode.toString(8).slice(-3));

    expect(entries.map(({ submission: held }) => held.text)).toStrictEqual([
      "First held prompt here.",
      "Second held prompt here.",
    ]);
    expect(modes).toStrictEqual(["600", "600"]);
  });

  it("forgets a prompt once removed, and reads an empty or missing queue as empty", async () => {
    const directory = path.join(await temporaryDirectory(), "queue");
    const queue = directoryQueue(directory);
    const empty = await queue.entries();
    await queue.add(submission("First held prompt here."));
    const [entry] = await queue.entries();

    if (entry !== undefined) {
      await queue.remove(entry);
    }

    expect([empty, await queue.entries()]).toStrictEqual([[], []]);
  });

  // A hook killed between its write and its rename leaves a partial file that no run reads
  // (#503): listing the queue removes one more than a minute old, and leaves a fresh one to the
  // hook still writing it.
  it("removes a partial file left more than a minute ago, and keeps a fresh one", async () => {
    const directory = path.join(await temporaryDirectory(), "queue");
    await mkdir(directory, { recursive: true });
    const stale = `.${String(Date.now() - 61_000).padStart(15, "0")}-stale.json.partial`;
    const fresh = `.${String(Date.now()).padStart(15, "0")}-fresh.json.partial`;
    await Promise.all(
      [stale, fresh].map((name) => writeFile(path.join(directory, name), ""))
    );

    await directoryQueue(directory).entries();

    expect(await readdir(directory)).toStrictEqual([fresh]);
  });

  it("skips a file it cannot read as a prompt", async () => {
    const directory = path.join(await temporaryDirectory(), "queue");
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, "0001-broken.json"), "{not json");
    const queue = directoryQueue(directory);
    await queue.add(submission("First held prompt here."));

    const entries = await queue.entries();

    expect(entries.map(({ submission: held }) => held.text)).toStrictEqual([
      "First held prompt here.",
    ]);
  });
});

describe("httpSend", () => {
  it("posts the prompt to the Grifando it names", async () => {
    const grifando = await grifandoAnswering(200);

    const delivery = await httpSend(grifando.url)(
      submission("Why does it fail?")
    );

    expect(delivery).toBe("delivered");
    expect(grifando.received).toStrictEqual([
      {
        body: submission("Why does it fail?"),
        method: "POST",
        url: "/api/captured-prompts",
      },
    ]);
  });

  it.each([
    [400, "rejected"],
    [413, "rejected"],
    [422, "rejected"],
    [403, "failed"],
    [500, "failed"],
    [404, "unreachable"],
    [503, "unreachable"],
  ])("reads an answer of %i as %s", async (status, delivery) => {
    const grifando = await grifandoAnswering(status);

    expect(await httpSend(grifando.url)(submission("Why does it fail?"))).toBe(
      delivery
    );
  });

  // Another program on Grifando's port must not swallow the queue (#467).
  it("reads a success that is not Grifando's receipt as unreachable", async () => {
    const other = await grifandoAnswering(
      200,
      0,
      "<html>Vite dev server</html>"
    );

    expect(await httpSend(other.url)(submission("Why does it fail?"))).toBe(
      "unreachable"
    );
  });

  it("reads no answer, or one too late, as unreachable", async () => {
    const [nobody, slow] = await Promise.all([
      closedAddress(),
      grifandoAnswering(200, 500),
    ]);

    const deliveries = await Promise.all([
      httpSend(nobody)(submission("Why does it fail?")),
      httpSend(slow.url, 100)(submission("Why does it fail?")),
    ]);

    expect(deliveries).toStrictEqual(["unreachable", "unreachable"]);
  });
});

describe("the command", () => {
  it("sends the prompt as a hook, printing nothing and exiting 0", async () => {
    const home = await temporaryDirectory();
    const grifando = await grifandoAnswering(200);

    const result = await run(
      ["claude-code", "--url", grifando.url],
      home,
      hookEvent("Why does the build fail on CI?")
    );

    expect(result).toStrictEqual({ code: 0, stdout: "" });
    expect(grifando.received).toHaveLength(1);
  });

  it("queues the prompt while Grifando is down, still printing nothing and exiting 0", async () => {
    const home = await temporaryDirectory();
    const queueDirectory = path.join(home, "queue");

    const result = await run(
      ["codex", "--url", await closedAddress(), "--queue", queueDirectory],
      home,
      hookEvent("Why does the build fail on CI?")
    );

    expect(result).toStrictEqual({ code: 0, stdout: "" });
    expect(await readdir(queueDirectory)).toHaveLength(1);
  });

  // A queue it cannot write, such as a path that is a file, must not block the prompt either.
  it("exits 0 as a hook even when it cannot keep the prompt", async () => {
    const home = await temporaryDirectory();
    const notADirectory = path.join(home, "queue");
    await writeFile(notADirectory, "a file, not a directory");

    const result = await run(
      ["codex", "--url", await closedAddress(), "--queue", notADirectory],
      home,
      hookEvent("Why does the build fail on CI?")
    );

    expect(result).toStrictEqual({ code: 0, stdout: "" });
  });

  it("exits 0 as a hook even for an agent it does not know", async () => {
    const home = await temporaryDirectory();

    expect(
      await run(["cursor"], home, hookEvent("Why does the build fail?"))
    ).toStrictEqual({ code: 0, stdout: "" });
  });

  it("installs itself into Claude Code's settings, keeping the first backup, and uninstalls", async () => {
    const home = await temporaryDirectory();
    const settingsPath = path.join(home, ".claude", "settings.json");
    await mkdir(path.dirname(settingsPath), { recursive: true });
    const before = {
      hooks: {
        UserPromptSubmit: [
          { hooks: [{ command: "node caveman.js", type: "command" }] },
        ],
      },
      theme: "light",
    };
    await writeFile(settingsPath, `${JSON.stringify(before, null, 2)}\n`);

    const installed = await run(["install", "claude-code"], home);
    await run(["install", "claude-code"], home);
    const withHook = JSON.parse(
      await readFile(settingsPath, "utf-8")
    ) as unknown;
    const backup = JSON.parse(
      await readFile(`${settingsPath}.before-grifando`, "utf-8")
    ) as unknown;
    const uninstalled = await run(["uninstall", "claude-code"], home);
    const after = JSON.parse(await readFile(settingsPath, "utf-8")) as unknown;

    expect(installed.code).toBe(0);
    expect(withHook).toStrictEqual({
      hooks: {
        UserPromptSubmit: [
          ...before.hooks.UserPromptSubmit,
          {
            hooks: [
              {
                command:
                  '"/usr/bin/node" "/opt/grifando/apps/server/dist/grifando-hook.mjs" claude-code',
                timeout: 5,
                type: "command",
              },
            ],
          },
        ],
      },
      theme: "light",
    });
    expect(backup).toStrictEqual(before);
    expect(uninstalled.code).toBe(0);
    expect(after).toStrictEqual(before);
  });

  it("installs into Codex's hooks.json, with the URL it was given", async () => {
    const home = await temporaryDirectory();

    await run(["install", "codex", "--url", "http://127.0.0.1:3005"], home);
    const hooks = JSON.parse(
      await readFile(path.join(home, ".codex", "hooks.json"), "utf-8")
    ) as unknown;

    expect(hooks).toStrictEqual({
      hooks: {
        UserPromptSubmit: [
          {
            hooks: [
              {
                command:
                  '"/usr/bin/node" "/opt/grifando/apps/server/dist/grifando-hook.mjs" codex --url http://127.0.0.1:3005',
                timeout: 5,
                type: "command",
              },
            ],
          },
        ],
      },
    });
  });

  // A settings file it cannot read is the Learner's, not Grifando's, to fix (#467).
  it("leaves a settings file that is not JSON as it is", async () => {
    const home = await temporaryDirectory();
    const settingsPath = path.join(home, ".claude", "settings.json");
    await mkdir(path.dirname(settingsPath), { recursive: true });
    await writeFile(settingsPath, '{ "theme": "light", }\n');

    const installed = await run(["install", "claude-code"], home);
    const uninstalled = await run(["uninstall", "claude-code"], home);
    const content = await readFile(settingsPath, "utf-8");

    expect([installed.code, uninstalled.code]).toStrictEqual([1, 1]);
    expect(content).toBe('{ "theme": "light", }\n');
  });

  // Only a missing file means no settings yet: one it cannot read is the Learner's to fix (#503).
  it("refuses a settings file it cannot read, changing nothing", async () => {
    const home = await temporaryDirectory();
    const settingsPath = path.join(home, ".claude", "settings.json");
    await mkdir(settingsPath, { recursive: true });

    const installed = await run(["install", "claude-code"], home);

    expect(installed).toStrictEqual({
      code: 1,
      stdout: `${settingsPath} cannot be read (EISDIR); fix it first. Nothing changed.\n`,
    });
    expect(await readdir(path.dirname(settingsPath))).toStrictEqual([
      "settings.json",
    ]);
  });

  // A backup holds the Learner's settings from before Grifando, so there is none to keep when
  // the agent had no settings file, however often the hook is installed again (#503, #506).
  it("leaves no backup behind when the agent had no settings file", async () => {
    const home = await temporaryDirectory();

    await run(["install", "codex"], home);
    await run(["install", "codex", "--url", "http://127.0.0.1:3005"], home);
    await run(["uninstall", "codex"], home);

    expect(await readdir(path.join(home, ".codex"))).toStrictEqual([
      "hooks.json",
    ]);
  });

  it("refuses an address that is not http or https", async () => {
    const home = await temporaryDirectory();

    const result = await run(
      ["install", "claude-code", "--url", "127.0.0.1:3001"],
      home
    );
    const settings = await readFile(
      path.join(home, ".claude", "settings.json"),
      "utf-8"
    ).catch(() => "none");

    expect([result.code, settings]).toStrictEqual([1, "none"]);
  });

  // Prompts never delivered are the Learner's text: uninstalling takes them away too (#467).
  it("removes the queue on uninstall", async () => {
    const home = await temporaryDirectory();
    const queueDirectory = path.join(
      home,
      ".local",
      "state",
      "grifando",
      "queue"
    );
    await mkdir(queueDirectory, { recursive: true });
    await writeFile(path.join(queueDirectory, "0001-held.json"), "{}");

    await run(["install", "claude-code"], home);
    await run(["uninstall", "claude-code"], home);
    const left = await readdir(queueDirectory).catch(() => "removed");

    expect(left).toBe("removed");
  });

  // An agent's undelivered prompts leave with its own hook, and another agent's stay (#503).
  it("removes only the uninstalled agent's prompts from the queue", async () => {
    const home = await temporaryDirectory();
    const queue = directoryQueue(queueDirectoryOf(home));
    await queue.add(submission("Claude Code prompt held here."));
    await queue.add({
      ...submission("Codex prompt held here."),
      agent: "codex",
    });

    await run(["install", "codex"], home);
    await run(["uninstall", "codex"], home);
    const left = await queue.entries();

    expect(left.map(({ submission: held }) => held.text)).toStrictEqual([
      "Claude Code prompt held here.",
    ]);
  });

  it("refuses to install for an agent it does not know", async () => {
    const home = await temporaryDirectory();

    const result = await run(["install", "cursor"], home);

    expect(result.code).toBe(1);
  });
});
