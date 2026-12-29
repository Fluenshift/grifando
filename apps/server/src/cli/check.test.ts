// `grifando check` (docs/adr/0064, #498), against a fake Grifando on a loopback port: no model runs.
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { Writable } from "node:stream";

import { afterEach, describe, expect, it } from "vitest";

import { main } from "./grifando";

const directories: string[] = [];
const servers: Server[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.close();
  }
  await Promise.all(
    directories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true }))
  );
});

const PROMPT = "The app depends of the token service, please fix the test.";

const created = (findings: readonly Record<string, string>[]) => ({
  evaluation: {
    band: "Clear",
    correctedText: "REWRITTEN PROMPT",
    evaluatedAt: "2026-12-29T12:00:00.000Z",
    evaluatedEnglishWordCount: 11,
    findings,
    id: "evaluation-1",
    model: "judge",
    originalText: PROMPT,
    provider: "test",
    rubricVersion: "1",
    score: 80,
    suggestions: [],
    summary: "Quase.",
    textKind: "prompt",
  },
  kind: "created",
});

const finding = (
  originalText: string,
  correction: string,
  explanation: string
) => ({
  category: "Preposition",
  correction,
  explanation,
  originalText,
  severity: "Minor",
});

const grifandoAnswering = async (status: number, body: unknown) => {
  const received: unknown[] = [];
  const { promise, resolve } = Promise.withResolvers<string>();
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      received.push({
        body: JSON.parse(Buffer.concat(chunks).toString("utf-8")) as unknown,
        path: request.url,
      });
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    });
  });
  servers.push(server);
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    resolve(
      typeof address === "object" && address !== null
        ? `http://127.0.0.1:${String(address.port)}`
        : ""
    );
  });
  return { received, url: await promise };
};

const check = async (prompt: string, url: string) => {
  const home = await mkdtemp(path.join(tmpdir(), "grifando-check-"));
  directories.push(home);
  const file = path.join(home, "prompt.md");
  await writeFile(file, prompt);
  const printed: string[] = [];
  let waited = 0;
  const code = await main({
    answers: () => Promise.resolve(true),
    argv: ["check", "--url", url, file],
    cwd: home,
    exec: () => Promise.resolve({ code: 0, output: "" }),
    home,
    nodePath: "/usr/bin/node",
    platform: "linux",
    scriptPath: "/opt/grifando/apps/server/dist/grifando.mjs",
    stdout: new Writable({
      write: (chunk: Buffer, _encoding, done) => {
        printed.push(chunk.toString("utf-8"));
        done();
      },
    }),
    uid: 501,
    waitForEnter: () => {
      waited += 1;
      return Promise.resolve();
    },
  });
  return {
    code,
    kept: (await readFile(file, "utf-8")) === prompt,
    printed: printed.join(""),
    waited,
  };
};

describe("grifando check", () => {
  it("shows the Findings, never a rewritten prompt, and leaves the prompt as it was", async () => {
    const { received, url } = await grifandoAnswering(
      201,
      created([
        finding("depends of", "depends on", "Depend pede on."),
        finding("please", "", "Sobra\u001B[2J aqui."),
      ])
    );
    const run = await check(PROMPT, url);

    expect(received).toStrictEqual([
      {
        body: { textKind: "prompt", writingSample: PROMPT },
        path: "/api/evaluations",
      },
    ]);
    expect(run).toMatchObject({ code: 0, kept: true, waited: 1 });
    expect(run.printed).toContain(
      "- depends of -> depends on\n  Depend pede on."
    );
    expect(run.printed).toContain("- please -> (remove it)");
    expect(run.printed).not.toContain("REWRITTEN");
    expect(run.printed).not.toContain("\u001B");
  });

  it.each([
    ["no Finding", 201, created([]), "No Findings."],
    ["no English", 422, { kind: "no-english" }, "no English to check"],
    ["a failure", 503, { error: "x" }, "could not check this prompt now"],
  ])("says so on %s, and exits 0", async (_case, status, body, message) => {
    const { url } = await grifandoAnswering(status, body);
    const run = await check(PROMPT, url);

    expect(run).toMatchObject({ code: 0, kept: true });
    expect(run.printed).toContain(message);
  });

  it("changes nothing while Grifando is not running", async () => {
    const run = await check(PROMPT, "http://127.0.0.1:1");

    expect(run).toMatchObject({ code: 0, kept: true });
    expect(run.printed).toContain("Grifando did not answer");
  });

  it.each([
    [
      "a credential",
      `Use the key sk-ant-api03-${"a1B2".repeat(20)} to call the service.`,
    ],
    ["only Portuguese", "Por favor, corrija o teste que não está passando."],
    ["nothing", "  \n"],
  ])("sends no prompt that holds %s", async (_case, prompt) => {
    const { received, url } = await grifandoAnswering(201, created([]));
    const run = await check(prompt, url);

    expect(run).toMatchObject({ code: 0, kept: true });
    expect(received).toStrictEqual([]);
  });
});
