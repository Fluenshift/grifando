// The web app's manifest and icons (docs/adr/0058, #480): the browser installs Grifando from them,
// so both profiles serve them from the root of the web build, with their own types, and the
// hosted profile serves them outside the session, as it does its other site files.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { ServerConfig } from "@grifando/env";
import {
  ConfigProvider,
  Effect,
  Layer,
  ManagedRuntime,
  Redacted,
} from "effect";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "./app";
import { LearnerIdentity } from "./learner-identity";

const SHELL = "<!doctype html>\n<html>\n  <body></body>\n</html>\n";
const FILES: readonly (readonly [string, string, Uint8Array])[] = [
  [
    "/manifest.webmanifest",
    "application/manifest+json",
    new TextEncoder().encode('{ "name": "Grifando" }\n'),
  ],
  [
    "/icon.svg",
    "image/svg+xml",
    new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>\n'),
  ],
  ["/icon-192.png", "image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1])],
  ["/icon-512.png", "image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 2])],
];

let webDistPath = "";

beforeAll(async () => {
  webDistPath = await mkdtemp(path.join(tmpdir(), "grifando-web-app-"));
  await writeFile(path.join(webDistPath, "index.html"), SHELL);
  await Promise.all(
    FILES.map(([file, , bytes]) =>
      writeFile(path.join(webDistPath, `.${file}`), bytes)
    )
  );
});

afterAll(async () => {
  await rm(webDistPath, { force: true, recursive: true });
});

const limitsOf = (env: Record<string, string>) =>
  Effect.runSync(
    Effect.provide(
      ServerConfig,
      ServerConfig.layer.pipe(
        Layer.provide(ConfigProvider.layer(ConfigProvider.fromEnvRecord(env)))
      )
    )
  ).limits;

// Serving files needs no Learner.
const runtime = ManagedRuntime.make(LearnerIdentity.local);

const localApp = () =>
  createApp({
    limits: limitsOf({ DATA_DIRECTORY: "/data/pglite" }),
    profile: "local",
    runtime,
    serveWeb: true,
    webDistPath,
  });

const hostedApp = () =>
  createApp({
    limits: limitsOf({
      DATABASE_URL: "postgres://app@db:5432/app",
      DEPLOY_PROFILE: "hosted",
    }),
    profile: "hosted",
    runtime,
    serveWeb: true,
    session: {
      secret: Redacted.make("web-app-files-test-secret-xxxxxxxxxxxxxxxx"),
      secureCookie: false,
    },
    siteUrl: "https://grifando.example",
    webDistPath,
  });

describe("the web app's files", () => {
  it.each(FILES)(
    "serves %s in the local profile as %s",
    async (file, type, bytes) => {
      const response = await localApp().request(`http://127.0.0.1:3001${file}`);

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(type);
      expect(new Uint8Array(await response.arrayBuffer())).toStrictEqual(bytes);
    }
  );

  it.each(FILES)(
    "serves %s in the hosted profile without minting a session",
    async (file, type) => {
      const response = await hostedApp().request(
        `https://grifando.example${file}`
      );

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(type);
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  );
});
