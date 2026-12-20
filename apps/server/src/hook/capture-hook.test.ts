// The capture hook (docs/adr/0057, #459): Claude Code's and Codex's `UserPromptSubmit` events,
// the queue kept while Grifando does not answer, and the agents' settings it installs into.
import type { CapturedPromptSubmission } from "@grifando/contract";
import { describe, expect, it } from "vitest";

import {
  holdsCaptureHook,
  promptOf,
  runHook,
  withCaptureHook,
  withoutCaptureHook,
} from "./capture-hook";
import type { Delivery, HookQueue, QueuedSubmission } from "./capture-hook";

const NOW = new Date("2026-12-14T21:00:00.000Z");

// A `UserPromptSubmit` event as Claude Code writes it on the hook's stdin; Codex writes the same
// fields.
const event = (prompt: unknown) =>
  JSON.stringify({
    cwd: "/home/learner/project",
    hook_event_name: "UserPromptSubmit",
    permission_mode: "default",
    prompt,
    session_id: "session-1",
    transcript_path: "/home/learner/.claude/projects/p/session-1.jsonl",
  });

const submission = (
  text: string,
  writtenAt = NOW.toISOString()
): CapturedPromptSubmission => ({ agent: "claude-code", text, writtenAt });

// A queue in memory, holding entries in the order they were added.
const memoryQueue = (held: readonly CapturedPromptSubmission[] = []) => {
  let entries: QueuedSubmission[] = held.map((queued, index) => ({
    name: `queued-${index}`,
    submission: queued,
  }));
  let added = held.length;
  const queue: HookQueue = {
    add: (queued) => {
      entries = [...entries, { name: `queued-${added}`, submission: queued }];
      added += 1;
      return Promise.resolve();
    },
    entries: () => Promise.resolve(entries),
    remove: (entry) => {
      entries = entries.filter(({ name }) => name !== entry.name);
      return Promise.resolve();
    },
  };
  return {
    held: () => entries.map(({ submission: queued }) => queued.text),
    queue,
  };
};

// A Grifando that answers each prompt with `answer`, and records what it received.
const grifando = (answer: (text: string) => Delivery) => {
  const received: string[] = [];
  return {
    received,
    send: (sent: CapturedPromptSubmission) => {
      received.push(sent.text);
      return Promise.resolve(answer(sent.text));
    },
  };
};

const hook = (
  prompt: unknown,
  queue: HookQueue,
  send: (sent: CapturedPromptSubmission) => Promise<Delivery>
) =>
  runHook({
    agent: "claude-code",
    budgetMilliseconds: 1500,
    clock: () => 0,
    event: event(prompt),
    now: () => NOW,
    queue,
    send,
  });

describe("promptOf", () => {
  it("reads the prompt of a UserPromptSubmit event", () => {
    expect(promptOf(event("Why does the build fail on CI?"))).toBe(
      "Why does the build fail on CI?"
    );
  });

  it.each([
    ["an event without a prompt", JSON.stringify({ hook_event_name: "Stop" })],
    ["a prompt that is not text", event(42)],
    ["input that is not JSON", "{not json"],
    ["JSON that is not an object", "[1, 2]"],
  ])("reads nothing from %s", (_name, input) => {
    expect(promptOf(input)).toBeUndefined();
  });
});

describe("runHook", () => {
  it("sends the prompt, dated now, to Grifando", async () => {
    const { held, queue } = memoryQueue();
    const sent: CapturedPromptSubmission[] = [];

    await hook("Why does the build fail on CI?", queue, (submitted) => {
      sent.push(submitted);
      return Promise.resolve("delivered");
    });

    expect(sent).toStrictEqual([submission("Why does the build fail on CI?")]);
    expect(held()).toStrictEqual([]);
  });

  it("keeps the prompt in the queue when Grifando does not answer", async () => {
    const { held, queue } = memoryQueue();
    const server = grifando(() => "unreachable");

    await hook("Why does the build fail on CI?", queue, server.send);

    expect(held()).toStrictEqual(["Why does the build fail on CI?"]);
  });

  it("sends the queue first, oldest first, then the prompt", async () => {
    const { held, queue } = memoryQueue([
      submission("First held prompt here.", "2026-12-14T19:00:00.000Z"),
      submission("Second held prompt here.", "2026-12-14T20:00:00.000Z"),
    ]);
    const server = grifando(() => "delivered");

    await hook("Why does the build fail on CI?", queue, server.send);

    expect(server.received).toStrictEqual([
      "First held prompt here.",
      "Second held prompt here.",
      "Why does the build fail on CI?",
    ]);
    expect(held()).toStrictEqual([]);
  });

  it("stops at the first queued prompt Grifando does not take, and queues the new one after it", async () => {
    const { held, queue } = memoryQueue([
      submission("First held prompt here."),
      submission("Second held prompt here."),
    ]);
    const server = grifando((text) =>
      text === "Second held prompt here." ? "unreachable" : "delivered"
    );

    await hook("Why does the build fail on CI?", queue, server.send);

    expect(server.received).toStrictEqual([
      "First held prompt here.",
      "Second held prompt here.",
    ]);
    expect(held()).toStrictEqual([
      "Second held prompt here.",
      "Why does the build fail on CI?",
    ]);
  });

  // A prompt Grifando refuses, such as one too long, would be refused on every try.
  it("drops a prompt Grifando refuses", async () => {
    const { held, queue } = memoryQueue([
      submission("Refused held prompt here."),
    ]);
    const server = grifando((text) =>
      text === "Refused held prompt here." ? "rejected" : "delivered"
    );

    await hook("Why does the build fail on CI?", queue, server.send);

    expect(server.received).toStrictEqual([
      "Refused held prompt here.",
      "Why does the build fail on CI?",
    ]);
    expect(held()).toStrictEqual([]);
  });

  // A server failing for a moment must not empty the queue (#493), and a prompt it keeps failing
  // on must not hold back the ones behind it.
  it("keeps a prompt Grifando fails on, and sends the ones after it", async () => {
    const { held, queue } = memoryQueue([
      submission("Failed held prompt here."),
      submission("Second held prompt here."),
    ]);
    const server = grifando((text) =>
      text === "Failed held prompt here." ? "failed" : "delivered"
    );

    await hook("Why does the build fail on CI?", queue, server.send);

    expect(server.received).toStrictEqual([
      "Failed held prompt here.",
      "Second held prompt here.",
      "Why does the build fail on CI?",
    ]);
    expect(held()).toStrictEqual(["Failed held prompt here."]);
  });

  // docs/product/DATA-POLICY.md stores no credential (#469): such a prompt never reaches the
  // queue's file. The token is built at run time, so that gitleaks (G7) finds no literal here.
  it("neither queues nor sends a prompt that carries a credential", async () => {
    const { held, queue } = memoryQueue();
    const server = grifando(() => "unreachable");

    await hook(
      `Push it with ghp_${"a1B".repeat(12)} please`,
      queue,
      server.send
    );

    expect(held()).toStrictEqual([]);
    expect(server.received).toStrictEqual([]);
  });

  it("still sends the queue when the prompt carries a credential", async () => {
    const { held, queue } = memoryQueue([
      submission("First held prompt here.", "2026-12-14T20:00:00.000Z"),
    ]);
    const server = grifando(() => "delivered");

    await hook(
      `Push it with ghp_${"a1B".repeat(12)} please`,
      queue,
      server.send
    );

    expect(server.received).toStrictEqual(["First held prompt here."]);
    expect(held()).toStrictEqual([]);
  });

  it("still sends the queue on an event without a prompt", async () => {
    const { held, queue } = memoryQueue([
      submission("First held prompt here."),
    ]);
    const server = grifando(() => "delivered");

    await runHook({
      agent: "codex",
      budgetMilliseconds: 1500,
      clock: () => 0,
      event: JSON.stringify({ hook_event_name: "UserPromptSubmit" }),
      now: () => NOW,
      queue,
      send: server.send,
    });

    expect(server.received).toStrictEqual(["First held prompt here."]);
    expect(held()).toStrictEqual([]);
  });
});

const COMMAND =
  '"/usr/bin/node" "/opt/grifando/apps/server/dist/grifando-hook.mjs" claude-code';

// Another tool's hook on each prompt, which the installer leaves alone.
const CAVEMAN = {
  hooks: [
    { command: "node caveman-mode-tracker.js", timeout: 5, type: "command" },
  ],
};

describe("runHook's limits", () => {
  // The agent kills a hook after its timeout: a prompt saved before any send survives it (#467).
  it("keeps the new prompt in the queue before it sends anything", async () => {
    const steps: string[] = [];
    const { queue } = memoryQueue([submission("First held prompt here.")]);
    const logged: HookQueue = {
      add: async (queued) => {
        steps.push(`keep ${queued.text}`);
        await queue.add(queued);
      },
      entries: queue.entries,
      remove: queue.remove,
    };

    await hook("Why does the build fail on CI?", logged, (sent) => {
      steps.push(`send ${sent.text}`);
      return Promise.resolve("delivered");
    });

    expect(steps).toStrictEqual([
      "keep Why does the build fail on CI?",
      "send First held prompt here.",
      "send Why does the build fail on CI?",
    ]);
  });

  it("sends within its time budget and leaves the rest for the next prompt", async () => {
    const { held, queue } = memoryQueue([
      submission("First held prompt here."),
      submission("Second held prompt here."),
      submission("Third held prompt here."),
    ]);
    let elapsed = 0;

    await runHook({
      agent: "claude-code",
      budgetMilliseconds: 1000,
      clock: () => elapsed,
      event: event("Why does the build fail on CI?"),
      now: () => NOW,
      queue,
      send: () => {
        elapsed += 400;
        return Promise.resolve("delivered");
      },
    });

    expect(held()).toStrictEqual(["Why does the build fail on CI?"]);
  });

  // ADR 0059: no prompt is lost, however long Grifando stayed away.
  it("sends a queued prompt of any age once Grifando answers", async () => {
    const { held, queue } = memoryQueue([
      submission(
        "Long held prompt here.",
        new Date(NOW.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString()
      ),
    ]);
    const server = grifando(() => "delivered");

    await hook("Why does the build fail on CI?", queue, server.send);

    expect(server.received).toStrictEqual([
      "Long held prompt here.",
      "Why does the build fail on CI?",
    ]);
    expect(held()).toStrictEqual([]);
  });
});

// The installer backs up only settings without Grifando's hook (#506).
describe("holdsCaptureHook", () => {
  it("finds Grifando's hook in any group, beside another tool's", () => {
    expect(
      holdsCaptureHook({
        hooks: {
          UserPromptSubmit: [
            CAVEMAN,
            {
              hooks: [
                { command: "node caveman-mode-tracker.js", type: "command" },
                { command: COMMAND, type: "command" },
              ],
            },
          ],
        },
      })
    ).toBe(true);
  });

  it("finds none among other tools' hooks, or in settings without hooks", () => {
    expect([
      holdsCaptureHook({ hooks: { UserPromptSubmit: [CAVEMAN] } }),
      holdsCaptureHook({ theme: "light" }),
    ]).toStrictEqual([false, false]);
  });
});

describe("withCaptureHook", () => {
  it("adds the hook on each prompt and keeps the other settings and hooks", () => {
    expect(
      withCaptureHook(
        {
          hooks: {
            PreToolUse: [
              {
                hooks: [{ command: "rtk hook claude", type: "command" }],
                matcher: "Bash",
              },
            ],
            UserPromptSubmit: [CAVEMAN],
          },
          theme: "light",
        },
        COMMAND
      )
    ).toStrictEqual({
      hooks: {
        PreToolUse: [
          {
            hooks: [{ command: "rtk hook claude", type: "command" }],
            matcher: "Bash",
          },
        ],
        UserPromptSubmit: [
          CAVEMAN,
          { hooks: [{ command: COMMAND, timeout: 5, type: "command" }] },
        ],
      },
      theme: "light",
    });
  });

  it("replaces an earlier capture hook instead of adding a second", () => {
    const once = withCaptureHook(
      {},
      '"/old/node" "/old/grifando-hook.mjs" claude-code'
    );

    expect(withCaptureHook(once, COMMAND)).toStrictEqual({
      hooks: {
        UserPromptSubmit: [
          { hooks: [{ command: COMMAND, timeout: 5, type: "command" }] },
        ],
      },
    });
  });
});

describe("withoutCaptureHook", () => {
  it("removes only Grifando's hook from a group it shares with another", () => {
    expect(
      withoutCaptureHook({
        hooks: {
          UserPromptSubmit: [
            {
              hooks: [
                { command: "node caveman-mode-tracker.js", type: "command" },
                { command: COMMAND, type: "command" },
              ],
            },
          ],
        },
      })
    ).toStrictEqual({
      hooks: {
        UserPromptSubmit: [
          {
            hooks: [
              { command: "node caveman-mode-tracker.js", type: "command" },
            ],
          },
        ],
      },
    });
  });

  it("removes only the capture hook", () => {
    expect(
      withoutCaptureHook(
        withCaptureHook(
          { hooks: { UserPromptSubmit: [CAVEMAN] }, theme: "light" },
          COMMAND
        )
      )
    ).toStrictEqual({ hooks: { UserPromptSubmit: [CAVEMAN] }, theme: "light" });
  });
});
